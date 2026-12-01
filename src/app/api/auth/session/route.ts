import { NextRequest, NextResponse } from "next/server";
import { isSameOrigin, unavailable } from "@/lib/request";
import { getSession, renewSession, SESSION_COOKIE } from "@/lib/session";

/** Quem tem sessão iniciada (para o cliente mostrar o e-mail/nome). */
export async function GET(request: NextRequest) {
  try {
    const s = await getSession(request.cookies.get(SESSION_COOKIE)?.value);
    if (!s) return NextResponse.json({ user: null }, { status: 401 });
    const { email, role, name = null, picture = null, provider } = s;
    return NextResponse.json({ user: { email, role, name, picture, provider } });
  } catch (error) {
    return unavailable(error);
  }
}

/** A Nuvi está a ser usada: a sessão dura mais 2 dias. */
export async function POST(request: NextRequest) {
  if (!isSameOrigin(request)) return NextResponse.json({ error: "Pedido recusado." }, { status: 403 });
  try {
    const res = new NextResponse(null, { status: 204 });
    if (await renewSession(res, request.cookies.get(SESSION_COOKIE)?.value)) return res;
    return NextResponse.json({ error: "Sessão terminada." }, { status: 401 });
  } catch (error) {
    return unavailable(error);
  }
}
