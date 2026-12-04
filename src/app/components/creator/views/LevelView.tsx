"use client";

import { failedOf, LoadError } from "@/app/components/feedback";
import Link from "next/link";
import { HugeiconsIcon } from "@hugeicons/react";
import { ArrowRight01Icon, Briefcase01Icon, CheckmarkCircle02Icon, FireIcon, LockIcon, Money03Icon } from "@hugeicons/core-free-icons";
import GlassIcon, { type GlassIconName } from "@/app/components/dashboard/GlassIcon";
import { fmtNum } from "@/app/components/campaigns/campaign-model";
import { LEVELS, levelOf, profileSteps } from "@/lib/creator-model";
import { useApplications, useEarnings, usePortfolio, useProfile } from "../data";
import { LevelGem, Panel, ProfileTabs, Progress, Section, Stat, ui } from "../parts";

interface Badge {
  icon: GlassIconName;
  title: string;
  text: string;
  done: boolean;
}

/** O nível do criador: o que já conquistou e o que falta. Tudo vem do que fez na Nuvi. */
export default function LevelView({ tab }: { tab: "perfil" | "progresso" }) {
  const qs = [useEarnings(), useProfile(), useApplications(), usePortfolio()] as const;
  const earnings = qs[0].data;
  const profile = qs[1].data?.profile;
  const apps = qs[2].data?.items;
  const videos = qs[3].data?.videos;
  const failed = failedOf([...qs]);

  const tabs = <ProfileTabs current={tab === "perfil" ? "/criador/perfil" : "/criador/nivel"} />;
  if (failed)
    return (
      <div className="flex flex-col gap-6">
        {tabs}
        <Panel>
          <LoadError message={failed.message} onRetry={failed.retry} />
        </Panel>
      </div>
    );
  if (!earnings || !profile || !apps)
    return (
      <div className="flex flex-col gap-6">
        {tabs}
        <Panel className="h-80 animate-pulse motion-reduce:animate-none">{null}</Panel>
      </div>
    );

  const approved = earnings.approvedVideos;
  const { level, next, left, progress } = levelOf(approved);
  const campaigns = new Set((videos ?? []).map((v) => v.campaign)).size;
  const profileDone = profileSteps(profile).every((s) => s.done);

  const badges: Badge[] = [
    { icon: "profile", title: "Perfil completo", text: "Foto, nichos, redes e província", done: profileDone },
    { icon: "megaphone", title: "Primeira candidatura", text: "Candidata-te a uma campanha", done: apps.length > 0 },
    { icon: "handshake", title: "Escolhido por uma marca", text: "Uma marca aceita-te", done: apps.some((a) => a.status === "aceite") },
    { icon: "video", title: "Primeiro vídeo aprovado", text: "A marca aprova o teu vídeo", done: approved > 0 },
    { icon: "clock", title: "3 dias seguidos", text: "Entrega vídeos 3 dias seguidos", done: earnings.streakDays >= 3 },
    { icon: "kwanza", title: "Primeiro pagamento", text: "Recebe pela Nuvi", done: earnings.paidKz > 0 },
  ];
  const won = badges.filter((b) => b.done).length;

  return (
    <div className="flex flex-col gap-8">
      <h1 className="sr-only">{tab === "perfil" ? "Perfil" : "Progresso"}</h1>
      {tabs}

      {tab === "perfil" && (
        <div className="grid gap-3 md:grid-cols-[1fr_1.15fr]">
          {/* O nível de agora */}
          <Panel className="flex flex-col items-center !py-8 text-center">
            <span className="flex h-28 w-28 items-center justify-center rounded-full" style={{ background: `${level.color}14` }}>
              <LevelGem color={level.color} size={72} />
            </span>
            <p className="mt-4 text-[26px] font-bold tracking-[-0.03em]">{level.label}</p>
            <p className="mt-0.5 text-[13.5px] text-(--nv-text-2)">
              {approved} {approved === 1 ? "vídeo aprovado" : "vídeos aprovados"}
            </p>
            <div className="mt-6 w-full max-w-[320px]">
              <Progress value={progress} label={next ? `Progresso para ${next.label}` : "Nível mais alto"} />
              <p className="mt-2 text-[13px] font-semibold text-(--nv-text-2)">
                {next ? `Faltam ${left} ${left === 1 ? "vídeo aprovado" : "vídeos aprovados"} para ${next.label}` : "Chegaste ao nível mais alto"}
              </p>
            </div>
          </Panel>

          {/* Visão geral */}
          <Panel className="flex flex-col gap-3">
            <p className="px-1 text-[15px] font-bold">Visão geral</p>
            <div className="grid grid-cols-2 gap-2.5">
              <Stat
                tone="#FF6A00"
                icon={<HugeiconsIcon icon={FireIcon} size={19} strokeWidth={1.9} />}
                value={earnings.streakDays}
                label={earnings.streakDays === 1 ? "Dia seguido" : "Dias seguidos"}
              />
              <Stat
                tone="#0082F6"
                icon={<HugeiconsIcon icon={CheckmarkCircle02Icon} size={19} strokeWidth={1.9} />}
                value={approved}
                label="Vídeos aprovados"
              />
              <Stat tone="#4EA7EB" icon={<HugeiconsIcon icon={Briefcase01Icon} size={19} strokeWidth={1.9} />} value={campaigns} label="Campanhas" />
              <Stat
                tone="#34C759"
                icon={<HugeiconsIcon icon={Money03Icon} size={19} strokeWidth={1.9} />}
                value={`${fmtNum(earnings.paidKz)} Kz`}
                label="Ganho"
              />
            </div>
          </Panel>
        </div>
      )}

      {/* O caminho dos níveis */}
      {tab === "progresso" && (
        <>
          <Section title="Os níveis">
            <Panel className="!p-3">
              <ol className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                {LEVELS.map((l) => {
                  const reached = approved >= l.from;
                  const current = l.id === level.id;
                  return (
                    <li
                      key={l.id}
                      className={`sq flex flex-col items-center rounded-[18px] px-3 py-4 text-center ${
                        current ? "bg-(--nv-accent-soft) shadow-[0_0_0_2px_#4EA7EB]" : "bg-(--nv-bg) shadow-[0_0_0_1px_var(--nv-line)]"
                      }`}
                    >
                      <span className={reached ? "" : "opacity-35 grayscale"}>
                        <LevelGem color={l.color} size={38} />
                      </span>
                      <span className="mt-2 text-[14.5px] font-bold">{l.label}</span>
                      <span className="text-[12px] text-(--nv-text-2)">
                        {l.from === 0 ? "Para começar" : `${l.from} ${l.from === 1 ? "vídeo aprovado" : "vídeos aprovados"}`}
                      </span>
                    </li>
                  );
                })}
              </ol>
            </Panel>
          </Section>

          <Section title="Como sobes de nível">
            <Panel className="!p-2">
              <ol>
                {[
                  { n: 1, title: "Candidata-te", text: "Escolhe campanhas em Explorar.", href: "/criador/explorar" },
                  { n: 2, title: "Entrega o vídeo", text: "Quando a marca te aceitar, envia o vídeo na campanha.", href: "/criador/campanhas" },
                  { n: 3, title: "A marca aprova", text: "Cada vídeo aprovado conta para o próximo nível.", href: "/criador/campanhas" },
                ].map((s) => (
                  <li key={s.n}>
                    <Link href={s.href} className="sq flex items-center gap-3 rounded-[18px] px-3 py-3 transition-colors hover:bg-(--nv-fill)">
                      <span className={`${ui.icon} text-[15px] font-bold`}>{s.n}</span>
                      <span className="min-w-0 flex-1">
                        <span className="block text-[14.5px] font-bold">{s.title}</span>
                        <span className="block text-[12.5px] text-(--nv-text-2)">{s.text}</span>
                      </span>
                      <HugeiconsIcon icon={ArrowRight01Icon} size={18} strokeWidth={2} className="text-(--nv-text-2)" />
                    </Link>
                  </li>
                ))}
              </ol>
            </Panel>
          </Section>
        </>
      )}

      {/* Conquistas */}
      {tab === "perfil" && (
        <Section
          title="Conquistas"
          action={
            <span className="text-[13px] font-semibold text-(--nv-text-2) tabular-nums">
              {won} de {badges.length}
            </span>
          }
        >
          <ul className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,220px),1fr))] gap-3">
            {badges.map((b) => (
              <li key={b.title} className={`${ui.card} flex items-center gap-3 p-3.5`}>
                <span className={`relative shrink-0 ${b.done ? "" : "opacity-40 grayscale"}`}>
                  <GlassIcon name={b.icon} size={48} />
                  {!b.done && (
                    <span className="absolute -right-0.5 -bottom-0.5 flex h-5 w-5 items-center justify-center rounded-full bg-(--nv-solid) text-(--nv-text-2) shadow-[0_0_0_1px_var(--nv-line-strong)]">
                      <HugeiconsIcon icon={LockIcon} size={11} strokeWidth={2.2} />
                    </span>
                  )}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-[14.5px] font-bold">{b.title}</span>
                  <span className="block text-[12.5px] text-(--nv-text-2)">{b.done ? "Conquistado" : b.text}</span>
                </span>
              </li>
            ))}
          </ul>
        </Section>
      )}
    </div>
  );
}
