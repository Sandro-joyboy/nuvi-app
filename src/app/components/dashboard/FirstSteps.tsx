"use client";

// Primeiros passos da marca: quatro coisas que levam à primeira campanha paga. Cada passo
// lê o estado real (definições, campanhas, carteira, candidatos) e leva à ação certa.
// Desaparece sozinho quando está tudo feito, ou quando a marca o esconde.
import Link from "next/link";
import { useSyncExternalStore } from "react";
import { HugeiconsIcon } from "@hugeicons/react";
import { ArrowRight01Icon, Building03Icon, Megaphone01Icon, Tick02Icon, UserGroupIcon, Wallet02Icon } from "@hugeicons/core-free-icons";
import { accountKey } from "@/app/components/account-storage";
import { useCampaigns } from "@/app/components/campaigns/campaigns";
import { useCompany } from "./companies";
import { useDashboard } from "./dashboard-context";
import { applicants, useList } from "./inbox";
import { useWorkspaceSettings } from "./settings";
import { Card, SectionHeader } from "./ui";

const HIDE_KEY = "nuvi-first-steps-hidden";
const EVENT = "nuvi-first-steps";
const subscribe = (cb: () => void) => {
  window.addEventListener(EVENT, cb);
  window.addEventListener("storage", cb);
  return () => {
    window.removeEventListener(EVENT, cb);
    window.removeEventListener("storage", cb);
  };
};
const readHidden = () => {
  try {
    return localStorage.getItem(accountKey(HIDE_KEY)) === "1";
  } catch {
    return false;
  }
};
function hide() {
  try {
    localStorage.setItem(accountKey(HIDE_KEY), "1");
  } catch {
    /* sem armazenamento */
  }
  window.dispatchEvent(new Event(EVENT));
}

type Icon = typeof Tick02Icon;

interface Step {
  id: string;
  title: string;
  body: string;
  icon: Icon;
  done: boolean;
  action: { label: string; href: string } | { label: string; onClick: () => void };
}

export default function FirstSteps() {
  const hidden = useSyncExternalStore(subscribe, readHidden, () => true);
  const settings = useWorkspaceSettings();
  const company = useCompany();
  const campaigns = useCampaigns().filter((c) => !c.archived);
  const { balance, openWallet } = useDashboard();
  const accepted = useList(applicants).some((a) => a.status === "aceite");

  const steps: Step[] = [
    {
      id: "empresa",
      title: "Apresenta a tua marca",
      body: "Nome e logótipo. É o que os criadores veem nas campanhas e nas mensagens.",
      icon: Building03Icon,
      done: settings.companyName.trim().length > 0 && !!company.logo,
      action: { label: "Definições", href: "/painel/definicoes" },
    },
    {
      id: "campanha",
      title: "Publica a primeira campanha",
      body: "Tipo de vídeo, redes, briefing e quanto pagas. Demora uns 5 minutos.",
      icon: Megaphone01Icon,
      done: campaigns.length > 0,
      action: { label: "Criar campanha", href: "/campanhas/nova" },
    },
    {
      id: "criador",
      title: "Aceita o primeiro criador",
      body: "As candidaturas chegam a Candidatos. Aceita quem combina com a marca e fala com ele.",
      icon: UserGroupIcon,
      done: accepted,
      action: { label: "Ver candidatos", href: "/painel/candidatos" },
    },
    {
      id: "carteira",
      title: "Carrega a carteira",
      body: "Multicaixa Express ou referência. Só pagas quando aprovares um vídeo.",
      icon: Wallet02Icon,
      done: balance > 0,
      action: { label: "Carregar", onClick: openWallet },
    },
  ];
  const done = steps.filter((s) => s.done).length;
  if (hidden || done === steps.length) return null;
  const next = steps.find((s) => !s.done);

  return (
    <Card aria-labelledby="steps-title">
      <SectionHeader
        id="steps-title"
        title="Primeiros passos"
        subtitle={`${done} de ${steps.length} feitos`}
        actions={
          <button type="button" onClick={hide} className="cursor-pointer text-[12.5px] font-semibold text-(--nv-text-3) hover:text-(--nv-text)">
            Esconder
          </button>
        }
      />
      <div
        role="progressbar"
        aria-label="Primeiros passos"
        aria-valuemin={0}
        aria-valuemax={steps.length}
        aria-valuenow={done}
        className="mt-4 h-1.5 overflow-hidden rounded-full bg-(--nv-fill)"
      >
        <span
          className="block h-full rounded-full bg-nuvi transition-[width] duration-500 motion-reduce:transition-none"
          style={{ width: `${Math.max(4, (done / steps.length) * 100)}%` }}
        />
      </div>
      <ol className="mt-3 flex flex-col divide-y divide-(--nv-line)">
        {steps.map((s) => {
          const current = s === next;
          return (
            <li key={s.id} className="flex items-center gap-3 py-3">
              <span
                aria-hidden
                className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-[11px] ${
                  s.done
                    ? "bg-(--nv-success-soft) text-(--nv-success)"
                    : current
                      ? "bg-(--nv-accent-soft) text-[#4EA7EB]"
                      : "bg-(--nv-fill) text-(--nv-text-3)"
                }`}
              >
                <HugeiconsIcon icon={s.done ? Tick02Icon : s.icon} size={18} strokeWidth={s.done ? 2.4 : 1.8} />
              </span>
              <span className="min-w-0 flex-1">
                <span
                  className={`block text-[14px] font-semibold ${s.done ? "text-(--nv-text-3) line-through decoration-(--nv-line-strong)" : "text-(--nv-text)"}`}
                >
                  {s.title}
                </span>
                {!s.done && <span className="block text-[12.5px] text-(--nv-text-2)">{s.body}</span>}
              </span>
              {!s.done &&
                ("href" in s.action ? (
                  <Link
                    href={s.action.href}
                    className={`${current ? "nuvi-btn-sm" : "lg-control"} sq inline-flex h-9 shrink-0 cursor-pointer items-center gap-1 rounded-full px-3.5 text-[12.5px] font-semibold`}
                  >
                    {s.action.label}
                    <HugeiconsIcon icon={ArrowRight01Icon} size={14} strokeWidth={2.2} />
                  </Link>
                ) : (
                  <button
                    type="button"
                    onClick={s.action.onClick}
                    className={`${current ? "nuvi-btn-sm" : "lg-control"} sq inline-flex h-9 shrink-0 cursor-pointer items-center gap-1 rounded-full px-3.5 text-[12.5px] font-semibold`}
                  >
                    {s.action.label}
                    <HugeiconsIcon icon={ArrowRight01Icon} size={14} strokeWidth={2.2} />
                  </button>
                ))}
            </li>
          );
        })}
      </ol>
    </Card>
  );
}
