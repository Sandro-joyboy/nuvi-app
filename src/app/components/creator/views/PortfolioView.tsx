"use client";

// Portfólio: o cartão de visita do criador. Foto com o nível, link público, desempenho por
// período (só números reais da Nuvi: ganhos, vídeos aprovados, campanhas, nota), a evolução num
// gráfico, os vídeos aprovados e as redes onde publica.
import { useMemo, useState } from "react";
import Link from "next/link";
import { HugeiconsIcon } from "@hugeicons/react";
import {
  Briefcase01Icon,
  CheckmarkCircle02Icon,
  Copy01Icon,
  Medal01Icon,
  Money03Icon,
  PencilEdit02Icon,
  StarIcon,
} from "@hugeicons/core-free-icons";
import AppIcon from "@/app/components/AppIcon";
import { fmtNum, PLATFORMS } from "@/app/components/campaigns/campaign-model";
import { failedOf, LoadError, toast } from "@/app/components/feedback";
import { levelOf, NICHES, type PortfolioData } from "@/lib/creator-model";
import { CreatorAvatar } from "../CreatorShell";
import { useEarnings, usePortfolio, useProfile, useSocial, type SocialAccount } from "../data";
import { FilterPills, NuviEmpty, Panel, Section, Stat, ui } from "../parts";

type Period = "tudo" | "6m" | "3m" | "1m" | "1s";
const DAY = 86_400_000;
const PERIODS: { id: Period; label: string; days: number }[] = [
  { id: "tudo", label: "Tudo", days: 0 },
  { id: "6m", label: "6M", days: 182 },
  { id: "3m", label: "3M", days: 91 },
  { id: "1m", label: "1M", days: 30 },
  { id: "1s", label: "1S", days: 7 },
];

const MONTH = new Intl.DateTimeFormat("pt-PT", { month: "short" });
const WEEKDAY = new Intl.DateTimeFormat("pt-PT", { weekday: "short" });
const DAY_MONTH = new Intl.DateTimeFormat("pt-PT", { day: "numeric", month: "short" });
const clean = (s: string) => s.replace(".", "");

interface Bucket {
  from: number;
  to: number;
  label: string;
  long: string;
}

/** Fatias de tempo para o gráfico: dias na última semana, semanas até 3 meses, meses daí para cima. */
function bucketsOf(period: Period, first: number, at: number): Bucket[] {
  const now = new Date(at);
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  if (period === "1s")
    return Array.from({ length: 7 }, (_, i) => {
      const from = today - (6 - i) * DAY;
      return { from, to: from + DAY, label: clean(WEEKDAY.format(from)), long: DAY_MONTH.format(from) };
    });
  if (period === "1m" || period === "3m") {
    const weeks = period === "1m" ? 5 : 13;
    return Array.from({ length: weeks }, (_, i) => {
      const to = today + DAY - (weeks - 1 - i) * 7 * DAY;
      const from = to - 7 * DAY;
      return { from, to, label: clean(DAY_MONTH.format(from)), long: `Semana de ${DAY_MONTH.format(from)}` };
    });
  }
  // Meses: 6 no período de 6M; em "Tudo", desde o primeiro mês com atividade (6 a 24).
  const since = new Date(first);
  const span = period === "6m" ? 6 : Math.min(24, Math.max(6, (now.getFullYear() - since.getFullYear()) * 12 + now.getMonth() - since.getMonth() + 1));
  return Array.from({ length: span }, (_, i) => {
    const start = new Date(now.getFullYear(), now.getMonth() - (span - 1 - i), 1);
    const end = new Date(start.getFullYear(), start.getMonth() + 1, 1);
    return {
      from: start.getTime(),
      to: end.getTime(),
      label: clean(MONTH.format(start)),
      long: start.toLocaleDateString("pt-PT", { month: "long", year: "numeric" }),
    };
  });
}

/** Ligação pública para a rede, quando o nome de utilizador chega para a construir. */
function profileUrl(a: SocialAccount) {
  const u = a.username.replace(/^@/, "");
  if (!/^[\w.]+$/.test(u)) return null;
  if (a.platform === "instagram") return `https://www.instagram.com/${u}`;
  if (a.platform === "tiktok") return `https://www.tiktok.com/@${u}`;
  if (a.platform === "youtube") return `https://www.youtube.com/@${u}`;
  return `https://www.facebook.com/${u}`;
}

