"use client";

// Perfil completo do criador, visto pela marca: o que fez na Nuvi, as redes que ligou,
// os vídeos aprovados e o histórico com esta marca. Abre a partir de Candidatos e de Descobrir.
import { useRef, useState, type ReactNode } from "react";
import { HugeiconsIcon } from "@hugeicons/react";
import { BubbleChatIcon, Cancel01Icon, LinkSquare02Icon, PlayIcon, StarIcon } from "@hugeicons/core-free-icons";
import AppIcon, { type AppId } from "@/app/components/AppIcon";
import { useCreatorApi } from "@/app/components/creator/data";
import { companyPath } from "@/app/components/sync/api";
import { levelOf, NICHES } from "@/lib/creator-model";
import type { CreatorProfileForBrand } from "@/lib/directory-model";
import { useDashboard } from "./dashboard-context";
import { fmtCompact } from "./home-data";
import { fmtShortDay } from "./inbox";
import { PersonAvatar, platformName } from "./inbox-ui";
import { useDialog } from "./useDialog";

const SOCIAL_APPS: AppId[] = ["tiktok", "instagram", "facebook", "youtube"];
const asApp = (p: string): AppId | null => SOCIAL_APPS.find((a) => a === p) ?? null;
const STATUS: Record<CreatorProfileForBrand["withUs"][number]["status"], { label: string; cls: string }> = {
  pendente: { label: "Por decidir", cls: "bg-(--nv-accent-soft) text-[#0062C4] dark:text-[#60B5FF]" },
  aceite: { label: "Aceite", cls: "bg-(--nv-success-soft) text-[#1B7F3A] dark:text-[#34C759]" },
  recusado: { label: "Recusado", cls: "bg-(--nv-fill) text-(--nv-text-2)" },
};
const MONTH = new Intl.DateTimeFormat("pt-PT", { month: "long", year: "numeric", timeZone: "Africa/Luanda" });
const NEW_DAYS = 30;

export const nicheLabel = (id: string) => NICHES.find((n) => n.id === id)?.label ?? id;

/** Nível e cor, a partir dos vídeos aprovados. */
export function LevelPill({ approved }: { approved: number }) {
  const { level } = levelOf(approved);
  return (
    <span
      className="inline-flex h-6 items-center gap-1 rounded-full px-2 text-[11.5px] font-bold"
      style={{ color: level.color, background: `color-mix(in srgb, ${level.color} 14%, transparent)` }}
    >
      <span aria-hidden className="h-1.5 w-1.5 rounded-full" style={{ background: level.color }} />
      {level.label}
    </span>
  );
}

/** Nota média com estrela, ou nada se ainda não tem. */
export function Rating({ rating, count, className = "" }: { rating: number | null; count: number; className?: string }) {
  if (rating === null) return null;
  return (
    <span className={`inline-flex items-center gap-1 tabular-nums ${className}`} aria-label={`Nota média ${rating} em ${count}`}>
      <HugeiconsIcon icon={StarIcon} size={13} strokeWidth={2} className="fill-[#FFB800] text-[#FFB800]" />
      <span className="font-bold text-(--nv-text)">{rating.toLocaleString("pt-PT", { minimumFractionDigits: 1 })}</span>
      <span className="text-(--nv-text-3)">({count})</span>
    </span>
  );
}

export const isNew = (joinedAt: string) => Date.now() - new Date(joinedAt).getTime() < NEW_DAYS * 86_400_000;

/**
 * Folha com o perfil. `actions` são os botões principais do sítio de onde abriu
 * (aceitar e recusar em Candidatos, convidar em Descobrir).
 */
