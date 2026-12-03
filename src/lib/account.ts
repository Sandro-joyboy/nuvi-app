import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";
import { ACCOUNT_HEADER, ApiError, fromDatabase } from "./brand";
import { takeLimit } from "./limits";
import { isSameOrigin, readJson, unavailable } from "./request";
import type { Role } from "./routes";
import { accountIdOf, getSession, SESSION_COOKIE, type AccountSession } from "./session";
import { isSecondCode, limitCodes, normalizeCode, spendCode } from "./two-factor";

interface AccountContext {
  request: NextRequest;
  account: AccountSession;
  body: Record<string, unknown>;
}

export const tooMany = (wait: number) =>
  NextResponse.json({ error: "Demasiadas tentativas. Tenta de novo mais tarde." }, { status: 429, headers: { "Retry-After": String(wait) } });

interface AccountOptions {
  /** Só este tipo de conta pode usar a rota. */
  role?: Role;
  /** Pedidos por 10 minutos, por conta (escritas e leituras contam à parte). */
  limit?: { reads: number; writes: number; /** Conta à parte das outras rotas (ex.: envios de vídeo). */ scope?: string };
  /** Tamanho máximo do corpo, em bytes. */
  maxBody?: number;
}

/**
 * Porta de entrada das rotas da conta, para marcas e criadores. Confirma que o pedido vem da
 * Nuvi, que a sessão existe na base de dados, o tipo de conta e que o separador que o enviou é
 * desta conta. Só depois lê o corpo.
 */
export function accountRoute(handler: (ctx: AccountContext) => Promise<NextResponse | object | undefined | void>, options: AccountOptions = {}) {
  return async (request: NextRequest): Promise<NextResponse> => {
    try {
      const writes = request.method !== "GET";
      if (writes && !isSameOrigin(request)) throw new ApiError(403, "Pedido recusado.");
      const account = await getSession(request.cookies.get(SESSION_COOKIE)?.value);
      if (!account) throw new ApiError(401, "Entra na tua conta para continuar.");
      if (options.role && account.role !== options.role) throw new ApiError(403, "Esta conta não tem acesso.");
      if (request.headers.get(ACCOUNT_HEADER) !== accountIdOf(account)) throw new ApiError(412, "A conta mudou. Recarrega a página.");

      if (options.limit) {
        const max = writes ? options.limit.writes : options.limit.reads;
        const wait = await takeLimit([
          {
            key: `${account.role}:${writes ? "w" : "r"}:${options.limit.scope ? `${options.limit.scope}:` : ""}${account.accountId}`,
            max,
            windowMs: 10 * 60_000,
          },
        ]);
        if (wait > 0) return tooMany(wait);
      }

      // Os pedidos de escrita trazem JSON. Um DELETE só às vezes (ex.: o código para desligar os dois passos).
      const plainDelete = request.method === "DELETE" && !request.headers.get("content-type");
      const body = writes && !plainDelete ? await readJson(request, options.maxBody) : {};
      if (body instanceof NextResponse) return body;
      const result = await handler({ request, account, body });
      if (result === undefined) return new NextResponse(null, { status: 204 });
      return result instanceof NextResponse ? result : NextResponse.json(result);
    } catch (error) {
      const known = error instanceof ApiError ? error : fromDatabase(error);
      return known ? NextResponse.json({ error: known.message }, { status: known.status }) : unavailable(error);
    }
  };
}

/** Exige um código da app ou de recuperação, e gasta-o. Devolve a resposta de erro, se houver. */
export async function requireCode(accountId: string, value: unknown): Promise<NextResponse | null> {
  const code = normalizeCode(value);
  if (!isSecondCode(code)) throw new ApiError(400, "Escreve um código válido.");
  const wait = await limitCodes(accountId);
  if (wait > 0) return tooMany(wait);
  if (!(await spendCode(accountId, code))) throw new ApiError(400, "Código incorreto ou já usado. Espera pelo próximo.");
  return null;
}
