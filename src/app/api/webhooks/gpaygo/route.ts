import { NextRequest, NextResponse } from "next/server";
import { paymentsEnabled, webhookAuthorized, webhookConfigured } from "@/lib/gpaygo";
import { handleWebhook } from "@/lib/payments";
import { takeLimit } from "@/lib/limits";
import { clientIp } from "@/lib/request";

/**
 * Aviso da GPayGo de que uma transação mudou (evento transaction.updated). Vem de fora da Nuvi, sem
 * sessão: só é aceite com o cabeçalho `webhook-secret-key` igual a GPAY_WEBHOOK_SECRET. Sem o
 * segredo definido, recusa tudo: nunca fica aberto por esquecimento.
 */
export async function POST(request: NextRequest) {
  try {
    if (!paymentsEnabled() || !webhookConfigured()) {
      console.error("[Nuvi] Webhook GPayGo recusado: falta GPAY_API_KEY ou GPAY_WEBHOOK_SECRET.");
      return NextResponse.json({ error: "Desligado." }, { status: 503 });
    }
    const wait = await takeLimit([{ key: `webhook:${clientIp(request)}`, max: 600, windowMs: 10 * 60_000 }]);
    if (wait > 0) return new NextResponse(null, { status: 429, headers: { "Retry-After": String(wait) } });
    if (!webhookAuthorized(request.headers.get("webhook-secret-key"))) return NextResponse.json({ error: "Não autorizado." }, { status: 401 });
    const raw = await request.text();
    if (raw.length > 50_000) return NextResponse.json({ error: "Demasiado grande." }, { status: 413 });
    const payload: unknown = JSON.parse(raw);
    if (!payload || typeof payload !== "object" || Array.isArray(payload)) return NextResponse.json({ error: "Inválido." }, { status: 400 });
    const result = await handleWebhook(payload as Record<string, unknown>);
    return NextResponse.json({ received: true, result });
  } catch (error) {
    console.error("[Nuvi] Webhook GPayGo:", error instanceof Error ? error.message : error);
    // Uma resposta diferente de 200 faz a GPayGo tentar de novo mais tarde.
    return NextResponse.json({ error: "Tenta de novo." }, { status: 500 });
  }
}