export default function CreatorProfileSheet({
  handle,
  onClose,
  actions,
}: {
  handle: string;
  onClose: () => void;
  actions?: (profile: CreatorProfileForBrand) => ReactNode;
}) {
  const panel = useRef<HTMLDivElement>(null);
  const closeBtn = useRef<HTMLButtonElement>(null);
  useDialog(true, onClose, panel, closeBtn);
  const { openCompose } = useDashboard();
  const p = useCreatorApi<CreatorProfileForBrand>(companyPath(`/directory/${encodeURIComponent(handle)}`));
  const c = p.data;

  return (
    <div
      className="fixed inset-0 z-[60] flex items-end justify-center bg-(--nv-scrim) backdrop-blur-[3px] sm:items-stretch sm:justify-end sm:p-3"
      onPointerDown={(e) => e.target === e.currentTarget && onClose()}
    >
      <div
        ref={panel}
        role="dialog"
        aria-modal="true"
        aria-label={c ? `Perfil de ${c.name}` : "Perfil do criador"}
        className="nuvi-step sq flex max-h-[92dvh] w-full flex-col overflow-hidden rounded-t-[28px] bg-(--nv-panel) shadow-[0_0_0_0.5px_var(--nv-line),0_30px_80px_-20px_var(--nv-shadow)] sm:max-h-none sm:max-w-[520px] sm:rounded-[28px]"
      >
        <header className="flex items-start gap-3.5 px-5 pt-5 sm:px-6 sm:pt-6">
          {c ? (
            <>
              <PersonAvatar person={{ ...c, avatar: c.avatar ?? undefined }} size={64} />
              <div className="min-w-0 flex-1">
                <h2 className="truncate text-[21px] font-bold tracking-[-0.025em]">{c.name}</h2>
                <p className="truncate text-[13.5px] text-(--nv-text-3)">
                  @{c.handle}
                  {c.province && ` · ${c.province}`}
                </p>
                <div className="mt-1.5 flex flex-wrap items-center gap-2 text-[12.5px]">
                  <LevelPill approved={c.approved} />
                  {isNew(c.joinedAt) ? (
                    <span className="font-semibold text-[#6D28D9] dark:text-[#D8B4FE]">Novo na Nuvi</span>
                  ) : (
                    <span className="text-(--nv-text-3)">Na Nuvi desde {MONTH.format(new Date(c.joinedAt))}</span>
                  )}
                </div>
              </div>
            </>
          ) : (
            <div className="flex-1">
              <div className="h-16 w-16 animate-pulse rounded-full bg-(--nv-fill)" />
            </div>
          )}
          <button
            ref={closeBtn}
            type="button"
            onClick={onClose}
            aria-label="Fechar"
            className="lg-control flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-full text-(--nv-text)"
          >
            <HugeiconsIcon icon={Cancel01Icon} size={16} strokeWidth={2} />
          </button>
        </header>

        <div className="nuvi-scroll min-h-0 flex-1 overflow-y-auto px-5 pt-5 pb-5 sm:px-6">
          {p.error && !c && <p className="text-[14px] font-semibold text-(--nv-danger)">{p.error}</p>}
          {!c && !p.error && <Skeleton />}
          {c && <Body c={c} />}
        </div>

        {c && (
          <footer className="flex flex-wrap items-center gap-2 border-t border-(--nv-line) px-5 py-4 sm:px-6">
            <button
              type="button"
              onClick={() => {
                onClose();
                openCompose({ name: c.name, handle: c.handle });
              }}
              className="lg-control sq inline-flex h-11 cursor-pointer items-center gap-2 rounded-full px-4 text-[14px] font-semibold"
            >
              <HugeiconsIcon icon={BubbleChatIcon} size={17} strokeWidth={1.9} />
              Mensagem
            </button>
            <div className="ml-auto flex flex-wrap items-center gap-2">{actions?.(c)}</div>
          </footer>
        )}
      </div>
    </div>
  );
}

