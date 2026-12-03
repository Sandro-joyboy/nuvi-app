import "server-only";
import { ApiError } from "./brand";

// AppyPay (gateway angolano): Multicaixa Express (GPO, pedido de pagamento na app) e pagamento
// por referência (REF). Só o servidor fala com a AppyPay: o browser nunca vê as chaves.
//
// Ligação da conta: APPYPAY_CLIENT_ID, APPYPAY_CLIENT_SECRET, APPYPAY_RESOURCE (dados do token),
// APPYPAY_GPO_METHOD e APPYPAY_REF_METHOD (identificadores dos métodos criados no portal da AppyPay).
// APPYPAY_AUTH_URL e APPYPAY_API_URL mudam entre o ambiente de testes e a produção:
// - testes:   https://login.microsoftonline.com/appypaydev.onmicrosoft.com/oauth2/token · https://gwy-api-tst.appypay.co.ao/v2.0
// - produção: (dado pela AppyPay no contrato)                                           · https://gwy-api.appypay.co.ao/v2.0

export interface AppyPayConfig {
  authUrl: string;
  apiUrl: string;
  clientId: string;
  clientSecret: string;
  resource: string;
  gpoMethod: string;
  refMethod: string;
}

/** null = ainda não ligado (as páginas mostram que os pagamentos não estão ativos). */
export function appyPayConfig(): AppyPayConfig | null {
  const e = process.env;
  const clientId = e.APPYPAY_CLIENT_ID?.trim();
  const clientSecret = e.APPYPAY_CLIENT_SECRET?.trim();
  if (!clientId || !clientSecret) return null;
  return {
    authUrl: (e.APPYPAY_AUTH_URL?.trim() || "https://login.microsoftonline.com/appypaydev.onmicrosoft.com/oauth2/token").replace(/\/+$/, ""),
    apiUrl: (e.APPYPAY_API_URL?.trim() || "https://gwy-api-tst.appypay.co.ao/v2.0").replace(/\/+$/, ""),
    clientId,
    clientSecret,
    resource: e.APPYPAY_RESOURCE?.trim() || "2aed7612-de64-46b5-9e59-1f48f8902d14",
    gpoMethod: e.APPYPAY_GPO_METHOD?.trim() || "",
    refMethod: e.APPYPAY_REF_METHOD?.trim() || "",
  };
}

export const paymentsEnabled = () => appyPayConfig() !== null;

const TIMEOUT = 20_000;

/* ---------------- Token ---------------- */

interface Token {
  value: string;
  expiresAt: number;
}

const root = globalThis as typeof globalThis & { __appyToken?: Token };

async function token(c: AppyPayConfig): Promise<string> {
  const cached = root.__appyToken;
  if (cached && cached.expiresAt > Date.now() + 60_000) return cached.value;
  const body = new URLSearchParams({ grant_type: "client_credentials", client_id: c.clientId, client_secret: c.clientSecret, resource: c.resource });
  const res = await fetch(c.authUrl, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body,
    cache: "no-store",
    signal: AbortSignal.timeout(TIMEOUT),
  });
  const json = (await res.json().catch(() => null)) as { access_token?: string; expires_in?: number | string } | null;
  if (!res.ok || !json?.access_token) throw new Error(`AppyPay não deu token (${res.status}).`);
  root.__appyToken = { value: json.access_token, expiresAt: Date.now() + (Number(json.expires_in) || 3000) * 1000 };
  return json.access_token;
}

async function call<T>(c: AppyPayConfig, method: "GET" | "POST", path: string, body?: unknown): Promise<{ status: number; json: T | null }> {
  const res = await fetch(c.apiUrl + path, {
    method,
    headers: {
      Authorization: `Bearer ${await token(c)}`,
      Accept: "application/json",
      ...(body !== undefined && { "Content-Type": "application/json" }),
    },
    body: body === undefined ? undefined : JSON.stringify(body),
    cache: "no-store",
    signal: AbortSignal.timeout(TIMEOUT),
  });
  return { status: res.status, json: (await res.json().catch(() => null)) as T | null };
}

