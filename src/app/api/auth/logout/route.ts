import { NextRequest, NextResponse } from "next/server";
import { isSameOrigin, redirectInside, unavailable } from "@/lib/request";
import { endSession, SESSION_COOKIE } from "@/lib/session";

/** Termina a sessão. Só a partir da própria Nuvi: outro site não pode fazer-te sair. */
export async function POST(request: NextRequest) {
  if (!isSameOrigin(request)) return NextResponse.json({ error: "Pedido recusado." }, { status: 403 });
  try {
    const res = redirectInside("/entrar", 303);
    await endSession(res, request.cookies.get(SESSION_COOKIE)?.value);
    return res;
  } catch (error) {
    // Não finge que saiu: a sessão ainda existe na base de dados.
    return unavailable(error);
  }
}
