"use client";

// Vídeo aberto em Entregas: leitor, decisão e comentários com o momento do vídeo.
import { useDraft } from "@/app/components/session";
import { useRef, useState, type FormEvent, type ReactNode } from "react";
import { HugeiconsIcon } from "@hugeicons/react";
import {
  ArrowExpand01Icon,
  ArrowTurnBackwardIcon,
  BubbleChatIcon,
  CancelCircleIcon,
  CheckmarkCircle02Icon,
  PauseIcon,
  PlayIcon,
  SentIcon,
  Tick02Icon,
} from "@hugeicons/core-free-icons";
import { fmtShortDay, type Submission, type SubmissionStatus, type VideoComment, type VideoVersion } from "./inbox";
import { addComment, decideSubmissions, rateSubmission, resolveComment } from "@/app/components/sync/live";
import AppIcon, { type AppId } from "@/app/components/AppIcon";
import { requirePlan } from "./plan-gate";
import { PersonAvatar } from "./inbox-ui";
import { SelectPill, decisionBase, decisionBtn } from "./toolbar";

export const SUBMISSION_STATUSES: { id: SubmissionStatus; label: string }[] = [
  { id: "rever", label: "Por rever" },
  { id: "criador", label: "À espera do criador" },
  { id: "aprovada", label: "Aprovado" },
  { id: "recusada", label: "Recusado" },
];

// Sempre fundo claro com texto escuro: fica por cima das imagens nos dois temas.
const PILL: Record<SubmissionStatus, string> = {
  rever: "bg-[#FFF1E6] text-[#B93A08]",
  criador: "bg-[#E6F3FC] text-[#0062C4]",
  aprovada: "bg-[#EAF9EE] text-[#1B7F3A]",
  recusada: "bg-[#FFE5E7] text-[#B90012]",
};

export function StatusPill({ status, className = "" }: { status: SubmissionStatus; className?: string }) {
  return (
    <span className={`rounded-full px-2 py-0.5 text-[11.5px] font-semibold whitespace-nowrap ${PILL[status]} ${className}`}>
      {SUBMISSION_STATUSES.find((s) => s.id === status)!.label}
    </span>
  );
}

const SPEEDS = [1, 1.5, 2, 0.5];
const clock = (s: number) => `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(Math.floor(s % 60)).padStart(2, "0")}`;

/** Vídeo e comentários: um por baixo do outro ou, com espaço, lado a lado. */
function Panes({ video, comments }: { video: ReactNode; comments: ReactNode }) {
  return (
    <div className="lg-surface sq grid rounded-[28px] 2xl:min-h-[680px] 2xl:grid-cols-2">
      <section aria-label="Vídeo" className="min-w-0 p-5">
        {video}
      </section>
      <section aria-label="Comentários" className="flex min-w-0 flex-col border-t border-(--nv-line) p-5 2xl:border-t-0 2xl:border-l">
        <h2 className="text-[16px] font-bold tracking-[-0.02em]">Comentários</h2>
        {comments}
      </section>
    </div>
  );
}

const frame = "sq relative mx-auto flex aspect-[9/16] max-h-[52dvh] items-center xl:max-h-[38dvh] justify-center overflow-hidden rounded-[20px]";

function NoComments({ children }: { children: ReactNode }) {
  return (
    <div className="flex flex-1 flex-col items-center justify-center py-8 text-center text-(--nv-text-3)">
      <HugeiconsIcon icon={BubbleChatIcon} size={24} strokeWidth={1.6} />
      <p className="mt-2 max-w-[200px] text-[13px] leading-snug">{children}</p>
    </div>
  );
}

