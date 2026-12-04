import type { NextRequest } from "next/server";
import { ApiError } from "@/lib/brand";
import { exchangeCode, isSocialPlatform, readState, saveConnection } from "@/lib/meta";
import { appOrigin, redirectInside } from "@/lib/request";
import { getSession, SESSION_COOKIE } from "@/lib/session";

/** A Meta volta aqui com ?code e ?state. Guarda a conta e volta à Conta do criador. */
export async function GET(request: NextRequest) {
  const back = (q: string) => redirectInside(`/criador/conta?${q}`, 303);
  try {
    const session = await getSession(request.cookies.get(SESSION_COOKIE)?.value);
    const state = readState(request.nextUrl.searchParams.get("state"));
    // O estado tem de ser desta conta: um link de outra pessoa não liga nada.
    if (!session || session.role !== "criador" || !state || state.accountId !== session.accountId || !isSocialPlatform(state.platform))
      return back("rede=recusada");
    const code = request.nextUrl.searchParams.get("code");
    if (!code) return back("rede=recusada");
    const platform = state.platform;
    const connected = await exchangeCode(code, `${appOrigin(request)}/api/creator/social/meta/callback`, platform);
    await saveConnection(session.accountId, platform, connected);
    return back(`rede=${platform}`);
  } catch (error) {
    console.error("[Nuvi] Ligação Meta falhou:", error instanceof Error ? error.message : error);
    return back(error instanceof ApiError && error.status === 409 ? "rede=sem-conta" : "rede=erro");
  }
}
