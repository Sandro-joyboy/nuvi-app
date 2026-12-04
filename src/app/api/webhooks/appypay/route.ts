import crypto from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { paymentsEnabled } from "@/lib/appypay";
import { handleWebhook } from "@/lib/payments";
import { takeLimit } from "@/lib/limits";
import { clientIp } from "@/lib/request";

/**
 * Aviso da AppyPay de que uma cobrança mudou. Vem de fora da Nuvi, sem sessão. O corpo nunca é
 * tido como verdade: serve só para saber que cobrança consultar na API da AppyPay.
 * O endereço tem de trazer APPYPAY_WEBHOOK_TOKEN (?token=…). Em produção, sem o token definido,
 * recusa tudo: nunca fica aberto por esquecimento.
 */
export async function POST(request: NextRequest) {
  try {
    if (!paymentsEnabled()) return NextResponse.json({ error: "Desligado." }, { status: 503 });
    const expected = process.env.APPYPAY_WEBHOOK_TOKEN?.trim() ?? "";
    if (!expected && process.env.NODE_ENV === "production") {
      console.error("[Nuvi] Webhook AppyPay recusado: falta APPYPAY_WEBHOOK_TOKEN.");
      return NextResponse.json({ error: "Desligado." }, { status: 503 });
    }
    if (expected && !sameSecret(request.nextUrl.searchParams.get("token") ?? "", expected)) return NextResponse.json({ error: "Recusado." }, { status: 403 });
    const wait = await takeLimit([{ key: `webhook:${clientIp(request)}`, max: 600, windowMs: 10 * 60_000 }]);
    if (wait > 0) return new NextResponse(null, { status: 429, headers: { "Retry-After": String(wait) } });
    const raw = await request.text();
    if (raw.length > 50_000) return NextResponse.json({ error: "Demasiado grande." }, { status: 413 });
    const payload: unknown = JSON.parse(raw);
    if (!payload || typeof payload !== "object" || Array.isArray(payload)) return NextResponse.json({ error: "Inválido." }, { status: 400 });
    const result = await handleWebhook(payload as Record<string, unknown>);
    return NextResponse.json({ result });
  } catch (error) {
    console.error("[Nuvi] Webhook AppyPay:", error instanceof Error ? error.message : error);
    // 500 faz a AppyPay tentar de novo mais tarde.
    return NextResponse.json({ error: "Tenta de novo." }, { status: 500 });
  }
}

/** Compara em tempo constante (não deixa adivinhar o token pela demora da resposta). */
function sameSecret(given: string, expected: string) {
  const a = crypto.createHash("sha256").update(given).digest();
  const b = crypto.createHash("sha256").update(expected).digest();
  return crypto.timingSafeEqual(a, b);
}
