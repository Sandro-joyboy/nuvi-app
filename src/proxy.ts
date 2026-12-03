import { NextRequest, NextResponse } from "next/server";
import { ACCOUNT_COOKIE } from "@/lib/account-cookie";
import { isAdmin } from "@/lib/admin-list";
import { areaOf, homeOf, safeNext } from "@/lib/routes";
import { accountIdOf, clearSessionCookies, getSession, readSessionToken, SESSION_COOKIE, setAccountCookie, type Session } from "@/lib/session";

/**
 * Cada conta só abre a sua área: marcas em /painel, /campanhas e /onboarding; criadores em /criador.
 * Sem sessão → /entrar?next=<página>. Com sessão, /entrar leva à área da conta.
 *
 * Isto só escolhe páginas, que não levam dados da conta. Cada leitura e cada ação no servidor
 * têm de confirmar a sessão com `getSession`, o tipo de conta e de quem são os dados.
 */
export async function proxy(request: NextRequest) {
  const { pathname, search, searchParams } = request.nextUrl;

  // Convites são públicos. Um endereço mal escrito (ex.: "%ff") fazia o Next dar erro 500.
  if (pathname.startsWith("/convite/")) {
    return /^\/convite\/[\w.-]{1,400}$/.test(pathname) ? NextResponse.next() : NextResponse.redirect(new URL("/convite/invalido", request.url));
  }

  const token = request.cookies.get(SESSION_COOKIE)?.value;
  const session = await findSession(request, token);
  const to = (path: string) => NextResponse.redirect(new URL(path, request.url));

  if (!session) {
    if (pathname === "/entrar") {
      const res = NextResponse.next();
      if (token && session === null) clearSessionCookies(res);
      return res;
    }
    const res = to(`/entrar?next=${encodeURIComponent(pathname + search)}`);
    // Cookie inválido ou expirado: limpa-o.
    if (token) clearSessionCookies(res);
    return res;
  }

  // Área da equipa: só para os e-mails em ADMIN_EMAILS. Para os outros não existe (404 a sério).
  if (pathname === "/admin" || pathname.startsWith("/admin/")) {
    if (isAdmin(session.email)) return NextResponse.next();
    const missing = request.nextUrl.clone();
    missing.pathname = "/nao-encontrado";
    return NextResponse.rewrite(missing, { status: 404 });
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

/**
 * Abrir uma página ou o login confirma a sessão na base de dados. As pré-cargas e a navegação
 * interna usam só o cookie assinado, como o guia do Next recomenda, para não fazer uma consulta
 * por cada ligação do menu. O login confirma sempre: sem isso, uma sessão terminada podia
 * andar em círculos entre /criador e /entrar.
 *
 * undefined = a base de dados não respondeu, e no login não se pode decidir.
 */
async function findSession(request: NextRequest, token: string | undefined): Promise<Session | null | undefined> {
  const session = readSessionToken(token);
  const isLogin = request.nextUrl.pathname === "/entrar";
  const dest = request.headers.get("sec-fetch-dest");
  if (!session || (!isLogin && dest !== null && dest !== "document")) return session;
  try {
    return await getSession(token);
  } catch (error) {
    console.error("[Nuvi] Sessão não confirmada:", error instanceof Error ? error.message : "erro desconhecido");
    return isLogin ? undefined : session;
  }
}

export const config = {
  matcher: [
    "/painel/:path*",
    "/admin/:path*",
    "/admin",
    "/onboarding/:path*",
    "/campanhas/:path*",
    "/dashboard/:path*",
    "/criador/:path*",
    "/convite/:path*",
    "/entrar",
  ],
};
