import { NextRequest, NextResponse } from "next/server";
import { isAdmin } from "@/lib/admin-list";
import { videoKeyFor } from "@/lib/deliveries";
import { takeLimit } from "@/lib/limits";
import { unavailable } from "@/lib/request";
import { getSession, SESSION_COOKIE } from "@/lib/session";
import { viewUrl } from "@/lib/storage";

/**
 * Abre o vídeo de uma entrega, para <video>. Um vídeo não leva o cabeçalho da conta, por isso
 * confirma só a sessão: o criador que o enviou ou a marca da campanha. Responde com um
 * endereço do Storage que expira em 2 horas.
 */
export async function GET(request: NextRequest, context: { params: Promise<{ id: string }> }) {
  try {
    const session = await getSession(request.cookies.get(SESSION_COOKIE)?.value);
    if (!session) return new NextResponse(null, { status: 401 });
    const wait = await takeLimit([{ key: `video:${session.accountId}`, max: 600, windowMs: 10 * 60_000 }]);
    if (wait > 0) return new NextResponse(null, { status: 429, headers: { "Retry-After": String(wait) } });
    const { id } = await context.params;
    // A equipa da Nuvi também vê (para decidir disputas e moderar entregas).
    const key = await videoKeyFor(id, session.accountId, isAdmin(session.email) ? "admin" : session.role);
    if (!key) return new NextResponse(null, { status: 404 });
    return NextResponse.redirect(await viewUrl(key), 302);
  } catch (error) {
    return unavailable(error);
  }
}
