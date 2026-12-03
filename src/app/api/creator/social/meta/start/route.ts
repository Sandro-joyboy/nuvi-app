import { NextRequest, NextResponse } from "next/server";
import { authorizeUrl, isSocialPlatform, makeState, metaEnabled } from "@/lib/meta";
import { appOrigin, redirectInside, unavailable } from "@/lib/request";
import { getSession, SESSION_COOKIE } from "@/lib/session";

/** Começa a ligação: ?platform=instagram|facebook. Leva ao ecrã de autorização da Meta. */
export async function GET(request: NextRequest) {
  try {
    const session = await getSession(request.cookies.get(SESSION_COOKIE)?.value);
    if (session?.role !== "criador") return redirectInside("/entrar?next=/criador/conta");
    const platform = request.nextUrl.searchParams.get("platform");
    if (!isSocialPlatform(platform)) return redirectInside("/criador/conta?rede=invalida");
    if (!metaEnabled()) return redirectInside("/criador/conta?rede=desligada");
    const redirectUri = `${appOrigin(request)}/api/creator/social/meta/callback`;
    return NextResponse.redirect(authorizeUrl(platform, redirectUri, makeState(session.accountId, platform)), 302);
  } catch (error) {
    return unavailable(error);
  }
}
