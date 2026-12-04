import type { NextRequest } from "next/server";
import { ApiError } from "@/lib/brand";
import { readState, saveConnection } from "@/lib/meta";
import { isOAuthPlatform, oauthExchange } from "@/lib/social-oauth";
import { appOrigin, redirectInside } from "@/lib/request";
import { getSession, SESSION_COOKIE } from "@/lib/session";

/** O TikTok e o Google voltam aqui com ?code e ?state. Guarda a conta e volta à Conta do criador. */
export async function GET(request: NextRequest) {
  const back = (q: string) => redirectInside(`/criador/conta?${q}`, 303);
  try {
    const session = await getSession(request.cookies.get(SESSION_COOKIE)?.value);
    const state = readState(request.nextUrl.searchParams.get("state"));
    // O estado tem de ser desta conta: um link de outra pessoa não liga nada.
    if (!session || session.role !== "criador" || !state || state.accountId !== session.accountId || !isOAuthPlatform(state.platform))
      return back("rede=recusada");
    const code = request.nextUrl.searchParams.get("code");
    if (!code) return back("rede=recusada");
    const platform = state.platform;
    const connected = await oauthExchange(platform, code, `${appOrigin(request)}/api/creator/social/connect/callback`);
    await saveConnection(session.accountId, platform, connected);
    return back(`rede=${platform}`);
  } catch (error) {
    console.error("[Nuvi] Ligação de rede falhou:", error instanceof Error ? error.message : error);
    return back(error instanceof ApiError && error.status === 409 ? "rede=sem-canal" : "rede=erro");
  }
}
