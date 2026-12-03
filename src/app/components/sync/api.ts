"use client";

import { activeCompany, currentAccount } from "@/app/components/account-storage";
import { sessionExpired } from "@/app/components/session";

export interface ApiResult<T> {
  /** 0 = sem ligação ao servidor. */
  status: number;
  ok: boolean;
  data: T | null;
  /** Mensagem para mostrar, quando não correu bem. */
  error: string;
  /** Segundos a esperar, quando o servidor o pede. */
  retryAfter: number;
}

const TIMEOUT_MS = 30_000;

/** Endereço da API da empresa. "" = a principal. */
export const companyPath = (path = "", company: string = activeCompany() ?? "") => `/api/brand/${company || "main"}${path}`;

/**
 * Pedido à API da marca. Leva sempre a conta que este separador tem aberta: se entretanto
 * entraram com outra, o servidor recusa e os dados não se misturam. Nunca lança erros.
 */
export async function api<T>(
  method: "GET" | "POST" | "PUT" | "PATCH" | "DELETE",
  url: string,
  body?: unknown,
  { ifAbsent = false }: { ifAbsent?: boolean } = {}
): Promise<ApiResult<T>> {
  try {
    const res = await fetch(url, {
      method,
      cache: "no-store",
      signal: AbortSignal.timeout(TIMEOUT_MS),
      headers: {
        "X-Nuvi-Account": currentAccount() ?? "",
        ...(body !== undefined && { "Content-Type": "application/json" }),
        ...(ifAbsent && { "If-None-Match": "*" }),
      },
      ...(body !== undefined && { body: JSON.stringify(body) }),
    });
    // Sem sessão numa área com conta: pede para voltar a entrar (os rascunhos ficam guardados).
    if (res.status === 401 && /^\/api\/(brand|creator|account|admin)\//.test(url)) sessionExpired();
    const json: unknown = res.status === 204 ? null : await res.json();
    return {
      status: res.status,
      ok: res.ok,
      data: res.ok ? (json as T) : null,
      error: res.ok ? "" : ((json as { error?: string } | null)?.error ?? "Não foi possível concluir. Tenta de novo."),
      retryAfter: Number(res.headers.get("Retry-After")) || 0,
    };
  } catch {
    return { status: 0, ok: false, data: null, error: "Sem ligação ao servidor. Tenta de novo.", retryAfter: 0 };
  }
}