export default function PortfolioView() {
  const profileQ = useProfile();
  const earningsQ = useEarnings();
  const portfolio = usePortfolio();
  const social = useSocial();
  const profile = profileQ.data?.profile;
  const e = earningsQ.data;
  const level = levelOf(e?.approvedVideos ?? 0).level;
  const { data, loading } = portfolio;
  const failed = failedOf([profileQ, earningsQ, portfolio]);
  const [period, setPeriod] = useState<Period>("tudo");
  // A hora a que a página abriu: chega para cortar os períodos.
  const [now] = useState(() => Date.now());

  const copyLink = async () => {
    if (!profile) return;
    const url = `${location.origin}/c/${profile.handle}`;
    try {
      if (navigator.share && /Mobi|Android/i.test(navigator.userAgent)) {
        await navigator.share({ title: `${profile.name} na Nuvi`, url });
        return;
      }
      await navigator.clipboard.writeText(url);
      toast("Link copiado. Partilha com as marcas.");
    } catch {
      // O criador cancelou a partilha: nada a fazer.
    }
  };

  const days = PERIODS.find((p) => p.id === period)!.days;
  const since = days ? now - days * DAY : 0;
  const videos = (data?.videos ?? []).filter((v) => Date.parse(v.approvedAt) >= since);
  const earned = (data?.payments ?? []).filter((p) => Date.parse(p.at) >= since).reduce((n, p) => n + p.amountKz, 0);
  const campaigns = new Set(videos.map((v) => v.campaign)).size;

  if (failed)
    return (
      <Panel>
        <LoadError message={failed.message} onRetry={failed.retry} />
      </Panel>
    );
  if (!profile) return <Panel className="h-80 animate-pulse motion-reduce:animate-none">{null}</Panel>;

  // Dois nichos chegam para o subtítulo; os outros estão na página pública.
  const niches = profile.niches
    .slice(0, 2)
    .map((n) => NICHES.find((x) => x.id === n)?.label)
    .filter(Boolean)
    .join(" & ");
  const accounts = social.data?.items ?? [];
  const declared = profile.platforms.filter((id) => !accounts.some((a) => a.platform === id));

  return (
    <div className="flex flex-col gap-9">
      <h1 className="sr-only">Portfólio</h1>
      {/* Cartão de visita */}
      <section className="flex flex-col items-center pt-2 text-center">
        <span className="relative">
          <span className="block rounded-full p-1 shadow-[0_0_0_4px_var(--nv-solid),0_18px_40px_-18px_rgba(0,70,150,0.6)]">
            <CreatorAvatar name={profile.name} avatar={profile.avatar} size={116} />
          </span>
          <span
            title={`Nível ${level.label}`}
            className="absolute -right-1 bottom-1 flex h-10 w-10 items-center justify-center rounded-full text-white ring-4 ring-(--nv-solid)"
            style={{ background: `radial-gradient(circle at 35% 30%, #ffffff66, ${level.color} 60%)` }}
          >
            <HugeiconsIcon icon={Medal01Icon} size={19} strokeWidth={2} />
            <span className="sr-only">Nível {level.label}</span>
          </span>
        </span>
        <p className="mt-5 text-[30px] leading-tight font-bold tracking-[-0.03em]">{profile.name}</p>
        <p className="mt-1.5 max-w-[460px] text-[14.5px] text-(--nv-text-2)">
          Criador UGC{niches && ` | ${niches}`}
          {profile.province && ` · ${profile.province}`}
        </p>
        <div className="mt-5 flex items-center gap-2">
          <button type="button" onClick={copyLink} className="nuvi-btn sq !h-11 !px-5">
            <HugeiconsIcon icon={Copy01Icon} size={17} strokeWidth={2} />
            Copiar link
          </button>
          <Link href="/criador/conta" aria-label="Editar perfil" title="Editar perfil" className={`${ui.secondaryBtn} !w-11 !px-0`}>
            <HugeiconsIcon icon={PencilEdit02Icon} size={17} strokeWidth={1.9} />
          </Link>
        </div>
        <a href={`/c/${profile.handle}`} target="_blank" rel="noreferrer" className="mt-2.5 text-[12.5px] text-(--nv-text-2) hover:underline">
          Ver a minha página pública
        </a>
      </section>

      {/* Desempenho */}
      <Section title="Desempenho">
        <FilterPills label="Período" value={period} onChange={setPeriod} items={PERIODS.map((p) => ({ id: p.id, label: p.label }))} />
        <div className={`grid grid-cols-2 gap-2.5 sm:grid-cols-4 ${loading && !data ? "opacity-50" : ""}`}>
          <Stat tone="#34C759" icon={<HugeiconsIcon icon={Money03Icon} size={19} strokeWidth={1.9} />} value={`${fmtNum(earned)} Kz`} label="Ganho" />
          <Stat
            tone="#4EA7EB"
            icon={<HugeiconsIcon icon={CheckmarkCircle02Icon} size={19} strokeWidth={1.9} />}
            value={videos.length}
            label={videos.length === 1 ? "Vídeo aprovado" : "Vídeos aprovados"}
          />
          <Stat
            tone="#FF9500"
            icon={<HugeiconsIcon icon={Briefcase01Icon} size={19} strokeWidth={1.9} />}
            value={campaigns}
            label={campaigns === 1 ? "Campanha" : "Campanhas"}
          />
          <Stat
            tone="#FFB300"
            icon={<HugeiconsIcon icon={StarIcon} size={19} strokeWidth={1.9} />}
            value={e && e.ratings > 0 ? e.rating.toFixed(1).replace(".", ",") : "—"}
            label={e && e.ratings > 0 ? `Nota · ${e.ratings} ${e.ratings === 1 ? "avaliação" : "avaliações"}` : "Nota · sem avaliações"}
          />
        </div>
        <Overview data={data} period={period} now={now} />
      </Section>

      {/* Conteúdo principal */}
      <Section
        title="Conteúdo principal"
        action={
          <Link
            href="/criador/conta?ver=videos"
            aria-label="Escolher os vídeos em destaque"
            title="Escolher os vídeos em destaque"
            className="flex h-9 w-9 items-center justify-center rounded-full bg-(--nv-solid) text-(--nv-text) shadow-[0_0_0_1px_var(--nv-line),0_4px_12px_-6px_var(--nv-shadow)]"
          >
            <HugeiconsIcon icon={PencilEdit02Icon} size={16} strokeWidth={2} />
          </Link>
        }
      >
        {data?.videos.length ? (
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
            {data.videos.slice(0, 12).map((v) => (
              <figure key={v.id} className="relative overflow-hidden rounded-[20px] bg-[linear-gradient(160deg,#1d2b3a,#0b1320)]">
                <video src={v.src} poster={v.poster ?? undefined} controls playsInline preload="none" className="sq aspect-[9/16] w-full object-cover" />
                <figcaption className="pointer-events-none absolute inset-x-0 top-0 bg-[linear-gradient(180deg,rgba(0,0,0,0.55),transparent)] px-3 pt-2.5 pb-6 text-left text-white">
                  <span className="block truncate text-[12.5px] font-bold">{v.brand}</span>
                  <span className="block truncate text-[11.5px] text-white/80">{v.title}</span>
                </figcaption>
              </figure>
            ))}
          </div>
        ) : (
          <Panel>
            <NuviEmpty icon="video" title="Ainda sem vídeos aprovados" text="Os vídeos que as marcas aprovarem aparecem aqui, como o teu portfólio." />
          </Panel>
        )}
      </Section>

      {/* Redes */}
      <Panel className="flex flex-col items-center gap-4 !py-7 text-center">
        <p className="text-[19px] font-bold tracking-[-0.02em]">Vamos conectar</p>
        {accounts.length || declared.length ? (
          <ul className="flex flex-wrap justify-center gap-3">
            {accounts.map((a) => {
              const url = profileUrl(a);
              const label = `${PLATFORMS.find((p) => p.id === a.platform)?.label ?? a.platform} · @${a.username}`;
              const icon = (
                <span className="flex h-14 w-14 items-center justify-center rounded-full bg-(--nv-solid) shadow-[0_0_0_1px_var(--nv-line-strong),0_8px_18px_-12px_var(--nv-shadow)] transition-transform hover:scale-105">
                  <AppIcon id={a.platform} size={26} />
                </span>
              );
              return (
                <li key={a.platform} title={label}>
                  {url ? (
                    <a href={url} target="_blank" rel="noreferrer" aria-label={label}>
                      {icon}
                    </a>
                  ) : (
                    <span aria-label={label}>{icon}</span>
                  )}
                </li>
              );
            })}
            {declared.map((id) => (
              <li key={id} title={PLATFORMS.find((p) => p.id === id)?.label}>
                <span className="flex h-14 w-14 items-center justify-center rounded-full bg-(--nv-solid) shadow-[0_0_0_1px_var(--nv-line-strong)]">
                  <AppIcon id={id} size={26} />
                </span>
              </li>
            ))}
          </ul>
        ) : (
          <Link href="/criador/conta" className="text-[14px] font-semibold text-[#0A84D6] hover:underline dark:text-[#7CC4F5]">
            Adiciona as redes onde publicas
          </Link>
        )}
      </Panel>
    </div>
  );
}

