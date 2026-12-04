"use client";

import { useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { HugeiconsIcon } from "@hugeicons/react";
import { Tick02Icon } from "@hugeicons/core-free-icons";
import { startTrial, syncTrial, useTrial } from "./trial";
import { useDialog } from "./useDialog";

const POINTS = [
  "Dura 24 horas a partir do momento em que começas",
  "Não pedimos cartão e não há cobrança no fim",
  "Os conteúdos dos criadores são pagos à parte",
];

const COPY = {
  plan: { title: "Tens acesso vitalício", body: "Crias campanhas, aceitas criadores e aprovas vídeos sem prazo. Pagas só os conteúdos que aprovas." },
  available: { title: "Testa a Nuvi durante 1 dia", body: "Experimenta a plataforma com a tua marca, sem compromisso." },
  active: { title: "O teu teste está ativo", body: "Quando terminar, precisas de um plano para continuar a criar e aprovar." },
  ended: { title: "O teu teste terminou", body: "Continuas a ver tudo, mas para criar campanhas, aceitar criadores e aprovar vídeos precisas de um plano." },
};

export default function TrialDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  if (!open) return null;
  return <TrialBody onClose={onClose} />;
}

function TrialBody({ onClose }: { onClose: () => void }) {
  const ref = useRef<HTMLDivElement>(null);
  const trial = useTrial();
  const [failed, setFailed] = useState(false);
  useDialog(true, onClose, ref);
  const copy =
    trial.status === "plan" && trial.plan === "pro"
      ? { title: "O teu Nuvi Pro está ativo", body: `Crias campanhas, aceitas criadores e aprovas vídeos até ${trial.until}.` }
      : COPY[trial.status];

  return (
    <div
      className="fixed inset-0 z-[60] flex items-end justify-center bg-(--nv-scrim) backdrop-blur-[3px] sm:items-center sm:p-4"
      onPointerDown={(e) => e.target === e.currentTarget && onClose()}
    >
      <div
        ref={ref}
        role="dialog"
        aria-modal="true"
        aria-labelledby="trial-title"
        className="nuvi-step sq w-full max-w-[400px] rounded-t-[28px] bg-(--nv-glass-strong) p-6 text-(--nv-text) shadow-[inset_0_1px_0_var(--nv-glass-edge),0_0_0_0.5px_var(--nv-line),0_30px_80px_-20px_var(--nv-shadow)] backdrop-blur-2xl sm:rounded-[28px]"
      >
        <Image src="/nuvi-cloud.png" alt="" width={56} height={56} className="h-14 w-14 rounded-full" />
        <h2 id="trial-title" className="mt-4 text-[22px] leading-tight font-bold tracking-[-0.025em]">
          {copy.title}
        </h2>
        <p className="mt-1.5 text-[14px] leading-relaxed text-(--nv-text-2)">{copy.body}</p>

        {trial.status === "available" && (
          <ul className="mt-4 flex flex-col gap-2">
            {POINTS.map((p) => (
              <li key={p} className="flex items-start gap-2 text-[13.5px] text-(--nv-text-2)">
                <HugeiconsIcon icon={Tick02Icon} size={16} strokeWidth={2.4} className="mt-0.5 shrink-0 text-[#4EA7EB]" />
                {p}
              </li>
            ))}
          </ul>
        )}

        {trial.status === "active" && (
          <div className="mt-4">
            <p className="text-[13.5px] font-semibold">Tempo restante: {trial.left}</p>
            <div aria-hidden className="mt-2 h-1.5 overflow-hidden rounded-full bg-(--nv-fill)">
              <div className="h-full rounded-full bg-[#4EA7EB]" style={{ width: `${trial.pct}%` }} />
            </div>
          </div>
        )}

        {failed && (
          <p role="alert" className="mt-4 text-[13px] font-medium text-[#FF3B30]">
            O browser não deixou guardar o teste. Desativa a navegação privada e tenta de novo.
          </p>
        )}

        <div className="mt-6 flex flex-col gap-2">
          {trial.status === "plan" ? null : trial.status === "available" ? (
            <button type="button" onClick={() => {
              const ok = startTrial();
              setFailed(!ok);
              if (ok) void syncTrial();
            }} className="nuvi-btn-sm sq w-full">
              Começar teste de 1 dia
            </button>
          ) : (
            <Link href="/painel/definicoes#plano" onClick={onClose} className="nuvi-btn-sm sq w-full">
              {trial.status === "ended" ? "Ativar o Nuvi Pro" : "Ver o Nuvi Pro"}
            </Link>
          )}
          <button
            type="button"
            onClick={onClose}
            className="lg-control sq h-11 w-full cursor-pointer rounded-full text-[14px] font-semibold"
          >
            {trial.status === "available" ? "Agora não" : "Fechar"}
          </button>
        </div>
      </div>
    </div>
  );
}
