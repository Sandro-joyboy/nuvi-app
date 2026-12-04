"use client";

import { useEffect, useRef, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { HugeiconsIcon } from "@hugeicons/react";
import { SquareLock02Icon } from "@hugeicons/core-free-icons";
import {
  closePrompt,
  mountGate,
  openTimedPrompt,
  promptDue,
  requirePlan,
  restartTimer,
  usePlanPrompt,
  type PlanPrompt,
} from "./plan-gate";
import { hasAccess, startTrial, syncTrial, useTrial } from "./trial";
import { useDialog } from "./useDialog";

/** Depois da última tecla, espera isto antes de mostrar o aviso. */
const TYPING_MS = 5_000;
const CREATE = 'a[href^="/campanhas/nova"]';

/** Mostra o aviso de 2 em 2 minutos e antes das ações, enquanto não houver plano nem teste. */
export default function PlanGate() {
  const prompt = usePlanPrompt();
  const pathname = usePathname();
  const router = useRouter();

  useEffect(() => mountGate(), []);

  useEffect(() => {
    let lastKey = 0;
    const onKey = () => {
      lastKey = Date.now();
    };
    const tick = () => {
      if (hasAccess()) return restartTimer();
      if (!promptDue() || document.visibilityState !== "visible") return;
      // Em Definições está o plano: aí não interrompe. Espera também por outros modais e por quem escreve.
      if (pathname === "/painel/definicoes" || Date.now() - lastKey < TYPING_MS) return;
      if (document.querySelector('[role="dialog"], [role="alertdialog"]')) return;
      openTimedPrompt();
    };
    const timer = setInterval(tick, 1_000);
    document.addEventListener("keydown", onKey, true);
    return () => {
      clearInterval(timer);
      document.removeEventListener("keydown", onKey, true);
    };
  }, [pathname]);

  // Todas as ligações para criar ou editar campanhas, sem repetir isto em cada botão.
  useEffect(() => {
    let replaying = false;
    const onClick = (e: MouseEvent) => {
      if (replaying || hasAccess() || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const link = (e.target as Element | null)?.closest?.<HTMLAnchorElement>(CREATE);
      if (!link) return;
      e.preventDefault();
      e.stopPropagation();
      const href = link.getAttribute("href")!;
      requirePlan(() => {
        if (!link.isConnected) return router.push(href);
        // Repete o clique, para também correr o onClick da própria ligação.
        replaying = true;
        link.click();
        replaying = false;
      });
    };
    document.addEventListener("click", onClick, true);
    return () => document.removeEventListener("click", onClick, true);
  }, [router]);

  return prompt ? <PlanDialog prompt={prompt} /> : null;
}

function PlanDialog({ prompt }: { prompt: PlanPrompt }) {
  const ref = useRef<HTMLDivElement>(null);
  const router = useRouter();
  const trial = useTrial();
  const [failed, setFailed] = useState(false);
  const [starting, setStarting] = useState(false);
  useDialog(true, closePrompt, ref);
  const ended = trial.status === "ended";

  const proceed = () => {
    closePrompt();
    // Só depois de este modal sair: a ação pode abrir outro, que precisa do foco.
    if (prompt.run) setTimeout(prompt.run, 0);
  };
  const primary = () => {
    if (ended) {
      closePrompt();
      return router.push("/painel/definicoes#plano");
    }
    if (!startTrial()) return setFailed(true);
    if (starting) return;
    setStarting(true);
    // O servidor tem de saber do teste antes de a ação lhe chegar.
    void syncTrial().then(() => {
      setStarting(false);
      proceed();
    });
  };

  return (
    <div
      className="nuvi-ui fixed inset-0 z-[80] flex items-center justify-center bg-(--nv-scrim) p-4 backdrop-blur-[3px]"
      onPointerDown={(e) => e.target === e.currentTarget && closePrompt()}
    >
      <div
        ref={ref}
        role="dialog"
        aria-modal="true"
        aria-labelledby="plan-title"
        aria-describedby="plan-body"
        className="nuvi-step sq flex w-full max-w-[400px] flex-col items-center rounded-[28px] bg-(--nv-glass-strong) p-6 text-center text-(--nv-text) shadow-[0_0_0_0.5px_var(--nv-line),0_30px_80px_-20px_var(--nv-shadow)]"
      >
        <span aria-hidden className="flex h-12 w-12 items-center justify-center rounded-full bg-(--nv-accent-soft) text-[#4EA7EB]">
          <HugeiconsIcon icon={SquareLock02Icon} size={22} strokeWidth={1.8} />
        </span>
        <h2 id="plan-title" className="mt-4 text-[22px] leading-tight font-bold tracking-[-0.025em]">
          {ended ? "O teu teste terminou" : "Ainda não tens um plano"}
        </h2>
        <p id="plan-body" className="mt-1.5 max-w-[300px] text-[14px] leading-relaxed text-(--nv-text-2)">
          {ended
            ? "Para continuares a criar campanhas, aceitar criadores e aprovar vídeos, precisas de um plano."
            : "Para fazer isto, começa o teste grátis de 1 dia. Sem cartão e sem cobrança no fim."}
        </p>
        {failed && (
          <p role="alert" className="mt-3 text-[13px] font-medium text-[#D70015] dark:text-[#FF6961]">
            O browser não deixou guardar o teste. Desativa a navegação privada e tenta de novo.
          </p>
        )}
        <button type="button" onClick={primary} disabled={starting} className="nuvi-btn-sm sq mt-6 w-full !h-11 disabled:opacity-70">
          {ended ? "Ativar o Nuvi Pro" : starting ? "A começar o teste…" : "Começar teste grátis"}
        </button>
        {/* Sem plano nem teste, a ação não avança: este botão só fecha o aviso. */}
        <button
          type="button"
          onClick={closePrompt}
          className="mt-1.5 h-11 w-full cursor-pointer rounded-full text-[14px] font-semibold text-(--nv-text-2) hover:bg-(--nv-fill)"
        >
          Agora não
        </button>
      </div>
    </div>
  );
}
