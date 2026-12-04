import { NextRequest, NextResponse } from "next/server";
import { authorizeUrl, isConnectPlatform, isSocialPlatform, makeState, metaEnabled } from "@/lib/meta";
import { oauthAuthorizeUrl, oauthEnabled } from "@/lib/social-oauth";
import { appOrigin, redirectInside, unavailable } from "@/lib/request";
import { getSession, SESSION_COOKIE } from "@/lib/session";

/** Conectar uma rede (?platform=tiktok|instagram|facebook|youtube): leva ao ecrã oficial de autorização da rede. */
export async function GET(request: NextRequest) {
  try {
    const session = await getSession(request.cookies.get(SESSION_COOKIE)?.value);
    if (session?.role !== "criador") return redirectInside("/entrar?next=/criador/conta");
    const platform = request.nextUrl.searchParams.get("platform");
    if (!isConnectPlatform(platform)) return redirectInside("/criador/conta?rede=invalida");
    const state = makeState(session.accountId, platform);
    if (isSocialPlatform(platform)) {
      if (!metaEnabled()) return redirectInside("/criador/conta?rede=desligada");
      return NextResponse.redirect(authorizeUrl(platform, `${appOrigin(request)}/api/creator/social/meta/callback`, state), 302);
    }
    if (!oauthEnabled(platform)) return redirectInside("/criador/conta?rede=desligada");
    return NextResponse.redirect(oauthAuthorizeUrl(platform, `${appOrigin(request)}/api/creator/social/connect/callback`, state), 302);
  } catch (error) {
    return unavailable(error);
  }
}
