import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";
import { ACCOUNT_HEADER, ApiError } from "./brand";
import { isSameOrigin, readJson, unavailable } from "./request";
import { accountIdOf, getSession, SESSION_COOKIE, type AccountSession } from "./session";
import { isSecondCode, limitCodes, normalizeCode, spendCode } from "./two-factor";

interface AccountContext {
  request: NextRequest;
  account: AccountSession;
  body: Record<string, unknown>;
}

export const tooMany = (wait: number) =>
  NextResponse.json(
    { error: "Demasiadas tentativas. Tenta de novo mais tarde." },
    { status: 429, headers: { "Retry-After": String(wait) } }
  );

/**
 * Porta de entrada da segurança da conta, para marcas e criadores. Confirma que o pedido vem da
 * Nuvi, que a sessão existe na base de dados e que o separador que o enviou é desta conta.
 */
export function accountRoute(handler: (ctx: AccountContext) => Promise<NextResponse | object>) {
  return async (request: NextRequest): Promise<NextResponse> => {
    try {
      const writes = request.method !== "GET";
      if (writes && !isSameOrigin(request)) throw new ApiError(403, "Pedido recusado.");
      const account = await getSession(request.cookies.get(SESSION_COOKIE)?.value);
      if (!account) throw new ApiError(401, "Entra na tua conta para continuar.");
      if (request.headers.get(ACCOUNT_HEADER) !== accountIdOf(account)) throw new ApiError(412, "A conta mudou. Recarrega a página.");

      const body = writes ? await readJson(request) : {};
      if (body instanceof NextResponse) return body;
      const result = await handler({ request, account, body });
      return result instanceof NextResponse ? result : NextResponse.json(result);
    } catch (error) {
      return error instanceof ApiError ? NextResponse.json({ error: error.message }, { status: error.status }) : unavailable(error);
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
