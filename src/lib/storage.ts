import "server-only";
import { ApiError } from "./brand";

// Vídeos das entregas no Supabase Storage, num bucket privado. A chave secreta fica só no
// servidor: o browser recebe apenas endereços assinados, curtos e para um único ficheiro.

export const VIDEO_TYPES = { "video/mp4": "mp4", "video/quicktime": "mov", "video/webm": "webm" } as const;
export type VideoType = keyof typeof VIDEO_TYPES;

/** Tamanho máximo de um vídeo. O plano grátis do Supabase aceita até 50 MB por ficheiro. */
export const maxVideoBytes = () => Math.max(1, Math.min(5000, Number(process.env.VIDEO_MAX_MB) || 50)) * 1024 * 1024;

function config() {
  const url = process.env.SUPABASE_URL?.replace(/\/+$/, "");
  const key = process.env.SUPABASE_SECRET_KEY;
  if (!url || !key) throw new ApiError(503, "O envio de vídeos ainda não está ligado.");
  return { base: `${url}/storage/v1`, key, bucket: process.env.VIDEO_BUCKET || "entregas" };
}

/** Só aceita as chaves que a Nuvi cria (ver uploads.object_key). */
const KEY = /^[0-9a-f-]{36}\/[0-9a-f-]{36}\.(mp4|mov|webm)$/;

async function storage(path: string, init: RequestInit = {}) {
  const { base, key } = config();
  const res = await fetch(base + path, {
    ...init,
    cache: "no-store",
    signal: AbortSignal.timeout(15_000),
    headers: { Authorization: `Bearer ${key}`, apikey: key, ...init.headers },
  });
  return res;
}

const objectPath = (objectKey: string) => {
  if (!KEY.test(objectKey)) throw new Error("Chave de vídeo inválida.");
  return `${config().bucket}/${objectKey}`;
};

async function signed(path: string, body: unknown, field: "url" | "signedURL") {
  const res = await storage(path, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  const json = (await res.json().catch(() => null)) as Record<string, unknown> | null;
  const relative = json?.[field];
  if (!res.ok || typeof relative !== "string" || !relative.startsWith("/")) {
    throw new Error(`Storage respondeu ${res.status} ao assinar.`);
  }
  return config().base + relative;
}

/** Endereço para o browser enviar o vídeo com PUT. Vale 2 horas e não substitui ficheiros. */
export const uploadUrl = (objectKey: string) => signed(`/object/upload/sign/${objectPath(objectKey)}`, {}, "url");

/** Endereço para ver o vídeo, por pouco tempo. */
export const viewUrl = (objectKey: string, seconds = 2 * 3600) =>
  signed(`/object/sign/${objectPath(objectKey)}`, { expiresIn: seconds }, "signedURL");

/**
 * O que ficou guardado: tamanho, tipo e os primeiros bytes, para confirmar que é mesmo um vídeo.
 * null se o ficheiro não existir.
 */
export async function peek(objectKey: string): Promise<{ size: number; type: string; head: Buffer } | null> {
  const res = await storage(`/object/authenticated/${objectPath(objectKey)}`, { headers: { Range: "bytes=0-63" } });
  if (res.status === 400 || res.status === 404) return null;
  if (!res.ok) throw new Error(`Storage respondeu ${res.status} ao ler o vídeo.`);
  // Com 206, o total vem depois da barra. Se o servidor ignorar o Range, vem no Content-Length.
  const total = Number(/\/(\d+)$/.exec(res.headers.get("content-range") ?? "")?.[1] ?? res.headers.get("content-length"));
  const reader = res.body?.getReader();
  const first = reader ? await reader.read() : { value: undefined };
  await reader?.cancel().catch(() => {});
  return {
    size: Number.isFinite(total) ? total : 0,
    type: (res.headers.get("content-type") ?? "").split(";")[0].trim().toLowerCase(),
    head: Buffer.from(first.value ?? new Uint8Array()).subarray(0, 64),
  };
}

/** Os primeiros bytes de um MP4/MOV (caixa ISO) ou de um WebM (EBML). */
export function looksLikeVideo(head: Buffer, type: VideoType): boolean {
  if (type === "video/webm") return head.subarray(0, 4).equals(Buffer.from([0x1a, 0x45, 0xdf, 0xa3]));
  return ["ftyp", "moov", "wide", "mdat", "free", "skip"].includes(head.subarray(4, 8).toString("latin1"));
}

/** Apaga ficheiros. Não falha o pedido se o Storage não responder: fica só registado. */
export async function removeObjects(objectKeys: string[]) {
  if (objectKeys.length === 0) return;
  try {
    const { bucket } = config();
    const res = await storage(`/object/${bucket}`, {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ prefixes: objectKeys.filter((k) => KEY.test(k)) }),
    });
    if (!res.ok) console.error("[Nuvi] Storage não apagou os vídeos:", res.status);
  } catch (error) {
    console.error("[Nuvi] Storage não apagou os vídeos:", (error as Error).message);
  }
}

