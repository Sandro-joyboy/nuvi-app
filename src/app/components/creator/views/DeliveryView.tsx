"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type DragEvent } from "react";
import { HugeiconsIcon } from "@hugeicons/react";
import {
  AlertCircleIcon,
  ArrowLeft01Icon,
  CheckmarkCircle02Icon,
  CloudUploadIcon,
  PlayIcon,
  Video01Icon,
} from "@hugeicons/core-free-icons";
import { DELIVERY_LABEL, VIDEO_ACCEPT, type Delivery, type DeliveryPage, type DeliveryStatus } from "@/lib/creator-model";
import { useCreatorApi } from "../data";
import { CampaignThumb, Panel, Pay, Section } from "../parts";
import { capturePoster, fmtMb, uploadDelivery, videoType } from "../upload";

const TONE: Record<DeliveryStatus, string> = {
  rever: "bg-(--nv-accent-soft) text-[#0062C4] dark:text-[#60B5FF]",
  criador: "bg-[#FF9500]/14 text-[#B25E00] dark:text-[#FFB340]",
  aprovada: "bg-[#34C759]/15 text-[#1a7f37] dark:text-[#5fd17a]",
  recusada: "bg-(--nv-fill) text-(--nv-text-3)",
};

const BAR: Record<DeliveryStatus, string> = {
  rever: "bg-[linear-gradient(180deg,#5DB6F5,#0076E8)]",
  criador: "bg-[#FF9500]",
  aprovada: "bg-[#34C759]",
  recusada: "bg-(--nv-fill)",
};

const fmtDay = (iso: string) => new Date(iso).toLocaleDateString("pt-PT", { day: "numeric", month: "short" }).replace(".", "");
const fmtTime = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;

export default function DeliveryView({ campaignId }: { campaignId: string }) {
  const { data, error, loading, reload } = useCreatorApi<DeliveryPage>(`/api/creator/deliveries?campaign=${encodeURIComponent(campaignId)}`);

  if (loading && !data) {
    return (
      <div className="flex flex-col gap-6">
        <BackLink />
        <Panel className="h-28 animate-pulse motion-reduce:animate-none">{null}</Panel>
        <Panel className="h-56 animate-pulse motion-reduce:animate-none">{null}</Panel>
      </div>
    );
  }
  if (!data) {
    return (
      <div className="flex flex-col gap-6">
        <BackLink />
        <Panel className="flex flex-col items-center py-12 text-center">
          <p className="text-[17px] font-bold">Campanha não encontrada</p>
          <p className="mt-1 text-[13.5px] text-(--nv-text-3)">{error && error !== "Não encontrado." ? error : "Só podes entregar vídeos nas campanhas em que foste aceite."}</p>
        </Panel>
      </div>
    );
  }

  const { campaign, videos, items, open, maxBytes } = data;
  const active = items.filter((s) => s.status !== "recusada");
  const approved = items.filter((s) => s.status === "aprovada").length;
  const canSend = open && active.length < videos;
  const waitingFirst = items.some((s) => s.status === "criador");
  const deliveries = items.length > 0 && (
    <Section title="As tuas entregas">
      <div className="flex flex-col gap-3">
        {items
          .slice()
          .reverse()
          .map((s) => (
            <DeliveryCard key={s.id} delivery={s} campaignId={campaign.id} maxBytes={maxBytes} canResend={open} onDone={reload} />
          ))}
      </div>
    </Section>
  );

  return (
    <div className="flex flex-col gap-7">
      <BackLink />

      <header className="flex items-center gap-4">
        <CampaignThumb campaign={campaign} size={64} />
        <div className="min-w-0">
          <p className="truncate text-[13px] font-semibold text-(--nv-text-3)">{campaign.brand}</p>
          <h1 className="line-clamp-2 text-[24px] leading-tight font-bold tracking-[-0.03em] sm:text-[28px]">{campaign.name}</h1>
          <Pay campaign={campaign} className="mt-0.5 !text-[13.5px]" />
        </div>
      </header>

      {/* Progresso: um traço por vídeo pedido */}
      <Panel>
        <div className="flex items-end justify-between gap-3">
          <p className="text-[15px] font-bold">
            {active.length} de {videos} {videos === 1 ? "vídeo entregue" : "vídeos entregues"}
          </p>
          {approved > 0 && (
            <p className="text-[13px] font-semibold text-[#1a7f37] dark:text-[#5fd17a]">
              {approved} {approved === 1 ? "aprovado" : "aprovados"}
            </p>
          )}
        </div>
        <div className="mt-3 flex gap-1.5" aria-hidden>
          {Array.from({ length: videos }, (_, i) => (
            <span key={i} className={`h-2.5 flex-1 rounded-full ${active[i] ? BAR[active[i].status] : "bg-(--nv-fill)"}`} />
          ))}
        </div>
        {!open && <p className="mt-3 text-[13px] font-medium text-(--nv-text-3)">A marca terminou esta campanha.</p>}
      </Panel>

      {/* Se a marca pediu alterações, isso vem primeiro; depois, enviar um vídeo novo. */}
      {waitingFirst && deliveries}
      {canSend && (
        <Uploader key={active.length} campaignId={campaign.id} defaultTitle={`Vídeo ${active.length + 1}`} maxBytes={maxBytes} onDone={reload} />
      )}
      {!waitingFirst && deliveries}

      {campaign.message && (
        <Section title="Briefing">
          <Panel>
            <p className="text-[14px] leading-relaxed whitespace-pre-line text-(--nv-text-2)">{campaign.message}</p>
          </Panel>
        </Section>
      )}
    </div>
  );
}

