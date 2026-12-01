import { NextRequest, NextResponse } from "next/server";
import { isSameOrigin, redirectInside } from "@/lib/request";
import { endSession, SESSION_COOKIE } from "@/lib/session";

/** Termina a sessão. Só a partir da própria Nuvi: outro site não pode fazer-te sair. */
export function POST(request: NextRequest) {
  if (!isSameOrigin(request)) return NextResponse.json({ error: "Pedido recusado." }, { status: 403 });
  const res = redirectInside("/entrar", 303);
  endSession(res, request.cookies.get(SESSION_COOKIE)?.value);
  return res;
}
