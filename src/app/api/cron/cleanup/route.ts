import crypto from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { query } from "@/lib/db";
import { removeObjects } from "@/lib/storage";

/**
 * Limpeza diária (Vercel Cron, ver vercel.json): códigos e sessões expirados, avisos antigos,
 * carregamentos esquecidos e vídeos de envios que nunca acabaram. Exige CRON_SECRET.
 */
export async function GET(request: NextRequest) {
  const secret = process.env.CRON_SECRET?.trim();
  const given = request.headers.get("authorization")?.replace(/^Bearer\s+/i, "") ?? "";
  if (!secret || given.length !== `${secret}`.length || !crypto.timingSafeEqual(Buffer.from(given), Buffer.from(secret))) {
    return NextResponse.json({ error: "Recusado." }, { status: 401 });
  }
  try {
    await query("select nuvi.cleanup()");
    const { rows } = await query<{ object_key: string }>(
      "delete from nuvi.uploads where used_at is null and created_at < now() - interval '3 hours' returning object_key",
    );
    await removeObjects(rows.map((r) => r.object_key));
    // Envios usados há mais de um dia já não servem para nada: só a linha, o ficheiro é da entrega.
    const used = await query("delete from nuvi.uploads where used_at is not null and used_at < now() - interval '1 day'");
    return NextResponse.json({ staleUploads: rows.length, usedUploads: used.rowCount ?? 0 });
  } catch (error) {
    console.error("[Nuvi] Limpeza falhou:", error instanceof Error ? error.message : error);
    return NextResponse.json({ error: "Falhou." }, { status: 500 });
  }
}
