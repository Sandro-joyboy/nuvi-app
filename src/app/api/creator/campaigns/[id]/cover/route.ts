import { NextRequest, NextResponse } from "next/server";
import { isUuid } from "@/lib/brand";
import { campaignCover } from "@/lib/creator";
import { unavailable } from "@/lib/request";
import { getSession, SESSION_COOKIE } from "@/lib/session";

/**
 * Capa de uma campanha aberta, para <img>. Uma imagem não leva o cabeçalho da conta,
 * por isso só confirma a sessão de criador. Só serve PNG, JPEG, WebP e GIF.
 */
export async function GET(request: NextRequest, context: { params: Promise<{ id: string }> }) {
  try {
    const session = await getSession(request.cookies.get(SESSION_COOKIE)?.value);
    if (session?.role !== "criador") return new NextResponse(null, { status: 401 });
    const { id } = await context.params;
    const cover = isUuid(id) ? await campaignCover(id) : null;
    if (!cover) return new NextResponse(null, { status: 404 });
    return new NextResponse(new Uint8Array(cover.bytes), {
      // A CSP, o nosniff e o "não guardar em cache" vêm das regras gerais de /api (next.config.ts).
      headers: { "Content-Type": cover.type },
    });
  } catch (error) {
    return unavailable(error);
  }
}
