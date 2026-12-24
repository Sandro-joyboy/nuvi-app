"use client";

import Link from "next/link";
import GlassIcon from "@/app/components/dashboard/GlassIcon";
import { HugeiconsIcon } from "@hugeicons/react";
import {
  ArrowRight01Icon,
  CheckmarkBadge01Icon,
  CheckmarkCircle02Icon,
  CloudUploadIcon,
  Clock01Icon,
  Link01Icon,
  PackageIcon,
  PencilEdit02Icon,
  Search01Icon,
  Wallet01Icon,
} from "@hugeicons/core-free-icons";
import { fmtNum } from "@/app/components/campaigns/campaign-model";
import { profileSteps } from "@/lib/creator-model";
import { useApplications, useEarnings, useOpenCampaigns, useProfile, type TodoItem } from "../data";
import { LoadError } from "@/app/components/feedback";
import { CampaignThumb, NuviEmpty, Panel, Pay, Progress, Section, ui } from "../parts";
import { ApplicationRow } from "./MyCampaignsView";

const linkBtn = ui.secondaryBtn;

const TODO: Record<TodoItem["kind"], { title: string; action: string; icon: typeof CloudUploadIcon }> = {
  entrega: { title: "Entrega o teu vídeo", action: "Entregar", icon: CloudUploadIcon },
  alteracoes: { title: "A marca pediu alterações", action: "Ver", icon: PencilEdit02Icon },
  link: { title: "Cola o link do vídeo publicado", action: "Link", icon: Link01Icon },
  pedido: { title: "A marca respondeu ao teu pedido", action: "Ver", icon: PackageIcon },
};