function Body({ c }: { c: CreatorProfileForBrand }) {
  const { level, next, left } = levelOf(c.approved);
  return (
    <div className="flex flex-col gap-6">
      <dl className="grid grid-cols-3 gap-2">
        <Stat label="Vídeos aprovados" value={String(c.approved)} />
        <Stat
          label="Nota das marcas"
          value={c.rating === null ? "—" : c.rating.toLocaleString("pt-PT", { minimumFractionDigits: 1 })}
          hint={c.ratings ? `${c.ratings} ${c.ratings === 1 ? "nota" : "notas"}` : "Ainda sem notas"}
        />
        <Stat label="Seguidores" value={c.followers ? fmtCompact(c.followers) : "—"} hint={c.followers ? "Redes ligadas" : "Sem redes ligadas"} />
      </dl>
      <p className="-mt-3 text-[12.5px] text-(--nv-text-3)">
        Nível {level.label}
        {next ? `: ${left === 1 ? "falta 1 vídeo aprovado" : `faltam ${left} vídeos aprovados`} para ${next.label}.` : ", o mais alto da Nuvi."}
      </p>

      {c.niches.length > 0 && (
        <Section title="Nichos">
          <div className="flex flex-wrap gap-1.5">
            {c.niches.map((n) => (
              <span key={n} className="rounded-full bg-(--nv-fill) px-3 py-1.5 text-[12.5px] font-semibold text-(--nv-text-2)">
                {nicheLabel(n)}
              </span>
            ))}
          </div>
        </Section>
      )}

      <Section title="Redes">
        {c.social.length > 0 && (
          <ul className="flex flex-col gap-2">
            {c.social.map((s) => {
              const app = asApp(s.platform);
              return (
                <li key={s.platform} className="flex items-center gap-3 rounded-[16px] bg-(--nv-fill) px-3 py-2.5">
                  {app && <AppIcon id={app} size={28} />}
                  <span className="min-w-0 flex-1">
                    <span className="block text-[14px] font-semibold">{platformName(s.platform)}</span>
                    {s.username && <span className="block truncate text-[12.5px] text-(--nv-text-3)">@{s.username}</span>}
                  </span>
                  <span className="text-right">
                    <span className="block text-[15px] font-bold tabular-nums">{fmtCompact(s.followers)}</span>
                    <span className="block text-[11.5px] text-(--nv-text-3)">seguidores</span>
                  </span>
                </li>
              );
            })}
          </ul>
        )}
        {c.platforms.length > 0 && (
          <p className={`flex flex-wrap items-center gap-2 text-[13px] text-(--nv-text-2) ${c.social.length ? "mt-3" : ""}`}>
            Publica em
            {c.platforms.map((pl) => {
              const app = asApp(pl);
              return (
                <span key={pl} className="inline-flex items-center gap-1 font-semibold text-(--nv-text)">
                  {app && <AppIcon id={app} size={18} />}
                  {platformName(pl)}
                </span>
              );
            })}
          </p>
        )}
        {c.social.length === 0 && (
          <p className="mt-1.5 text-[12.5px] text-(--nv-text-3)">Ainda não ligou contas na Nuvi, por isso não mostramos seguidores.</p>
        )}
      </Section>

      <Section title="Portfólio" count={c.videos.length}>
        {c.videos.length === 0 ? (
          <p className="rounded-[16px] bg-(--nv-fill) px-4 py-3.5 text-[13.5px] text-(--nv-text-2)">
            Ainda não tem vídeos aprovados na Nuvi. Quem começa costuma dar tudo na primeira campanha.
          </p>
        ) : (
          <ul className="grid grid-cols-3 gap-2">
            {c.videos.map((v) => (
              <PortfolioItem key={v.id} v={v} />
            ))}
          </ul>
        )}
      </Section>

      {c.withUs.length > 0 && (
        <Section title="Com a tua marca">
          <ul className="flex flex-col divide-y divide-(--nv-line) rounded-[16px] bg-(--nv-fill) px-3.5">
            {c.withUs.map((a, i) => (
              <li key={i} className="flex items-center gap-3 py-2.5">
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[13.5px] font-semibold">{a.campaign}</span>
                  <span className="block text-[12px] text-(--nv-text-3)">Candidatou-se a {fmtShortDay(a.at)}</span>
                </span>
                <span className={`shrink-0 rounded-full px-2.5 py-1 text-[11.5px] font-bold ${STATUS[a.status].cls}`}>{STATUS[a.status].label}</span>
              </li>
            ))}
          </ul>
        </Section>
      )}

      <a
        href={`/c/${c.handle}`}
        target="_blank"
        rel="noopener"
        className="inline-flex w-fit items-center gap-1.5 text-[13px] font-semibold text-[#0076E8] hover:underline dark:text-[#60B5FF]"
      >
        Página pública de @{c.handle}
        <HugeiconsIcon icon={LinkSquare02Icon} size={14} strokeWidth={2} />
      </a>
    </div>
  );
}