function BackLink() {
  return (
    <Link
      href="/criador/campanhas"
      className="-ml-1 inline-flex w-fit items-center gap-1 rounded-full px-1 text-[13.5px] font-semibold text-(--nv-text-2) hover:text-(--nv-text)"
    >
      <HugeiconsIcon icon={ArrowLeft01Icon} size={18} strokeWidth={2} />
      As minhas campanhas
    </Link>
  );
}

/* ---------------- Uma entrega ---------------- */

function DeliveryCard({
  delivery: s,
  campaignId,
  maxBytes,
  canResend,
  onDone,
}: {
  delivery: Delivery;
  campaignId: string;
  maxBytes: number;
  canResend: boolean;
  onDone: () => void;
}) {
  const waiting = s.status === "criador";
  const [open, setOpen] = useState(waiting);
  const [versionId, setVersionId] = useState(s.versions.at(-1)?.id ?? "");
  const [resending, setResending] = useState(false);
  const videoRef = useRef<HTMLVideoElement>(null);
  const version = s.versions.find((v) => v.id === versionId) ?? s.versions.at(-1);
  const latest = s.versions.at(-1);
  const comments = s.comments.filter((c) => c.versionId === version?.id);

  const seek = (t: number) => {
    const v = videoRef.current;
    if (!v) return;
    v.currentTime = t;
    void v.play().catch(() => {});
  };

  return (
    <Panel className={waiting ? "shadow-[0_0_0_1.5px_rgba(255,149,0,0.45)]" : ""}>
      <button type="button" onClick={() => setOpen((o) => !o)} aria-expanded={open} className="flex w-full items-center gap-3.5 text-left">
        <span className="sq relative flex h-[84px] w-[48px] shrink-0 items-center justify-center overflow-hidden rounded-[12px] bg-[linear-gradient(160deg,#1d2b3a,#0b1320)]">
          {latest?.poster && (
            // Imagem pequena tirada do próprio vídeo, guardada como data URL.
            // eslint-disable-next-line @next/next/no-img-element
            <img src={latest.poster} alt="" className="absolute inset-0 h-full w-full object-cover" />
          )}
          <HugeiconsIcon icon={PlayIcon} size={16} strokeWidth={2} className="relative text-white drop-shadow" />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-[15px] font-bold">{s.title}</span>
          <span className="block text-[12.5px] text-(--nv-text-3)">
            {s.versions.length > 1 ? `Versão ${s.versions.length} · ` : ""}
            {fmtDay(latest?.createdAt ?? s.createdAt)}
            {s.comments.length > 0 && ` · ${s.comments.length} ${s.comments.length === 1 ? "comentário" : "comentários"}`}
          </span>
        </span>
        <span className={`shrink-0 rounded-full px-2.5 py-1 text-[12px] font-bold ${TONE[s.status]}`}>{DELIVERY_LABEL[s.status]}</span>
      </button>

      {open && version && (
        <div className="mt-4 flex flex-col gap-4 border-t border-(--nv-line) pt-4 sm:flex-row sm:items-start">
          <div className="flex flex-col gap-2 sm:w-[260px] sm:shrink-0">
            <video
              ref={videoRef}
              key={version.id}
              src={version.src}
              poster={version.poster ?? undefined}
              controls
              playsInline
              preload="metadata"
              className="sq aspect-[9/16] max-h-[460px] w-full rounded-[16px] bg-black object-contain"
            />
            {s.versions.length > 1 && (
              <div role="group" aria-label="Versões" className="flex flex-wrap gap-1.5">
                {s.versions.map((v, i) => (
                  <button
                    key={v.id}
                    type="button"
                    onClick={() => setVersionId(v.id)}
                    aria-pressed={v.id === version.id}
                    className={`h-8 rounded-full px-3 text-[12.5px] font-semibold ${
                      v.id === version.id ? "bg-(--nv-text) text-(--nv-panel)" : "bg-(--nv-fill) text-(--nv-text-2)"
                    }`}
                  >
                    V{i + 1}
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="flex min-w-0 flex-1 flex-col gap-3">
            {waiting && (
              <p className="flex items-center gap-2 rounded-[14px] bg-[#FF9500]/12 px-3 py-2.5 text-[13.5px] font-semibold text-[#B25E00] dark:text-[#FFB340]">
                <HugeiconsIcon icon={AlertCircleIcon} size={18} strokeWidth={2} />A marca pediu alterações
              </p>
            )}
            {s.status === "aprovada" && (
              <p className="flex items-center gap-2 rounded-[14px] bg-[#34C759]/12 px-3 py-2.5 text-[13.5px] font-semibold text-[#1a7f37] dark:text-[#5fd17a]">
                <HugeiconsIcon icon={CheckmarkCircle02Icon} size={18} strokeWidth={2} />A marca aprovou este vídeo
              </p>
            )}

            {comments.length > 0 ? (
              <ul className="flex flex-col gap-1">
                {comments.map((c) => (
                  <li key={c.id} className={`flex items-start gap-2.5 rounded-[14px] p-2 ${c.resolved ? "opacity-55" : ""}`}>
                    <button
                      type="button"
                      onClick={() => seek(c.time)}
                      className="mt-px shrink-0 rounded-full bg-(--nv-accent-soft) px-2 py-0.5 text-[12px] font-bold text-[#0062C4] tabular-nums hover:brightness-95 dark:text-[#60B5FF]"
                      aria-label={`Ir para ${fmtTime(c.time)}`}
                    >
                      {fmtTime(c.time)}
                    </button>
                    <p className={`min-w-0 flex-1 text-[14px] leading-snug whitespace-pre-line ${c.resolved ? "line-through" : ""}`}>{c.text}</p>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-[13.5px] text-(--nv-text-3)">{s.status === "rever" ? "A marca ainda está a ver este vídeo." : "Sem comentários nesta versão."}</p>
            )}

            {waiting && canResend && version.id === latest?.id && (
              resending ? (
                <Uploader
                  campaignId={campaignId}
                  submissionId={s.id}
                  maxBytes={maxBytes}
                  onDone={onDone}
                  onCancel={() => setResending(false)}
                />
              ) : (
                <button type="button" onClick={() => setResending(true)} className="nuvi-btn sq w-fit !h-11 !px-5">
                  <HugeiconsIcon icon={CloudUploadIcon} size={18} strokeWidth={2} />
                  Enviar nova versão
                </button>
              )
            )}
          </div>
        </div>
      )}
    </Panel>
  );
}

/* ---------------- Enviar um vídeo ---------------- */

function Uploader({
  campaignId,
  submissionId,
  defaultTitle = "",
  maxBytes,
  onDone,
  onCancel,
}: {
  campaignId: string;
  submissionId?: string;
  defaultTitle?: string;
  maxBytes: number;
  onDone: () => void;
  onCancel?: () => void;
}) {
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState("");
  const [poster, setPoster] = useState<string | null>(null);
  const [title, setTitle] = useState(defaultTitle);
  const [progress, setProgress] = useState<number | null>(null);
  const [error, setError] = useState("");
  const [over, setOver] = useState(false);
  const abort = useRef<AbortController | null>(null);
  const previewRef = useRef("");
  const input = useRef<HTMLInputElement>(null);

  // O endereço local do vídeo ocupa memória: liberta-o ao sair.
  useEffect(
    () => () => {
      abort.current?.abort();
      if (previewRef.current) URL.revokeObjectURL(previewRef.current);
    },
    []
  );

  const pick = (f: File | undefined) => {
    if (!f) return;
    setError("");
    if (!videoType(f)) return setError("Escolhe um vídeo MP4, MOV ou WebM.");
    if (f.size > maxBytes) return setError(`Este vídeo tem ${fmtMb(f.size)}. O máximo é ${fmtMb(maxBytes)}.`);
    if (previewRef.current) URL.revokeObjectURL(previewRef.current);
    previewRef.current = URL.createObjectURL(f);
    setPreview(previewRef.current);
    setFile(f);
    setPoster(null);
    void capturePoster(f).then(setPoster);
  };

  const reset = () => {
    if (previewRef.current) URL.revokeObjectURL(previewRef.current);
    previewRef.current = "";
    setPreview("");
    setFile(null);
    setPoster(null);
    setError("");
    if (input.current) input.current.value = "";
  };

  const send = async () => {
    if (!file || progress !== null) return;
    setError("");
    setProgress(0);
    abort.current = new AbortController();
    const err = await uploadDelivery({ campaignId, submissionId, title, file, poster }, setProgress, abort.current.signal);
    setProgress(null);
    if (err) return setError(err);
    reset();
    onDone();
  };

  const onDrop = (e: DragEvent) => {
    e.preventDefault();
    setOver(false);
    pick(e.dataTransfer.files[0]);
  };

  const sending = progress !== null;

  return (
    <Panel className={submissionId ? "!bg-transparent !p-0 !shadow-none" : ""}>
      <input ref={input} type="file" accept={VIDEO_ACCEPT} className="sr-only" tabIndex={-1} onChange={(e) => pick(e.target.files?.[0])} />

      {!file ? (
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setOver(true);
          }}
          onDragLeave={() => setOver(false)}
          onDrop={onDrop}
          className={`flex flex-col items-center rounded-[20px] border-[1.5px] border-dashed px-5 py-9 text-center transition-colors ${
            over ? "border-[#0076E8] bg-(--nv-accent-soft)" : "border-(--nv-line-strong)"
          }`}
        >
          <span className="flex h-14 w-14 items-center justify-center rounded-full bg-[linear-gradient(160deg,#5DB6F5,#0076E8)] text-white shadow-[0_8px_24px_-8px_rgba(0,118,232,0.6)]">
            <HugeiconsIcon icon={CloudUploadIcon} size={26} strokeWidth={1.9} />
          </span>
          <p className="mt-4 text-[17px] font-bold">{submissionId ? "Envia a nova versão" : "Envia o teu vídeo"}</p>
          <p className="mt-1 text-[13px] text-(--nv-text-3)">MP4, MOV ou WebM · até {fmtMb(maxBytes)}</p>
          <div className="mt-5 flex gap-2">
            <button type="button" onClick={() => input.current?.click()} className="nuvi-btn sq !h-12 !px-7">
              <HugeiconsIcon icon={Video01Icon} size={18} strokeWidth={2} />
              Escolher vídeo
            </button>
            {onCancel && (
              <button type="button" onClick={onCancel} className="lg-control sq h-12 rounded-full px-5 text-[14px] font-semibold">
                Cancelar
              </button>
            )}
          </div>
        </div>
      ) : (
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start">
          <video
            src={preview}
            poster={poster ?? undefined}
            controls
            playsInline
            muted
            preload="metadata"
            className="sq aspect-[9/16] max-h-[380px] w-full rounded-[16px] bg-black object-contain sm:w-[214px] sm:shrink-0"
          />
          <div className="flex min-w-0 flex-1 flex-col gap-3">
            {!submissionId && (
              <label className="flex flex-col gap-1.5">
                <span className="text-[13px] font-semibold text-(--nv-text-2)">Nome do vídeo</span>
                <input
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  maxLength={80}
                  disabled={sending}
                  className="lg-control sq h-12 rounded-[14px] px-4 text-[15px] font-medium outline-none"
                />
              </label>
            )}
            <p className="truncate text-[13px] text-(--nv-text-3)">
              {file.name} · {fmtMb(file.size)}
            </p>

            {sending ? (
              <div className="flex flex-col gap-2" role="status" aria-live="polite">
                <div className="h-2.5 overflow-hidden rounded-full bg-(--nv-fill)">
                  <span
                    className="block h-full rounded-full bg-[linear-gradient(180deg,#5DB6F5,#0076E8)] transition-[width] duration-200"
                    style={{ width: `${Math.round(progress * 100)}%` }}
                  />
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-[13.5px] font-semibold tabular-nums">
                    {progress < 1 ? `A enviar… ${Math.round(progress * 100)}%` : "A confirmar…"}
                  </span>
                  {progress < 1 && (
                    <button type="button" onClick={() => abort.current?.abort()} className="text-[13.5px] font-semibold text-(--nv-text-2) hover:text-(--nv-text)">
                      Cancelar
                    </button>
                  )}
                </div>
              </div>
            ) : (
              <div className="flex flex-wrap gap-2">
                <button type="button" onClick={send} className="nuvi-btn sq !h-12 !px-7">
                  <HugeiconsIcon icon={CloudUploadIcon} size={18} strokeWidth={2} />
                  {submissionId ? "Enviar nova versão" : "Enviar vídeo"}
                </button>
                <button type="button" onClick={reset} className="lg-control sq h-12 rounded-full px-5 text-[14px] font-semibold">
                  Trocar
                </button>
                {onCancel && (
                  <button type="button" onClick={onCancel} className="h-12 rounded-full px-3 text-[14px] font-semibold text-(--nv-text-2)">
                    Cancelar
                  </button>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {error && (
        <p role="alert" className="mt-3 text-[13.5px] font-medium text-[#D70015]">
          {error}
        </p>
      )}
    </Panel>
  );
}
