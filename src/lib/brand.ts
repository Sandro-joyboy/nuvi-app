import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";
import { query } from "./db";
import { takeLimit } from "./limits";
import { isSameOrigin, readJson, unavailable } from "./request";
import { accountIdOf, getSession, SESSION_COOKIE, type AccountSession } from "./session";

// Porta de entrada de todos os endpoints da marca (/api/brand/*). Cada pedido confirma, por esta ordem:
// 1. vem das páginas da Nuvi; 2. a sessão existe na base de dados e é de uma marca;
// 3. o separador que o enviou é desta conta; 4. a empresa é desta conta.

/** Um erro que o browser pode ver. */
export class ApiError extends Error {
  constructor(
    readonly status: number,
    message: string
  ) {
    super(message);
  }
}

export const notFound = () => new ApiError(404, "Não encontrado.");

/** Cabeçalho com a conta que o separador tem aberta (ver sync/api.ts). */
export const ACCOUNT_HEADER = "x-nuvi-account";
/** Fotos e logótipos até 2 MB, em base64. */
const MAX_BODY = 3_000_000;
const COMPANY = /^(main|[0-9a-f]{16})$/;
const KEY = /^[A-Za-z0-9_-]{1,64}$/;
const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;

type Params = Record<string, string>;

export interface BrandContext<P extends Params> {
  request: NextRequest;
  account: AccountSession;
  params: P;
  body: Record<string, unknown>;
  /** "Só se ainda não existir": usado na primeira cópia dos dados do browser. */
  ifAbsent: boolean;
  /** Id da empresa na base de dados. Só em rotas com [company]. */
  companyId: string;
}

interface Options {
  /** O pedido traz JSON. */
  body?: boolean;
  /** Não procura a empresa (a rota é que a cria, ou não tem empresa). */
  noCompany?: boolean;
}

export const isKey = (v: unknown): v is string => typeof v === "string" && KEY.test(v);
export const isUuid = (v: unknown): v is string => typeof v === "string" && UUID.test(v);

/** Erros do Postgres que são culpa do pedido, e não do servidor. */
export function fromDatabase(error: unknown): ApiError | null {
  const code = (error as { code?: unknown } | null)?.code;
  if (code === "23503" || code === "23001") return new ApiError(409, "Há dados ligados a isto, por isso não pode ser alterado.");
  if (code === "23505") return new ApiError(409, "Já existe.");
  if (code === "23514" || code === "22P02" || code === "22P05" || code === "22003") return new ApiError(400, "Pedido inválido.");
  return null;
}

export function brandRoute<P extends Params = Params>(
  options: Options,
  handler: (ctx: BrandContext<P>) => Promise<unknown>
) {
  return async (request: NextRequest, context: { params: Promise<P> }): Promise<NextResponse> => {
    try {
      const writes = request.method !== "GET";
      if (writes && !isSameOrigin(request)) throw new ApiError(403, "Pedido recusado.");

      const account = await getSession(request.cookies.get(SESSION_COOKIE)?.value);
      if (!account) throw new ApiError(401, "Entra na tua conta para continuar.");
      if (account.role !== "marca") throw new ApiError(403, "Só para contas de marca.");
      // Um separador antigo pode ter aberta outra conta: os dados dela não podem entrar nesta.
      if (request.headers.get(ACCOUNT_HEADER) !== accountIdOf(account)) throw new ApiError(412, "A conta mudou. Recarrega a página.");

      // Nas rotas sem [parâmetros], o Next não envia `params`.
      const params = ((await context.params) as P | undefined) ?? ({} as P);
      const company = params.company;
      if (company !== undefined && !COMPANY.test(company)) throw notFound();

      const [wait, companyId] = await Promise.all([
        takeLimit([{ key: `brand:${writes ? "w" : "r"}:${account.accountId}`, max: writes ? 600 : 1200, windowMs: 10 * 60_000 }]),
        company === undefined || options.noCompany ? "" : findCompany(account.accountId, company),
      ]);
      if (wait > 0) {
        return NextResponse.json(
          { error: "Muitos pedidos. Tenta de novo daqui a pouco." },
          { status: 429, headers: { "Retry-After": String(wait) } }
        );
      }
      if (companyId === null) throw notFound();

      // Só lê o corpo (até 3 MB) depois de saber quem é.
      let body: Record<string, unknown> = {};
      if (options.body) {
        const read = await readJson(request, MAX_BODY);
        if (read instanceof NextResponse) return read;
        body = read;
      }

      const ifAbsent = request.headers.get("if-none-match") === "*";
      const result = await handler({ request, account, params, body, ifAbsent, companyId });
      return result === undefined ? new NextResponse(null, { status: 204 }) : NextResponse.json(result);
    } catch (error) {
      const known = error instanceof ApiError ? error : fromDatabase(error);
      return known ? NextResponse.json({ error: known.message }, { status: known.status }) : unavailable(error);
    }
  };
}

/** A empresa é da conta, ou foi partilhada com ela (equipa) e aparece com a chave do convite. */
async function findCompany(accountId: string, key: string): Promise<string | null> {
  const { rows } = await query<{ id: string }>(
    `select id from nuvi.companies where account_id = $1 and key = $2
     union all
     select company_id from nuvi.team_members where account_id = $1 and member_key = $2
     limit 1`,
    [accountId, key]
  );
  return rows[0]?.id ?? null;
}

/** Quem é a pessoa nesta empresa: a dona, ou um membro da equipa com a sua função. */
export async function roleIn(accountId: string, companyId: string): Promise<"dono" | "admin" | "gestor" | null> {
  const { rows } = await query<{ role: "dono" | "admin" | "gestor" }>(
    `select 'dono' as role from nuvi.companies where id = $2 and account_id = $1
     union all
     select role from nuvi.team_members where company_id = $2 and account_id = $1
     limit 1`,
    [accountId, companyId]
  );
  return rows[0]?.role ?? null;
}

/** Limite de linhas por empresa, para uma conta não encher a base de dados. Não conta a própria linha. */
export async function checkRoom(table: "campaigns" | "contacts" | "conversations", companyId: string, key: string, max: number) {
  // `table` é uma das três opções acima, nunca texto do pedido.
  const { rows } = await query<{ full: boolean }>(
    `select count(*) >= $3 as full from nuvi.${table} where company_id = $1 and key <> $2`,
    [companyId, key, max]
  );
  if (rows[0].full) throw new ApiError(409, "Chegaste ao limite. Apaga alguns itens antigos.");
}

/** Os ids de uma decisão em grupo: de 1 a 200, sem repetidos. */
export function idsOf(v: unknown): string[] {
  const ids = Array.isArray(v) ? [...new Set(v)] : [];
  if (ids.length === 0 || ids.length > 200 || !ids.every(isUuid)) throw new ApiError(400, "Escolhe pelo menos um item válido.");
  return ids;
}