export default function HomeView() {
  const profileQ = useProfile();
  const earningsQ = useEarnings();
  const profile = profileQ.data?.profile;
  const earnings = earningsQ.data;
  const apps = useApplications();
  const open = useOpenCampaigns();
  // Sem dados por causa de um erro: mais vale dizer que falhou do que mostrar 0 Kz ou "sem campanhas".
  const all = [profileQ, earningsQ, apps, open];
  const failed = all.find((q) => q.error && !q.data);
  const firstName = profile?.name.split(" ")[0] ?? "";
  const steps = profile ? profileSteps(profile) : [];
  const done = steps.filter((s) => s.done).length;
  const pct = steps.length ? Math.round((done / steps.length) * 100) : 0;
  const nextStep = steps.find((s) => !s.done);
  const myApps = apps.data?.items ?? [];
  const todo = earnings?.todo ?? [];
  const suggestions = (open.data?.items ?? []).filter((c) => !c.applied).slice(0, 3);

  if (failed)
    return (
      <div className="flex flex-col gap-8">
        <h1 className={`${ui.pageTitle} min-h-9`}>Início</h1>
        <Panel>
          <LoadError message={failed.error} onRetry={() => all.forEach((q) => q.reload())} />
        </Panel>
      </div>
    );

  return (
    <div className="flex flex-col gap-8">
      <h1 className={`${ui.pageTitle} min-h-9`}>{firstName && `Olá, ${firstName}`}</h1>

      {/* Ganhos */}
      <Panel className="flex items-end justify-between gap-4">
        <div>
          <p className="text-[15px] font-bold">O que ganhaste</p>
          <p className="mt-2 text-[36px] leading-none font-bold tracking-[-0.03em] tabular-nums">
            {fmtNum(earnings?.paidKz ?? 0)}
            <span className="ml-1.5 text-[18px] font-semibold text-(--nv-text-2)">Kz</span>
          </p>
          {(earnings?.pendingKz ?? 0) > 0 && (
            <p className="mt-2 text-[13px] font-medium text-(--nv-text-2)">A receber: {fmtNum(earnings!.pendingKz)} Kz</p>
          )}
        </div>
        <Link href="/criador/carteira" className={linkBtn}>
          <HugeiconsIcon icon={Wallet01Icon} size={16} strokeWidth={1.9} />
          Dinheiro
        </Link>
      </Panel>

      {/* Pendências: o que espera por ti */}
      {earnings && (
        <Section title="Pendências">
          {todo.length > 0 ? (
            <Panel className="!p-2">
              {todo.slice(0, 4).map((t) => {
                const k = TODO[t.kind];
                return (
                  <Link
                    key={`${t.kind}-${t.campaignId}`}
                    href={`/criador/campanhas/${t.campaignId}`}
                    className="sq flex items-center gap-3 rounded-[18px] p-2.5 transition-colors hover:bg-(--nv-fill)"
                  >
                    <CampaignThumb campaign={t} size={44} />
                    <span className="min-w-0 flex-1">
                      <span className="block text-[14.5px] font-bold">{k.title}</span>
                      <span className="block truncate text-[12.5px] text-(--nv-text-2)">
                        {t.brand} · {t.campaign}
                      </span>
                    </span>
                    <span className="nuvi-btn-sm sq shrink-0 !px-3.5">
                      <HugeiconsIcon icon={k.icon} size={16} strokeWidth={2} />
                      {k.action}
                    </span>
                  </Link>
                );
              })}
            </Panel>
          ) : (
            <Panel className="flex items-center gap-3.5 !py-3.5">
              <span aria-hidden className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-(--nv-accent-soft) text-(--nv-accent)">
                <HugeiconsIcon icon={CheckmarkBadge01Icon} size={21} strokeWidth={2} />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-[15px] font-bold">Estás em dia</span>
                <span className="block text-[12.5px] text-(--nv-text-2)">Quando uma marca te aceitar, a entrega aparece aqui.</span>
              </span>
            </Panel>
          )}
        </Section>
      )}

      {/* Perfil */}
      {profile && nextStep && (
        <Section title="Completa o teu perfil">
          <Panel>
            <p className="text-[15px] font-bold">{pct}% completo</p>
            <Progress value={pct / 100} label="Perfil completo" className="mt-2.5" />
            <Link href="/criador/conta" className="sq mt-4 -mx-2 flex items-center gap-3 rounded-[18px] p-2 transition-colors hover:bg-(--nv-fill)">
              <GlassIcon name="profile" size={44} />
              <span className="min-w-0 flex-1">
                <span className="block text-[14px] font-semibold">Acrescenta: {nextStep.label.toLowerCase()}</span>
                {steps.filter((s) => !s.done).length > 1 && (
                  <span className="block truncate text-[12.5px] text-(--nv-text-2)">
                    Depois:{" "}
                    {steps
                      .filter((s) => !s.done && s !== nextStep)
                      .map((s) => s.label.toLowerCase())
                      .join(", ")}
                  </span>
                )}
              </span>
              <HugeiconsIcon icon={ArrowRight01Icon} size={18} strokeWidth={2} className="text-(--nv-text-2)" />
            </Link>
          </Panel>
        </Section>
      )}

      {/* As minhas campanhas */}
      <Section
        title="As minhas campanhas"
        action={
          myApps.length > 0 && (
            <Link href="/criador/campanhas" className="text-[13px] font-semibold text-(--nv-accent) hover:underline">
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
          <Panel>
            {!apps.loading && (
              <NuviEmpty
                icon="megaphone"
                title="Ainda sem campanhas"
                text="Candidata-te a uma para começares a ganhar."
                action={
                  <Link href="/criador/explorar" className="nuvi-btn sq !h-12 !px-7">
                    <HugeiconsIcon icon={Search01Icon} size={18} strokeWidth={2} />
                    Encontrar campanhas
                  </Link>
                }
              />
            )}
          </Panel>
        )}
      </Section>

      {/* Campanhas abertas */}
      <Section
        title="Campanhas abertas"
        action={
          suggestions.length > 0 && (
            <Link href="/criador/explorar" className="text-[13px] font-semibold text-(--nv-accent) hover:underline">
              Explorar
            </Link>
          )
        }
      >
        {suggestions.length > 0 ? (
          <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,200px),1fr))] gap-3">
            {suggestions.map((c) => (
              <Link key={c.id} href={`/criador/explorar?c=${c.id}`} className={`${ui.card} ${ui.cardHover} flex flex-col gap-3 p-4`}>
                <CampaignThumb campaign={c} size={48} />
                <span className="min-w-0">
                  <span className="block truncate text-[12px] font-semibold text-(--nv-text-2)">{c.brand}</span>
                  <span className="line-clamp-2 block text-[14.5px] leading-snug font-bold">{c.name}</span>
                </span>
                <Pay campaign={c} className="mt-auto !text-[13px]" />
              </Link>
            ))}
          </div>
        ) : (
          <Panel className="flex items-center gap-3.5">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-(--nv-accent-soft) text-(--nv-accent)">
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
            {
              done: pct === 100,
              label: "Completa o teu perfil",
              href: "/criador/conta",
            },
            {
              done: myApps.length > 0,
              label: "Candidata-te a uma campanha",
              href: "/criador/explorar",
            },
            {
              done: myApps.some((a) => a.status === "aceite"),
              label: "Sê aceite por uma marca",
              href: "/criador/campanhas",
            },
            {
              done: (earnings?.approvedVideos ?? 0) > 0,
              label: "Tem o primeiro vídeo aprovado",
              href: "/criador/campanhas",
            },
          ].map((s) => (
            <Link key={s.label} href={s.href} className="sq flex items-center gap-3 rounded-[18px] px-3 py-3 transition-colors hover:bg-(--nv-fill)">
              <HugeiconsIcon
                icon={CheckmarkCircle02Icon}
                size={22}
                strokeWidth={2}
                className={s.done ? "text-[#34C759]" : "text-(--nv-line-strong)"}
              />
              <span className={`flex-1 text-[14.5px] font-semibold ${s.done ? "text-(--nv-text-2) line-through" : ""}`}>{s.label}</span>
              <HugeiconsIcon icon={ArrowRight01Icon} size={18} strokeWidth={2} className="text-(--nv-text-2)" />
            </Link>
          ))}
        </Panel>
      </Section>
    </div>
  );
}