/** Visão geral: ganhos ou vídeos aprovados ao longo do período, numa linha com área. */
function Overview({ data, period, now }: { data: PortfolioData | null; period: Period; now: number }) {
  const [metric, setMetric] = useState<"ganho" | "videos">("ganho");
  const [hover, setHover] = useState<number | null>(null);
  const points = useMemo(() => {
    const times = [...(data?.payments ?? []).map((p) => Date.parse(p.at)), ...(data?.videos ?? []).map((v) => Date.parse(v.approvedAt))];
    const buckets = bucketsOf(period, times.length ? Math.min(...times) : now, now);
    return buckets.map((b) => ({
      ...b,
      value:
        metric === "ganho"
          ? (data?.payments ?? []).filter((p) => within(p.at, b)).reduce((n, p) => n + p.amountKz, 0)
          : (data?.videos ?? []).filter((v) => within(v.approvedAt, b)).length,
    }));
  }, [data, period, metric, now]);

  const W = 600;
  const H = 170;
  const top = Math.max(1, ...points.map((p) => p.value));
  const x = (i: number) => (points.length === 1 ? W / 2 : (i / (points.length - 1)) * W);
  const y = (v: number) => H - 8 - (v / top) * (H - 28);
  const line = points.map((p, i) => `${i ? "L" : "M"}${x(i).toFixed(1)},${y(p.value).toFixed(1)}`).join(" ");
  const area = `${line} L${W},${H} L0,${H} Z`;
  const every = Math.ceil(points.length / 7);
  const total = points.reduce((n, p) => n + p.value, 0);
  const shown = hover !== null ? points[hover] : null;
  const fmt = (v: number) => (metric === "ganho" ? `${fmtNum(v)} Kz` : `${v} ${v === 1 ? "vídeo" : "vídeos"}`);

  return (
    <Panel className="!p-4 sm:!p-5">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-[15px] font-bold">Visão geral</p>
          <p className="mt-0.5 text-[13px] text-(--nv-text-2) tabular-nums" aria-live="polite">
            {shown ? `${shown.long}: ${fmt(shown.value)}` : `${fmt(total)} no período`}
          </p>
        </div>
        <div role="radiogroup" aria-label="Mostrar" className="flex rounded-full bg-(--nv-fill) p-0.5">
          {(
            [
              ["ganho", "Ganhos"],
              ["videos", "Vídeos"],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              role="radio"
              aria-checked={metric === id}
              onClick={() => setMetric(id)}
              className={`h-8 cursor-pointer rounded-full px-3 text-[12.5px] font-semibold ${metric === id ? "bg-(--nv-solid) shadow-[0_1px_4px_-1px_var(--nv-shadow)]" : "text-(--nv-text-2)"}`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>
      <div className="relative mt-4">
        <svg
          viewBox={`0 0 ${W} ${H}`}
          preserveAspectRatio="none"
          role="img"
          aria-label={points.map((p) => `${p.long}: ${fmt(p.value)}`).join(", ")}
          className="h-40 w-full overflow-visible"
          onPointerLeave={() => setHover(null)}
          onPointerMove={(ev) => {
            const r = ev.currentTarget.getBoundingClientRect();
            const i = Math.round(((ev.clientX - r.left) / r.width) * (points.length - 1));
            setHover(Math.max(0, Math.min(points.length - 1, i)));
          }}
        >
          <defs>
            <linearGradient id="nv-overview" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#4EA7EB" stopOpacity="0.35" />
              <stop offset="1" stopColor="#4EA7EB" stopOpacity="0" />
            </linearGradient>
          </defs>
          {[0.25, 0.5, 0.75].map((f) => (
            <line key={f} x1="0" x2={W} y1={H * f} y2={H * f} stroke="var(--nv-line)" strokeDasharray="4 6" vectorEffect="non-scaling-stroke" />
          ))}
          <path d={area} fill="url(#nv-overview)" />
          <path d={line} fill="none" stroke="#4EA7EB" strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
          {hover !== null && <line x1={x(hover)} x2={x(hover)} y1="0" y2={H} stroke="#4EA7EB" strokeOpacity="0.4" vectorEffect="non-scaling-stroke" />}
        </svg>
        {hover !== null && (
          <span
            aria-hidden
            className="pointer-events-none absolute h-3 w-3 -translate-x-1/2 -translate-y-1/2 rounded-full bg-nuvi ring-[3px] ring-(--nv-solid)"
            style={{ left: `${(x(hover) / W) * 100}%`, top: `${(y(points[hover].value) / H) * 160}px` }}
          />
        )}
      </div>
      <div className="mt-2 flex justify-between text-[11.5px] font-medium text-(--nv-text-2) capitalize">
        {points.map((p, i) => (
          <span key={p.from} className={i % every && i !== points.length - 1 ? "invisible w-0" : ""}>
            {p.label}
          </span>
        ))}
      </div>
    </Panel>
  );
}

const within = (iso: string, b: Bucket) => {
  const t = Date.parse(iso);
  return t >= b.from && t < b.to;
};