function PortfolioItem({ v }: { v: CreatorProfileForBrand["videos"][number] }) {
  const [playing, setPlaying] = useState(false);
  const label = `${v.title}, para ${v.brand}`;
  const tile = "relative block aspect-[9/16] w-full overflow-hidden rounded-[14px] bg-(--nv-tile)";
  const poster = v.poster ? (
    // eslint-disable-next-line @next/next/no-img-element -- imagem guardada pela Nuvi
    <img src={v.poster} alt="" loading="lazy" className="h-full w-full object-cover" />
  ) : null;
  return (
    <li className="min-w-0">
      {v.src && playing ? (
        <video src={v.src} poster={v.poster ?? undefined} controls autoPlay playsInline className={`${tile} object-cover`} aria-label={label} />
      ) : v.src ? (
        <button type="button" onClick={() => setPlaying(true)} aria-label={`Ver ${label}`} className={`${tile} cursor-pointer`}>
          {poster}
          <span className="absolute inset-0 flex items-center justify-center">
            <span className="flex h-10 w-10 items-center justify-center rounded-full bg-black/45 text-white backdrop-blur-sm">
              <HugeiconsIcon icon={PlayIcon} size={18} strokeWidth={2} className="fill-white" />
            </span>
          </span>
        </button>
      ) : v.postUrl ? (
        <a href={v.postUrl} target="_blank" rel="noopener noreferrer" aria-label={`Ver o post: ${label}`} className={tile}>
          {poster}
          <span className="absolute right-1.5 bottom-1.5 flex h-7 w-7 items-center justify-center rounded-full bg-black/45 text-white backdrop-blur-sm">
            <HugeiconsIcon icon={LinkSquare02Icon} size={14} strokeWidth={2} />
          </span>
        </a>
      ) : (
        <span className={tile}>{poster}</span>
      )}
      <p className="mt-1 truncate text-[12px] font-semibold">{v.brand}</p>
      <p className="truncate text-[11.5px] text-(--nv-text-3)">{v.ours ? "Para a tua marca" : v.title}</p>
    </li>
  );
}

function Stat({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return (
    <div className="sq rounded-[16px] bg-(--nv-fill) px-3 py-3">
      <dt className="text-[11.5px] font-medium text-(--nv-text-3)">{label}</dt>
      <dd className="mt-0.5 text-[20px] font-bold tracking-[-0.02em] tabular-nums">{value}</dd>
      {hint && <dd className="truncate text-[11px] text-(--nv-text-3)">{hint}</dd>}
    </div>
  );
}

function Section({ title, count, children }: { title: string; count?: number; children: ReactNode }) {
  return (
    <section>
      <h3 className="mb-2 text-[14px] font-bold">
        {title}
        {!!count && <span className="ml-1.5 font-semibold text-(--nv-text-3)">{count}</span>}
      </h3>
      {children}
    </section>
  );
}

function Skeleton() {
  return (
    <div aria-hidden className="flex flex-col gap-4">
      <div className="grid grid-cols-3 gap-2">
        {[0, 1, 2].map((i) => (
          <div key={i} className="h-[84px] animate-pulse rounded-[16px] bg-(--nv-fill)" />
        ))}
      </div>
      <div className="h-24 animate-pulse rounded-[16px] bg-(--nv-fill)" />
      <div className="grid grid-cols-3 gap-2">
        {[0, 1, 2].map((i) => (
          <div key={i} className="aspect-[9/16] animate-pulse rounded-[14px] bg-(--nv-fill)" />
        ))}
      </div>
    </div>
  );
}
