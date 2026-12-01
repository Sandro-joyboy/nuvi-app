import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";

/** Endereço oficial do site: APP_URL, se existir. Sem ele, o endereço deste servidor. */
export function appOrigin(request: NextRequest): string {
  const configured = process.env.APP_URL?.trim();
  return configured ? new URL(configured).origin : request.nextUrl.origin;
}

/** O pedido vem das páginas da Nuvi? Bloqueia formulários e scripts de outros sites (CSRF). */
export function isSameOrigin(request: NextRequest): boolean {
  const site = request.headers.get("sec-fetch-site");
  if (site && site !== "same-origin") return false;
  try {
    const origin = new URL(request.headers.get("origin") ?? "");
    return process.env.APP_URL?.trim() ? origin.origin === appOrigin(request) : origin.host === request.headers.get("host");
  } catch {
    return false; // sem Origin ou "null"
  }
}

/**
 * Redireciona dentro da Nuvi com um endereço relativo. Com request.url, o servidor usava o nome
 * que ele conhece (ex.: localhost) e o browser saía do endereço aberto.
 */
export const redirectInside = (path: string, status: 303 | 307 = 307) =>
  new NextResponse(null, { status, headers: { Location: path } });

const MAX_BODY = 4096;

const fail = (error: string, status: number) => NextResponse.json({ error }, { status });

/** A base de dados não respondeu. O detalhe fica só nos registos do servidor. */
export function unavailable(error: unknown): NextResponse {
  console.error("[Nuvi] Base de dados indisponível:", error instanceof Error ? error.message : "erro desconhecido");
  return fail("Serviço indisponível. Tenta de novo daqui a pouco.", 503);
}

/** Lê o JSON de um pedido da própria Nuvi. Devolve a resposta de erro se algo não estiver certo. */
export async function readJson(request: NextRequest, maxBytes = MAX_BODY): Promise<Record<string, unknown> | NextResponse> {
  if (!isSameOrigin(request)) return fail("Pedido recusado.", 403);
  if (!request.headers.get("content-type")?.toLowerCase().startsWith("application/json")) {
    return fail("Formato não suportado.", 415);
  }
  try {
    // Conta enquanto lê: o Content-Length pode faltar ou mentir.
    const chunks: Uint8Array[] = [];
    let size = 0;
    const reader = request.body?.getReader();
    while (reader) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > maxBytes) {
        void reader.cancel().catch(() => {});
        return fail("Pedido demasiado grande.", 413);
      }
      chunks.push(value);
    }
    const body: unknown = JSON.parse(Buffer.concat(chunks).toString("utf8"));
    if (body && typeof body === "object" && !Array.isArray(body)) return body as Record<string, unknown>;
  } catch {
    /* JSON inválido */
  }
  return fail("Pedido inválido.", 400);
}

/**
 * IP de quem pede: o último da lista, que é o acrescentado pelo proxy mais próximo.
 * Sem proxy à frente pode ser falsificado, por isso é só um limite extra.
 */
export function clientIp(request: NextRequest): string {
  return request.headers.get("x-forwarded-for")?.split(",").at(-1)?.trim().slice(0, 64) || "desconhecido";
}
