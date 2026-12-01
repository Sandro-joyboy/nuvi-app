import { NextRequest, NextResponse } from "next/server";
import { ACCOUNT_COOKIE } from "@/lib/account-cookie";
import { areaOf, homeOf, safeNext } from "@/lib/routes";
import { accountIdOf, endSession, readSessionToken, SESSION_COOKIE, setAccountCookie } from "@/lib/session";

/**
 * Cada conta só abre a sua área: marcas em /painel, /campanhas e /onboarding; criadores em /criador.
 * Sem sessão → /entrar?next=<página>. Com sessão, /entrar leva à área da conta.
 *
 * Isto só escolhe páginas. Quando houver dados no servidor, cada leitura e cada ação
 * têm de confirmar também a sessão, o tipo de conta e de quem são os dados.
 */
export function proxy(request: NextRequest) {
  const { pathname, search, searchParams } = request.nextUrl;

  // Convites são públicos. Um endereço mal escrito (ex.: "%ff") fazia o Next dar erro 500.
  if (pathname.startsWith("/convite/")) {
    return /^\/convite\/[\w.-]{1,400}$/.test(pathname)
      ? NextResponse.next()
      : NextResponse.redirect(new URL("/convite/invalido", request.url));
  }

  const token = request.cookies.get(SESSION_COOKIE)?.value;
  const session = readSessionToken(token);
  const to = (path: string) => NextResponse.redirect(new URL(path, request.url));

  if (!session) {
    if (pathname === "/entrar") return NextResponse.next();
    const res = to(`/entrar?next=${encodeURIComponent(pathname + search)}`);
    // Cookie inválido ou expirado: limpa-o.
    if (token) endSession(res, undefined);
    return res;
  }

  const res =
    pathname === "/entrar"
      ? to(safeNext(searchParams.get("next"), session.role))
      : areaOf(pathname) === session.role
        ? NextResponse.next()
        : to(homeOf(session.role));

  // O browser tem de usar sempre os dados da conta que está aberta.
  if (request.cookies.get(ACCOUNT_COOKIE)?.value !== accountIdOf(session)) setAccountCookie(res, session);
  return res;
}

export const config = {
  matcher: [
    "/painel/:path*",
    "/onboarding/:path*",
    "/campanhas/:path*",
    "/dashboard/:path*",
    "/criador/:path*",
    "/convite/:path*",
    "/entrar",
  ],
};
