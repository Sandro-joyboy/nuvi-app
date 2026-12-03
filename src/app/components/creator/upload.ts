"use client";

import { api } from "@/app/components/sync/api";

// Envio de um vídeo de entrega: pede um endereço à Nuvi, envia o ficheiro direto para o
// Storage (com progresso) e confirma no fim. O vídeo nunca passa pelo servidor da Nuvi.

const BY_EXTENSION: Record<string, string> = {
  mp4: "video/mp4",
  m4v: "video/mp4",
  mov: "video/quicktime",
  webm: "video/webm",
};

/** Tipo do vídeo. Alguns browsers não o dão para .mov: usa a extensão. "" = não aceite. */
export function videoType(file: File): string {
  const t = file.type.toLowerCase();
  if (t === "video/mp4" || t === "video/quicktime" || t === "video/webm") return t;
  return t && t !== "application/octet-stream" ? "" : (BY_EXTENSION[file.name.split(".").pop()?.toLowerCase() ?? ""] ?? "");
}

export const fmtMb = (bytes: number) => `${Math.max(1, Math.round(bytes / 1024 / 1024))} MB`;

/** Uma imagem do vídeo (perto do 1.º segundo), em JPEG pequeno. null se o browser não conseguir. */
export function capturePoster(file: File): Promise<string | null> {
  return new Promise((resolve) => {
    const url = URL.createObjectURL(file);
    const video = document.createElement("video");
    let settled = false;
    const done = (value: string | null) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      URL.revokeObjectURL(url);
      video.removeAttribute("src");
      video.load();
      resolve(value);
    };
    const timer = setTimeout(() => done(null), 8000);
    video.muted = true;
    video.playsInline = true;
    video.preload = "auto";
    video.onerror = () => done(null);
    video.onloadedmetadata = () => {
      video.currentTime = Math.min(1, (video.duration || 0) / 3);
    };
    video.onseeked = () => {
      try {
        const w = 360;
        const h = Math.round((w * video.videoHeight) / (video.videoWidth || 1));
        if (!video.videoWidth || h <= 0 || h > 1200) return done(null);
        const canvas = document.createElement("canvas");
        canvas.width = w;
        canvas.height = h;
        canvas.getContext("2d")?.drawImage(video, 0, 0, w, h);
        const data = canvas.toDataURL("image/jpeg", 0.72);
        done(data.length < 380_000 ? data : null);
      } catch {
        done(null);
      }
    };
    video.src = url;
  });
}

/** PUT com progresso (o fetch não dá progresso de envio). */
function put(url: string, file: File, type: string, onProgress: (p: number) => void, signal: AbortSignal): Promise<boolean> {
  return new Promise((resolve) => {
    const xhr = new XMLHttpRequest();
    xhr.open("PUT", url);
    xhr.setRequestHeader("Content-Type", type);
    xhr.setRequestHeader("x-upsert", "false");
    xhr.upload.onprogress = (e) => e.lengthComputable && onProgress(e.loaded / e.total);
    xhr.onload = () => resolve(xhr.status >= 200 && xhr.status < 300);
    xhr.onerror = () => resolve(false);
    xhr.onabort = () => resolve(false);
    signal.addEventListener("abort", () => xhr.abort(), { once: true });
    xhr.send(file);
  });
}

export interface UploadInput {
  campaignId: string;
  /** Nova versão de uma entrega que já existe. */
  submissionId?: string;
  title?: string;
  file: File;
  poster: string | null;
}

/** Envia e confirma. Devolve "" se correu bem, ou a mensagem de erro. */
export async function uploadDelivery(input: UploadInput, onProgress: (p: number) => void, signal: AbortSignal): Promise<string> {
  const type = videoType(input.file);
  if (!type) return "Envia um vídeo MP4, MOV ou WebM.";
  const start = await api<{ id: string; url: string }>("POST", "/api/creator/deliveries/upload", {
    campaignId: input.campaignId,
    submissionId: input.submissionId ?? null,
    type,
    size: input.file.size,
  });
  if (!start.ok || !start.data) return start.error;

  const sent = await put(start.data.url, input.file, type, onProgress, signal);
  if (signal.aborted) return "Envio cancelado.";
  if (!sent) return "O vídeo não chegou. Confirma a ligação à internet e tenta de novo.";

  // O Storage pode demorar um instante a mostrar o ficheiro: tenta mais duas vezes.
  for (let i = 0; i < 3; i++) {
    const done = await api("POST", "/api/creator/deliveries", {
      uploadId: start.data.id,
      title: input.title ?? "",
      poster: input.poster,
    });
    // "Já foi enviado": uma tentativa anterior chegou ao servidor e só a resposta se perdeu.
    if (done.ok || done.error === "Este vídeo já foi enviado.") return "";
    if (done.status !== 409 || done.error !== "O vídeo ainda não chegou. Tenta de novo.") return done.error;
    await new Promise((r) => setTimeout(r, 1500));
  }
  return "O vídeo ainda não chegou. Tenta de novo.";
}
