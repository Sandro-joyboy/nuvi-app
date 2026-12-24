import "server-only";
import crypto from "crypto";
import { ApiError } from "./brand";

// GPayGo (gateway angolano): Multicaixa Express (pedido no telemóvel) e pagamento por referência.
// Só o servidor fala com a GPayGo: o browser nunca vê as chaves.
//
// - GPAY_API_KEY: chave de API do painel (Chaves API). Vai no cabeçalho `gpay-x-api: Bearer …`.
// - GPAY_WEBHOOK_SECRET: secret key dada ao registar o webhook no painel. A GPayGo envia-a no
//   cabeçalho `webhook-secret-key`, e é também o `nece-token` da consulta de uma transação.
// Documentação: https://www.gpaygo.com/document

const PAY_URL = "https://paypay-gateway.gpaygo.com/api/pay";
const VERIFY_URL = "https://api.gpaygo.com/necessity/transactions/";
const TIMEOUT = 20_000;

const apiKey = () => process.env.GPAY_API_KEY?.trim() || "";
const webhookSecret = () => process.env.GPAY_WEBHOOK_SECRET?.trim() || "";

/** Falso = ainda não ligado (as páginas mostram que os carregamentos não estão ativos). */
export const paymentsEnabled = () => apiKey() !== "";

export type ChargeState = "pendente" | "pago" | "falhou" | "expirou";

export interface Reference {
  entity?: string;
  referenceNumber?: string;
  dueDate?: string;
}

export interface ChargeResult {
  id: string;
  state: ChargeState;
  reference: Reference | null;
}

/** "Pending" / "pending" / "success" / "failed" → estado da Nuvi. */
export function stateOf(status: unknown): ChargeState | null {
  const s = typeof status === "string" ? status.trim().toLowerCase() : "";
  if (s === "success" || s === "successful" || s === "paid" || s === "completed") return "pago";
  if (s === "pending" || s === "processing") return "pendente";
  if (s === "expired") return "expirou";
  if (s === "failed" || s === "cancelled" || s === "canceled" || s === "refused" || s === "rejected") return "falhou";
  return null;
}

/**
 * Pede um pagamento. Referência: devolve entidade, referência e validade. Multicaixa Express: a
 * GPayGo envia o pedido para o telemóvel e a confirmação chega depois pelo webhook.
 */
export async function createCharge(input: {
  amountKz: number;
  transactionId: string;
  description: string;
  method: "express" | "referencia";
  phone?: string;
  customer: { name: string; email?: string };
  redirectUrl: string;
}): Promise<ChargeResult> {
  const key = apiKey();
  if (!key) throw new ApiError(503, "Os pagamentos ainda não estão ligados.");
  const body = {
    amount: input.amountKz,
    redirect_url: input.redirectUrl,
    description: input.description.slice(0, 100),
    customer: {
      name: input.customer.name.slice(0, 100) || "Marca Nuvi",
      ...(input.phone && { phone: input.phone }),
      ...(input.customer.email && { email: input.customer.email }),
    },
    payment_method: input.method === "express" ? "multicaixa" : "reference",
    transaction_type: "payment",
    transaction_id: input.transactionId,
  };
  let res: Response;
  try {
    res = await fetch(PAY_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json", "gpay-x-api": `Bearer ${key}` },
      body: JSON.stringify(body),
      cache: "no-store",
      signal: AbortSignal.timeout(TIMEOUT),
    });
  } catch {
    throw new ApiError(502, "A GPayGo não está a responder. Tenta de novo daqui a pouco.");
  }
  const json = (await res.json().catch(() => null)) as {
    success?: boolean;
    message?: string;
    data?: { id?: string; responseStatus?: { successful?: boolean; status?: string; message?: string; reference?: Reference | null } };
  } | null;
  const rs = json?.data?.responseStatus;
  if (!res.ok || !json?.success || !json.data?.id || rs?.successful === false) {
    console.error("[Nuvi] GPayGo recusou o pagamento:", res.status, JSON.stringify(json).slice(0, 500));
    if (res.status === 401 || res.status === 403) throw new ApiError(503, "Os pagamentos estão desligados de momento.");
    throw new ApiError(502, "A GPayGo não aceitou o pedido. Tenta de novo.");
  }
  const reference = rs?.reference?.referenceNumber && rs.reference.entity ? rs.reference : null;
  return { id: json.data.id, state: stateOf(rs?.status) ?? "pendente", reference };
}

/**
 * O estado de uma transação, lido da própria GPayGo. null quando a consulta não dá resposta
 * utilizável (sem secret key, erro, formato desconhecido): quem chama fica com o que já sabia.
 */
export async function verifyTransaction(transactionId: string): Promise<{ state: ChargeState; reference: Reference | null } | null> {
  const secret = webhookSecret();
  if (!secret || !/^[A-Za-z0-9]{1,32}$/.test(transactionId)) return null;
  try {
    const res = await fetch(VERIFY_URL + transactionId, {
      headers: { Accept: "application/json", "nece-token": secret },
      cache: "no-store",
      signal: AbortSignal.timeout(TIMEOUT),
    });
    const json = (await res.json().catch(() => null)) as Record<string, unknown> | null;
    if (!res.ok || !json) {
      console.error("[Nuvi] Consulta GPayGo:", res.status, JSON.stringify(json).slice(0, 300));
      return null;
    }
    // O formato da resposta não está documentado: procura a transação nos sítios prováveis.
    const obj = (v: unknown) => (v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : null);
    const data = obj(json.data);
    const tx = obj(data?.transaction) ?? obj(json.transaction) ?? data ?? json;
    if (tx.transaction_id !== undefined && tx.transaction_id !== transactionId) return null;
    const state = stateOf(tx.status);
    if (!state) {
      console.error("[Nuvi] Consulta GPayGo sem estado reconhecido:", JSON.stringify(json).slice(0, 300));
      return null;
    }
    const ref = obj(tx.reference) as Reference | null;
    return { state, reference: ref?.referenceNumber && ref.entity ? ref : null };
  } catch (error) {
    console.error("[Nuvi] Consulta GPayGo falhou:", error instanceof Error ? error.message : error);
    return null;
  }
}

/** O cabeçalho `webhook-secret-key` confere com GPAY_WEBHOOK_SECRET (em tempo constante). */
export function webhookAuthorized(given: string | null): boolean {
  const expected = webhookSecret();
  if (!expected || !given) return false;
  const a = crypto.createHash("sha256").update(given).digest();
  const b = crypto.createHash("sha256").update(expected).digest();
  return crypto.timingSafeEqual(a, b);
}

export const webhookConfigured = () => webhookSecret() !== "";