/** Enquanto não há nenhum vídeo para abrir. */
export function ReviewPlaceholder() {
  return (
    <Panes
      video={
        <>
          <h2 className="mb-4 text-[16px] font-bold tracking-[-0.02em]">Vídeo</h2>
          <div className={`${frame} flex-col gap-2 bg-(--nv-tile) text-(--nv-text-3)`}>
            <HugeiconsIcon icon={PlayIcon} size={28} strokeWidth={1.6} />
            <p className="max-w-[150px] text-center text-[13px] leading-snug">O vídeo que escolheres abre aqui</p>
          </div>
        </>
      }
      comments={<NoComments>Os comentários do vídeo aparecem aqui</NoComments>}
    />
  );
}

/** Usar com `key={submission.id}`, para cada vídeo começar do zero. */
export default function SubmissionReview({ submission: s }: { submission: Submission }) {
  const latest = s.versions[s.versions.length - 1];
  const [versionId, setVersionId] = useState(latest.id);
  const [time, setTime] = useState(0);
  const [text, setText, clearText] = useDraft(`comentario:${s.id}`);
  const [needsNote, setNeedsNote] = useState(false);
  const video = useRef<HTMLVideoElement>(null);
  const input = useRef<HTMLTextAreaElement>(null);

  const version = s.versions.find((v) => v.id === versionId) ?? latest;
  const isLatest = version.id === latest.id;
  const comments = s.comments.filter((c) => c.versionId === version.id).sort((a, b) => a.time - b.time);

  const decide = (status: SubmissionStatus) => {
    const run = () => {
      setNeedsNote(false);
      decideSubmissions([s.id], status);
    };
    // Voltar atrás nunca pede plano.
    if (status === "rever") run();
    else requirePlan(run);
  };
  const askChanges = () => {
    // Sem um comentário por resolver, o criador não saberia o que mudar.
    if (comments.some((c) => c.mine && !c.resolved)) return decide("criador");
    setNeedsNote(true);
    input.current?.focus();
  };
  const seek = (t: number) => {
    if (video.current) video.current.currentTime = t;
    setTime(t);
  };
  const send = (e: FormEvent) => {
    e.preventDefault();
    const body = text.trim();
    if (!body) return;
    const comment: VideoComment = {
      id: crypto.randomUUID(),
      versionId: version.id,
      author: "Tu",
      mine: true,
      time: Math.floor(time),
      text: body,
      createdAt: new Date().toISOString(),
    };
    addComment(s.id, comment);
    clearText();
    setNeedsNote(false);
  };
  const toggleResolved = (id: string) => resolveComment(s.id, id, !s.comments.find((c) => c.id === id)?.resolved);

  return (
    <Panes
      video={
        <>
          <div className="mb-4">
            <div className="flex items-center justify-between gap-2">
              <h2 className="truncate text-[16px] font-bold tracking-[-0.02em]">{s.title}</h2>
              <StatusPill status={s.status} />
            </div>
            <p className="mt-0.5 truncate text-[12.5px] text-(--nv-text-3)">
              {s.creator.name} · {s.campaign.name}
            </p>
          </div>

          <Player key={version.id} version={version} videoRef={video} time={time} onTime={setTime} onSeek={seek} comments={comments} />

          {s.versions.length > 1 && (
            <div className="mt-4">
              <SelectPill
                label="Versão"
                value={version.id}
                onChange={(id) => {
                  setVersionId(id);
                  setTime(0);
                }}
                options={s.versions.map((v, i) => ({ id: v.id, label: `Versão ${i + 1}` }))}
              />
            </div>
          )}

          {s.status === "aprovada" && (
            <div className="mt-4 flex flex-col gap-3 rounded-[18px] bg-(--nv-solid) p-3.5 shadow-[inset_0_0_0_1px_var(--nv-line-strong)]">
              <div className="flex items-center justify-between gap-3">
                <p className="text-[13.5px] font-semibold">A tua nota ao criador</p>
                <Stars value={s.rating ?? 0} onChange={(n) => rateSubmission(s.id, n)} />
              </div>
              {s.postUrl ? (
                <a
                  href={s.postUrl}
                  target="_blank"
                  rel="noreferrer noopener"
                  className="flex items-center gap-2 text-[13px] font-semibold text-[#0062C4] hover:underline dark:text-[#60B5FF]"
                >
                  {s.postPlatform && APP_IDS.has(s.postPlatform) && <AppIcon id={s.postPlatform as AppId} size={20} />}
                  <span className="min-w-0 truncate">Ver o vídeo publicado</span>
                </a>
              ) : (
                <p className="text-[12.5px] text-(--nv-text-3)">O criador ainda não colou o link do vídeo publicado.</p>
              )}
            </div>
          )}

          <div className="mt-4">
            {!isLatest ? (
              <p className="text-[13px] text-(--nv-text-2)">Para decidir, abre a versão mais recente.</p>
            ) : s.status === "rever" ? (
              <div className="flex flex-wrap gap-2">
                <button type="button" onClick={() => decide("recusada")} className={`${decisionBase} ${decisionBtn.reject} flex-1`}>
                  <HugeiconsIcon icon={CancelCircleIcon} size={16} strokeWidth={2} />
                  Recusar
                </button>
                <button type="button" onClick={askChanges} className={`${decisionBase} ${decisionBtn.revise} flex-1 whitespace-nowrap`}>
                  <HugeiconsIcon icon={ArrowTurnBackwardIcon} size={16} strokeWidth={2} />
                  Pedir alterações
                </button>
                <button type="button" onClick={() => decide("aprovada")} className={`${decisionBase} ${decisionBtn.approve} w-full`}>
                  <HugeiconsIcon icon={Tick02Icon} size={16} strokeWidth={2.4} />
                  Aprovar
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => decide("rever")}
                className="lg-control sq flex h-10 w-full cursor-pointer items-center justify-center gap-2 rounded-full text-[13.5px] font-semibold"
              >
                <HugeiconsIcon icon={ArrowTurnBackwardIcon} size={16} strokeWidth={2} />
                Voltar a decidir
              </button>
            )}
          </div>
        </>
      }
      comments={
        <>
          {comments.length > 0 ? (
            <ul className="mt-4 flex flex-1 flex-col gap-4 overflow-y-auto 2xl:max-h-[480px]">
              {comments.map((c) => (
                <li key={c.id} className={`flex gap-2.5 ${c.resolved ? "opacity-60" : ""}`}>
                  <PersonAvatar person={{ name: c.author, handle: "" }} size={28} />
                  <div className="min-w-0 flex-1">
                    <p className="flex flex-wrap items-center gap-x-2 text-[13px]">
                      <span className="font-semibold">{c.author}</span>
                      <TimeButton time={c.time} onSeek={seek} />
                      <span className="text-[12px] text-(--nv-text-3)">{fmtShortDay(c.createdAt)}</span>
                    </p>
                    <p className="mt-1 text-[13px] leading-snug break-words whitespace-pre-wrap text-(--nv-text-2)">{c.text}</p>
                    <button
                      type="button"
                      aria-pressed={!!c.resolved}
                      onClick={() => toggleResolved(c.id)}
                      className={`mt-1.5 inline-flex cursor-pointer items-center gap-1 text-[12px] font-semibold ${
                        c.resolved ? "text-[#1B7F3A] dark:text-[#34C759]" : "text-(--nv-text-2) hover:text-(--nv-text)"
                      }`}
                    >
                      <HugeiconsIcon icon={CheckmarkCircle02Icon} size={14} strokeWidth={2} />
                      {c.resolved ? "Resolvido" : "Resolver"}
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          ) : (
            <NoComments>Sem comentários neste vídeo</NoComments>
          )}

          <form onSubmit={send} className="mt-4">
            <div
              className={`rounded-[18px] border bg-(--nv-solid) p-2.5 focus-within:shadow-[0_0_0_4px_rgba(78,167,235,0.15)] ${
                needsNote ? "border-[#D70015]" : "border-(--nv-line-strong) focus-within:border-[#4EA7EB]"
              }`}
            >
              <textarea
                ref={input}
                value={text}
                onChange={(e) => setText(e.target.value)}
                rows={2}
                maxLength={1000}
                aria-label="Comentário"
                aria-invalid={needsNote || undefined}
                aria-describedby={needsNote ? "nota-alteracoes" : undefined}
                placeholder="Escreve um comentário"
                className="block w-full resize-none bg-transparent px-1 text-[14px] text-(--nv-text) outline-none placeholder:text-(--nv-text-3)"
              />
              <div className="mt-1.5 flex items-center justify-between">
                <span className="rounded-full bg-(--nv-accent-soft) px-2 py-0.5 text-[12px] font-semibold text-[#0062C4] tabular-nums dark:text-[#60B5FF]">
                  <span className="sr-only">Comentar aos </span>
                  {clock(time)}
                </span>
                <button
                  type="submit"
                  disabled={!text.trim()}
                  aria-label="Enviar comentário"
                  title="Enviar comentário"
                  className="nuvi-btn-sm !h-9 !w-9 !p-0"
                >
                  <HugeiconsIcon icon={SentIcon} size={16} strokeWidth={2} />
                </button>
              </div>
            </div>
            {needsNote && (
              <p id="nota-alteracoes" role="alert" className="mt-1.5 text-[12.5px] font-medium text-[#D70015] dark:text-[#FF6961]">
                Escreve e envia o que queres mudar. Depois, pede as alterações.
              </p>
            )}
          </form>
        </>
      }
    />
  );
}

const APP_IDS = new Set<string>(["tiktok", "instagram", "facebook", "youtube", "whatsapp"]);

/** Cinco estrelas. Clicar na mesma nota não a tira: a nota é só de 1 a 5. */
function Stars({ value, onChange }: { value: number; onChange: (n: number) => void }) {
  const [hover, setHover] = useState(0);
  const shown = hover || value;
  return (
    <div role="radiogroup" aria-label="Nota" className="flex items-center gap-0.5" onMouseLeave={() => setHover(0)}>
      {[1, 2, 3, 4, 5].map((n) => (
        <button
          key={n}
          type="button"
          role="radio"
          aria-checked={value === n}
          aria-label={`${n} ${n === 1 ? "estrela" : "estrelas"}`}
          onMouseEnter={() => setHover(n)}
          onFocus={() => setHover(n)}
          onBlur={() => setHover(0)}
          onClick={() => onChange(n)}
          className="cursor-pointer p-0.5"
        >
          <svg
            viewBox="0 0 24 24"
            width={22}
            height={22}
            aria-hidden
            fill={n <= shown ? "#FF9500" : "none"}
            stroke={n <= shown ? "#FF9500" : "var(--nv-line-strong)"}
            strokeWidth={1.8}
            strokeLinejoin="round"
          >
            <path d="M12 3.2l2.7 5.6 6.1.8-4.5 4.3 1.1 6.1L12 17.1 6.6 20l1.1-6.1L3.2 9.6l6.1-.8L12 3.2z" />
          </svg>
        </button>
      ))}
    </div>
  );
}

function TimeButton({ time, onSeek }: { time: number; onSeek: (t: number) => void }) {
  return (
    <button
      type="button"
      onClick={() => onSeek(time)}
      aria-label={`Ir para ${clock(time)}`}
      className="cursor-pointer rounded-full bg-(--nv-accent-soft) px-2 py-0.5 text-[12px] font-semibold text-[#0062C4] tabular-nums dark:text-[#60B5FF]"
    >
      {clock(time)}
    </button>
  );
}

function Player({
  version,
  videoRef,
  time,
  onTime,
  onSeek,
  comments,
}: {
  version: VideoVersion;
  videoRef: React.RefObject<HTMLVideoElement | null>;
  time: number;
  onTime: (t: number) => void;
  onSeek: (t: number) => void;
  comments: VideoComment[];
}) {
  const [playing, setPlaying] = useState(false);
  const [duration, setDuration] = useState(0);
  const [speed, setSpeed] = useState(1);
  const [failed, setFailed] = useState(false);

  const toggle = () => {
    const v = videoRef.current;
    if (!v) return;
    // play() falha se o vídeo não abrir; nesse caso o onError já mostra o aviso.
    if (v.paused) v.play().catch(() => {});
    else v.pause();
  };
  const nextSpeed = () => {
    const next = SPEEDS[(SPEEDS.indexOf(speed) + 1) % SPEEDS.length];
    if (videoRef.current) videoRef.current.playbackRate = next;
    setSpeed(next);
  };
  const fullscreen = () => {
    const v = videoRef.current as (HTMLVideoElement & { webkitEnterFullscreen?: () => void }) | null;
    if (v?.requestFullscreen) v.requestFullscreen().catch(() => {});
    else v?.webkitEnterFullscreen?.(); // iPhone
  };
  const ctl =
    "flex h-9 min-w-9 cursor-pointer items-center justify-center rounded-full hover:bg-(--nv-fill) disabled:cursor-default disabled:opacity-40";

  return (
    <div>
      <div className={`${frame} bg-black`}>
        <video
          ref={videoRef}
          src={version.src}
          poster={version.poster}
          playsInline
          preload="metadata"
          onClick={toggle}
          onPlay={() => setPlaying(true)}
          onPause={() => setPlaying(false)}
          onLoadedMetadata={(e) => setDuration(Number.isFinite(e.currentTarget.duration) ? e.currentTarget.duration : 0)}
          onTimeUpdate={(e) => onTime(e.currentTarget.currentTime)}
          onError={() => setFailed(true)}
          className="h-full w-full cursor-pointer object-contain"
        />
        {failed && (
          <p
            role="alert"
            className="absolute inset-0 flex items-center justify-center bg-black/70 p-4 text-center text-[13px] font-medium text-white"
          >
            Não foi possível abrir este vídeo.
          </p>
        )}
      </div>

      <div className="mt-3 flex items-center gap-1 text-[13px] font-semibold tabular-nums">
        <button type="button" onClick={toggle} disabled={failed} aria-label={playing ? "Pausar" : "Reproduzir"} className={ctl}>
          <HugeiconsIcon icon={playing ? PauseIcon : PlayIcon} size={18} strokeWidth={2} />
        </button>
        <button type="button" onClick={nextSpeed} disabled={failed} aria-label={`Velocidade: ${speed}x`} className={ctl}>
          {String(speed).replace(".", ",")}x
        </button>
        <span className="flex-1 text-center">
          {clock(time)} / {clock(duration)}
        </span>
        <button type="button" onClick={fullscreen} disabled={failed} aria-label="Ecrã inteiro" title="Ecrã inteiro" className={ctl}>
          <HugeiconsIcon icon={ArrowExpand01Icon} size={17} strokeWidth={2} />
        </button>
      </div>

      <input
        type="range"
        min={0}
        max={duration || 1}
        step={0.1}
        value={Math.min(time, duration || 1)}
        disabled={!duration || failed}
        onChange={(e) => onSeek(Number(e.target.value))}
        aria-label="Posição no vídeo"
        aria-valuetext={`${clock(time)} de ${clock(duration)}`}
        className="mt-1 block w-full cursor-pointer accent-[#4EA7EB]"
      />
      {/* Onde há comentários. São só marcas: para saltar, usa-se a hora em cada comentário. */}
      {duration > 0 && comments.length > 0 && (
        <div aria-hidden className="relative mx-2 mt-1 h-2">
          {comments.map((c) => (
            <span
              key={c.id}
              className={`absolute h-2 w-2 -translate-x-1/2 rounded-full ${c.resolved ? "bg-(--nv-line-strong)" : "bg-[#4EA7EB]"}`}
              style={{ left: `${Math.min(100, (c.time / duration) * 100)}%` }}
            />
          ))}
        </div>
      )}
    </div>
  );
}
