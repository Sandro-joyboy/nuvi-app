"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { HugeiconsIcon } from "@hugeicons/react";
import { Briefcase01Icon, CheckmarkCircle02Icon, Link01Icon, Medal01Icon, Money03Icon, PencilEdit02Icon } from "@hugeicons/core-free-icons";
import AppIcon from "@/app/components/AppIcon";
import { fmtNum, PLATFORMS } from "@/app/components/campaigns/campaign-model";
import { levelOf, NICHES } from "@/lib/creator-model";
import { CreatorAvatar } from "../CreatorShell";
import { useEarnings, usePortfolio, useProfile } from "../data";
import { NuviEmpty, Panel, Section, Segmented, Stat, ui } from "../parts";

type Period = "tudo" | "6m" | "3m" | "1m";
const PERIODS: { id: Period; label: string; months: number }[] = [
  { id: "tudo", label: "Tudo", months: 0 },
  { id: "6m", label: "6M", months: 6 },
  { id: "3m", label: "3M", months: 3 },
  { id: "1m", label: "1M", months: 1 },
];

const monthKey = (d: Date) => `${d.getFullYear()}-${d.getMonth()}`;
const MONTH = new Intl.DateTimeFormat("pt-PT", { month: "short" });

export default function PortfolioView() {
  const profile = useProfile().data?.profile;
  const level = levelOf(useEarnings().data?.approvedVideos ?? 0).level;
  const { data, loading } = usePortfolio();
  const [period, setPeriod] = useState<Period>("tudo");
  const [copied, setCopied] = useState(false);
  const [host, setHost] = useState("");
  useEffect(() => {
    // Só no browser: o endereço do site onde a página está.
    const t = setTimeout(() => setHost(location.host), 0);
    return () => clearTimeout(t);
  }, []);
  const copyLink = async () => {
    if (!profile) return;
    const url = `${location.origin}/c/${profile.handle}`;
    try {
      if (navigator.share && /Mobi|Android/i.test(navigator.userAgent)) {
        await navigator.share({ title: `${profile.name} na Nuvi`, url });
        return;
      }
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // O criador cancelou a partilha: nada a fazer.
    }
  };

  const months = PERIODS.find((p) => p.id === period)!.months;
  const since = months ? new Date(new Date().setMonth(new Date().getMonth() - months)).getTime() : 0;
  const videos = (data?.videos ?? []).filter((v) => Date.parse(v.approvedAt) >= since);
  const earned = (data?.payments ?? []).filter((p) => Date.parse(p.at) >= since).reduce((n, p) => n + p.amountKz, 0);
  const campaigns = new Set(videos.map((v) => v.campaign)).size;

  // Vídeos aprovados por mês, nos últimos 6 meses.
  const bars = Array.from({ length: 6 }, (_, i) => {
    const d = new Date();
    d.setDate(1);
    d.setMonth(d.getMonth() - (5 - i));
    return { key: monthKey(d), label: MONTH.format(d).replace(".", ""), n: 0 };
  });
  for (const v of data?.videos ?? []) {
    const bar = bars.find((b) => b.key === monthKey(new Date(v.approvedAt)));
    if (bar) bar.n++;
  }
  const top = Math.max(1, ...bars.map((b) => b.n));

  if (!profile) return <Panel className="h-80 animate-pulse motion-reduce:animate-none">{null}</Panel>;

  return (
    <div className="flex flex-col gap-9">
      {/* Cartão de visita */}
      <section className="flex flex-col items-center pt-4 text-center">
        <span className="rounded-full p-1 shadow-[0_0_0_4px_var(--nv-solid),0_18px_40px_-18px_rgba(0,70,150,0.6)]">
          <CreatorAvatar name={profile.name} avatar={profile.avatar} size={116} />
        </span>
        <h1 className="mt-5 text-[30px] leading-tight font-bold tracking-[-0.03em]">{profile.name}</h1>
        <p className="mt-1.5 max-w-[460px] text-[14.5px] text-(--nv-text-2)">
          Criador UGC
          {profile.niches.length > 0 &&
            ` | ${profile.niches
              .map((n) => NICHES.find((x) => x.id === n)?.label)
              .filter(Boolean)
              .join(" & ")}`}
        </p>
        <p className="mt-0.5 text-[13px] text-(--nv-text-2)">
          @{profile.handle}
          {profile.province && ` · ${profile.province}`}
        </p>
        <div className="mt-5 flex flex-wrap justify-center gap-2">
          <Link href="/criador/conta" className={ui.secondaryBtn}>
            <HugeiconsIcon icon={PencilEdit02Icon} size={17} strokeWidth={1.9} />
            Editar perfil
          </Link>
          <button type="button" onClick={copyLink} className={ui.secondaryBtn} aria-live="polite">
            <HugeiconsIcon icon={copied ? CheckmarkCircle02Icon : Link01Icon} size={17} strokeWidth={1.9} />
            {copied ? "Link copiado" : "Copiar link público"}
          </button>
        </div>
        <p className="mt-2 text-[12.5px] text-(--nv-text-2)">
          A tua página pública:{" "}
          <a href={`/c/${profile.handle}`} target="_blank" rel="noreferrer" className={ui.link}>
            {host}/c/{profile.handle}
          </a>
        </p>
      </section>

      {/* Desempenho */}
      <Section
        title="Desempenho"
        action={<Segmented label="Período" value={period} onChange={setPeriod} items={PERIODS.map((p) => ({ id: p.id, label: p.label }))} />}
      >
        <Panel className="flex flex-col gap-4 !p-3 sm:!p-4">
          <div className={`grid grid-cols-2 gap-2.5 sm:grid-cols-4 ${loading && !data ? "opacity-50" : ""}`}>
            <Stat
              tone="#34C759"
              icon={<HugeiconsIcon icon={Money03Icon} size={19} strokeWidth={1.9} />}
              value={`${fmtNum(earned)} Kz`}
              label="Ganho"
            />
            <Stat
              tone="#4EA7EB"
              icon={<HugeiconsIcon icon={CheckmarkCircle02Icon} size={19} strokeWidth={1.9} />}
              value={videos.length}
              label="Vídeos aprovados"
            />
            <Stat tone="#FF9500" icon={<HugeiconsIcon icon={Briefcase01Icon} size={19} strokeWidth={1.9} />} value={campaigns} label="Campanhas" />
            <Stat tone={level.color} icon={<HugeiconsIcon icon={Medal01Icon} size={19} strokeWidth={1.9} />} value={level.label} label="Nível" />
          </div>
          <div className="px-1">
            <p className="text-[13.5px] font-bold">Vídeos aprovados por mês</p>
            <div className="mt-4 flex h-32 items-end gap-3" role="img" aria-label={bars.map((b) => `${b.label}: ${b.n}`).join(", ")}>
              {bars.map((b) => (
                <div key={b.key} className="flex h-full flex-1 flex-col items-center justify-end gap-1.5">
                  {b.n > 0 && <span className="text-[11.5px] font-bold tabular-nums">{b.n}</span>}
                  <span
                    className={`w-full max-w-[44px] rounded-[10px] ${b.n ? "bg-[linear-gradient(180deg,#5DB6F5,#0076E8)]" : "bg-(--nv-fill)"}`}
                    style={{
                      height: b.n ? `${Math.max(10, (b.n / top) * 100)}%` : "6px",
                    }}
                  />
                  <span className="text-[11.5px] font-medium text-(--nv-text-2) capitalize">{b.label}</span>
                </div>
              ))}
            </div>
          </div>
        </Panel>
      </Section>

      {/* Conteúdo principal */}
      <Section title="Conteúdo principal">
        <Panel className={videos.length ? "!p-3" : ""}>
          {videos.length ? (
            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
              {videos.slice(0, 12).map((v) => (
                <figure key={v.id} className="flex flex-col gap-1.5">
                  <video
                    src={v.src}
                    poster={v.poster ?? undefined}
                    controls
                    playsInline
                    preload="none"
                    className="sq aspect-[9/16] w-full rounded-[18px] bg-[linear-gradient(160deg,#1d2b3a,#0b1320)] object-cover"
                  />
                  <figcaption className="min-w-0 px-0.5">
                    <span className="block truncate text-[13px] font-bold">{v.title}</span>
                    <span className="block truncate text-[12px] text-(--nv-text-2)">{v.brand}</span>
                  </figcaption>
                </figure>
              ))}
            </div>
          ) : (
            <NuviEmpty
              icon="video"
              title="Ainda sem vídeos aprovados"
              text="Os vídeos que as marcas aprovarem aparecem aqui, como o teu portfólio."
            />
          )}
        </Panel>
      </Section>

      {/* Redes */}
      <Section title="Vamos conectar">
        <Panel className="flex flex-wrap gap-2">
          {profile.platforms.length ? (
            profile.platforms.map((id) => (
              <span
                key={id}
                className="inline-flex h-10 items-center gap-2 rounded-full bg-(--nv-solid) px-3.5 text-[14px] font-semibold shadow-[0_0_0_1px_var(--nv-line-strong)]"
              >
                <AppIcon id={id} size={20} />
                {PLATFORMS.find((p) => p.id === id)?.label}
              </span>
            ))
          ) : (
            <Link href="/criador/conta" className="text-[14px] font-semibold text-(--nv-accent) hover:underline">
              Adiciona as redes onde publicas
            </Link>
          )}
        </Panel>
      </Section>
    </div>
  );
}
