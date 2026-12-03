"use client";

import Link from "next/link";
import { HugeiconsIcon } from "@hugeicons/react";
import { ArrowRight01Icon, CheckmarkCircle02Icon, Clock01Icon, Search01Icon, UserCircleIcon, Wallet01Icon } from "@hugeicons/core-free-icons";
import { fmtNum } from "@/app/components/campaigns/campaign-model";
import { profileSteps } from "@/lib/creator-model";
import { useApplications, useEarnings, useOpenCampaigns, useProfile } from "../data";
import { CampaignThumb, Panel, Pay, Section } from "../parts";
import { ApplicationRow } from "./MyCampaignsView";

const linkBtn =
  "lg-control sq inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full px-3.5 text-[13px] font-semibold text-(--nv-text)";

export default function HomeView() {
  const profile = useProfile().data?.profile;
  const earnings = useEarnings().data;
  const apps = useApplications();
  const open = useOpenCampaigns();
  const firstName = profile?.name.split(" ")[0] ?? "";
  const steps = profile ? profileSteps(profile) : [];
  const done = steps.filter((s) => s.done).length;
  const pct = steps.length ? Math.round((done / steps.length) * 100) : 0;
  const nextStep = steps.find((s) => !s.done);
  const myApps = apps.data?.items ?? [];
  const suggestions = (open.data?.items ?? []).filter((c) => !c.applied).slice(0, 3);

  return (
    <div className="flex flex-col gap-8">
      <h1 className="min-h-9 text-[28px] font-bold tracking-[-0.03em] sm:text-[32px]">{firstName && `Olá, ${firstName}`}</h1>

      {/* Ganhos */}
      <Panel className="flex items-end justify-between gap-4">
        <div>
          <p className="text-[15px] font-bold">O que ganhaste</p>
          <p className="mt-2 text-[36px] leading-none font-bold tracking-[-0.03em] tabular-nums">
            {fmtNum(earnings?.paidKz ?? 0)}
            <span className="ml-1.5 text-[18px] font-semibold text-(--nv-text-3)">Kz</span>
          </p>
          {(earnings?.pendingKz ?? 0) > 0 && (
            <p className="mt-2 text-[13px] font-medium text-(--nv-text-3)">A receber: {fmtNum(earnings!.pendingKz)} Kz</p>
          )}
        </div>
        <Link href="/criador/carteira" className={linkBtn}>
          <HugeiconsIcon icon={Wallet01Icon} size={16} strokeWidth={1.9} />
          Carteira
        </Link>
      </Panel>

      {/* Perfil */}
      {profile && nextStep && (
        <Section title="Completa o teu perfil">
          <Panel>
            <p className="text-[13.5px] font-bold">{pct}% completo</p>
            <div className="mt-2.5 h-3 overflow-hidden rounded-full bg-(--nv-fill)">
              <span className="block h-full rounded-full bg-[linear-gradient(180deg,#5DB6F5,#0076E8)]" style={{ width: `${pct}%` }} />
            </div>
            <Link href="/criador/perfil" className="mt-4 -mx-2 flex items-center gap-3 rounded-[16px] p-2 hover:bg-(--nv-fill)">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[13px] bg-(--nv-accent-soft) text-[#0076E8] dark:text-[#60B5FF]">
                <HugeiconsIcon icon={UserCircleIcon} size={20} strokeWidth={1.9} />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-[14px] font-semibold">Acrescenta: {nextStep.label.toLowerCase()}</span>
                {steps.filter((s) => !s.done).length > 1 && (
                  <span className="block truncate text-[12.5px] text-(--nv-text-3)">
                    Depois: {steps.filter((s) => !s.done && s !== nextStep).map((s) => s.label.toLowerCase()).join(", ")}
                  </span>
                )}
              </span>
              <HugeiconsIcon icon={ArrowRight01Icon} size={18} strokeWidth={2} className="text-(--nv-text-3)" />
            </Link>
          </Panel>
        </Section>
      )}

      {/* As minhas campanhas */}
      <Section
        title="As minhas campanhas"
        action={
          myApps.length > 0 && (
            <Link href="/criador/campanhas" className="text-[13px] font-semibold text-[#0076E8] hover:underline dark:text-[#60B5FF]">
              Ver todas
            </Link>
          )
        }
      >
        {myApps.length > 0 ? (
          <Panel className="!p-2">
            {myApps.slice(0, 3).map((a) => (
              <ApplicationRow key={a.id} application={a} />
            ))}
          </Panel>
        ) : (
          <Panel className="flex flex-col items-center py-9 text-center">
            <p className="text-[18px] font-bold">{apps.loading ? " " : "Ainda sem campanhas"}</p>
            <p className="mt-1 text-[13.5px] text-(--nv-text-3)">Candidata-te a uma para começares a ganhar.</p>
            <Link href="/criador/explorar" className="nuvi-btn sq mt-5 !h-12 !px-7">
              <HugeiconsIcon icon={Search01Icon} size={18} strokeWidth={2} />
              Encontrar campanhas
            </Link>
          </Panel>
        )}
      </Section>

      {/* Campanhas abertas */}
      <Section
        title="Campanhas abertas"
        action={
          suggestions.length > 0 && (
            <Link href="/criador/explorar" className="text-[13px] font-semibold text-[#0076E8] hover:underline dark:text-[#60B5FF]">
              Explorar
            </Link>
          )
        }
      >
        {suggestions.length > 0 ? (
          <div className="grid gap-2.5 sm:grid-cols-3">
            {suggestions.map((c) => (
              <Link key={c.id} href={`/criador/explorar#${c.id}`} className="lg-surface sq flex flex-col gap-3 rounded-[22px] p-3.5 transition-shadow hover:shadow-[0_0_0_1px_var(--nv-line-strong)]">
                <CampaignThumb campaign={c} size={48} />
                <span className="min-w-0">
                  <span className="block truncate text-[12px] font-semibold text-(--nv-text-3)">{c.brand}</span>
                  <span className="line-clamp-2 block text-[14.5px] leading-snug font-bold">{c.name}</span>
                </span>
                <Pay campaign={c} className="mt-auto !text-[13px]" />
              </Link>
            ))}
          </div>
        ) : (
          <Panel className="flex items-center gap-3.5">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-(--nv-accent-soft) text-[#0076E8] dark:text-[#60B5FF]">
              <HugeiconsIcon icon={Clock01Icon} size={21} strokeWidth={2} />
            </span>
            <p className="text-[14px] text-(--nv-text-2)">
              {open.loading ? " " : "As marcas ainda estão a preparar as campanhas. Quando abrirem, aparecem aqui."}
            </p>
          </Panel>
        )}
      </Section>

      {/* Próximos passos */}
      <Section title="Próximos passos">
        <Panel className="!p-2">
          {[
            { done: pct === 100, label: "Completa o teu perfil", href: "/criador/perfil" },
            { done: myApps.length > 0, label: "Candidata-te a uma campanha", href: "/criador/explorar" },
            { done: myApps.some((a) => a.status === "aceite"), label: "Sê aceite por uma marca", href: "/criador/campanhas" },
          ].map((s) => (
            <Link key={s.label} href={s.href} className="flex items-center gap-3 rounded-[16px] px-3 py-3 hover:bg-(--nv-fill)">
              <HugeiconsIcon
                icon={CheckmarkCircle02Icon}
                size={22}
                strokeWidth={2}
                className={s.done ? "text-[#34C759]" : "text-(--nv-line-strong)"}
              />
              <span className={`flex-1 text-[14.5px] font-semibold ${s.done ? "text-(--nv-text-3) line-through" : ""}`}>{s.label}</span>
              <HugeiconsIcon icon={ArrowRight01Icon} size={18} strokeWidth={2} className="text-(--nv-text-3)" />
            </Link>
          ))}
        </Panel>
      </Section>
    </div>
  );
}