/* ---------------- Cobranças ---------------- */

export interface ResponseStatus {
  successful?: boolean;
  status?: string;
  code?: number;
  message?: string;
}

export interface Reference {
  entity?: string;
  referenceNumber?: string;
  dueDate?: string;
}

export interface ChargeResult {
  id: string;
  merchantTransactionId: string;
  amount: number;
  reference: Reference | null;
  responseStatus: ResponseStatus;
}

export type ChargeState = "pendente" | "pago" | "falhou" | "expirou";

/** Lê o estado que a AppyPay devolve, com ou sem espaços e maiúsculas. */
export function stateOf(status: string | undefined, code?: number): ChargeState {
  const s = (status ?? "").trim().toLowerCase();
  if (s === "success" || s === "paid" || s === "successful" || code === 100) return "pago";
  if (s === "pending" || s === "processing" || code === 101 || code === 319) return "pendente";
  if (s === "expired" || code === 210 || code === 211 || code === 245) return "expirou";
  if (s === "" && code === undefined) return "pendente";
  return "falhou";
}

/** Mensagem para a marca, por código da AppyPay. */
export function messageFor(code: number | undefined, fallback: string): string {
  if (code === 209 || code === 223 || code === 231) return "O pagamento foi recusado. Confirma o saldo e tenta de novo.";
  if (code === 210 || code === 211 || code === 245) return "O pedido de pagamento expirou. Tenta de novo.";
  if ([717, 718, 719, 720, 726, 760].includes(code ?? -1)) return "A AppyPay recusou os dados do pagamento.";
  if ([301, 306, 308, 411, 900, 901].includes(code ?? -1)) return "A AppyPay não está a responder. Tenta de novo daqui a pouco.";
  return fallback;
}

/**
 * Pede um pagamento. Multicaixa Express: a AppyPay envia o pedido para o telemóvel e a pessoa tem
 * ~90 s para confirmar na app; a resposta pode vir já paga (200) ou pendente (202, confirmada depois
 * pelo webhook). Referência: devolve entidade, referência e validade.
 */
export async function createCharge(input: {
  amountKz: number;
  merchantTx: string;
  description: string;
  method: "express" | "referencia";
  phone?: string;
}): Promise<ChargeResult> {
  const c = appyPayConfig();
  if (!c) throw new ApiError(503, "Os pagamentos ainda não estão ligados.");
  const paymentMethod = input.method === "express" ? c.gpoMethod : c.refMethod;
  if (!paymentMethod) throw new ApiError(503, "Este método ainda não está ligado.");
  const body = {
    amount: input.amountKz,
    currency: "AOA",
    description: input.description.replace(/[^A-Za-z0-9 ]/g, "").slice(0, 100),
    merchantTransactionId: input.merchantTx,
    paymentMethod,
    paymentInfo: input.method === "express" ? { phoneNumber: input.phone } : {},
  };
  const { status, json } = await call<ChargeResult & { error?: string }>(c, "POST", "/charges", body);
  if (!json || (status !== 200 && status !== 202) || !json.id) {
    throw new ApiError(502, messageFor(json?.responseStatus?.code, "A AppyPay não aceitou o pedido. Tenta de novo."));
  }
  return json;
}

export interface ChargeDetails {
  id: string;
  merchantTransactionId: string;
  amount: number;
  status: string;
  reference: Reference | null;
}

/** O estado atual de uma cobrança, lido da própria AppyPay (é assim que se confirma um webhook). */
export async function getCharge(providerId: string): Promise<ChargeDetails | null> {
  const c = appyPayConfig();
  if (!c) throw new ApiError(503, "Os pagamentos ainda não estão ligados.");
  if (!/^[\w-]{1,80}$/.test(providerId)) return null;
  const { status, json } = await call<{ payment?: ChargeDetails } & ChargeDetails>(c, "GET", `/charges/${encodeURIComponent(providerId)}`);
  if (status === 404) return null;
  if (status !== 200 || !json) throw new Error(`AppyPay respondeu ${status} ao ler a cobrança.`);
  return json.payment ?? json;
}
