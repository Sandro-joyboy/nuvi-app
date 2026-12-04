"use client";

// Teste de 1 dia (localStorage até existirem contas e planos no servidor).
import { useSyncExternalStore } from "react";
import { userKey } from "@/app/components/account-storage";
import { USER, markDirty } from "@/app/components/sync/dirty";
import { api } from "@/app/components/sync/api";

const KEY = "nuvi-trial-start";
/** "vitalicio" ou "pro:<fim em ms>". Vem do servidor, que é quem decide; aqui só muda o que se mostra. */
const PLAN_KEY = "nuvi-plan";
const EVENT = "nuvi-trial-change";
const TRIAL_MIN = 24 * 60;
const AVAILABLE = -1;

const PLAN = -2;

/** Fim do plano em ms: Infinity no vitalício, 0 sem plano. */
function planEnd(): number {
  try {
    const raw = localStorage.getItem(userKey(PLAN_KEY)) ?? "";
    if (raw === "vitalicio") return Infinity;
    const end = raw.startsWith("pro:") ? Number(raw.slice(4)) : 0;
    return Number.isFinite(end) ? end : 0;
  } catch {
    return 0;
  }
}

/** Qual plano está ativo (para o texto): null se nenhum. */
function readPlan(): "vitalicio" | "pro" | null {
  const end = planEnd();
  return end === Infinity ? "vitalicio" : end > Date.now() ? "pro" : null;
}
const DAY_FMT = new Intl.DateTimeFormat("pt-PT", { day: "numeric", month: "short", year: "numeric" });

/** Minutos que faltam: -2 = tem plano, -1 = por começar, 0 = terminado. Primitivo, para o snapshot ser estável. */
function readMinutesLeft(): number {
  try {
    if (planEnd() > Date.now()) return PLAN;
    const raw = localStorage.getItem(userKey(KEY));
    if (!raw) return AVAILABLE;
    const start = Number(raw);
    if (!Number.isFinite(start)) return AVAILABLE;
    return Math.min(TRIAL_MIN, Math.max(0, Math.ceil(TRIAL_MIN - (Date.now() - start) / 60_000)));
  } catch {
    return AVAILABLE;
  }
}

/** Há acesso ativo? O plano ou o teste a decorrer. */
export const hasAccess = () => {
  const min = readMinutesLeft();
  return min === PLAN || min > 0;
};

function subscribe(cb: () => void) {
  const timer = setInterval(cb, 30_000); // a contagem avança sozinha
  window.addEventListener("storage", cb);
  window.addEventListener(EVENT, cb);
  return () => {
    clearInterval(timer);
    window.removeEventListener("storage", cb);
    window.removeEventListener(EVENT, cb);
  };
}

/** Começa o teste uma única vez. Devolve false se o browser não deixar guardar. */
export function startTrial(): boolean {
  try {
    if (!localStorage.getItem(userKey(KEY))) {
      localStorage.setItem(userKey(KEY), String(Date.now()));
      markDirty("trial", USER); // o servidor guarda sempre o primeiro início
    }
  } catch {
    return false;
  }
  window.dispatchEvent(new Event(EVENT));
  return true;
}

/**
 * Envia já o início do teste ao servidor, que é quem decide se as ações passam.
 * A ação que pediu o teste só segue depois disto (senão chegava antes e era recusada).
 */
export async function syncTrial(): Promise<void> {
  let startedAt = 0;
  try {
    startedAt = Number(localStorage.getItem(userKey(KEY))) || 0;
  } catch {
    return;
  }
  if (startedAt > 0) await api("PUT", "/api/brand/trial", { startedAt });
}

export interface Trial {
  /** "plan" = Nuvi Pro dentro do prazo ou acesso vitalício: sem teste, sem avisos. */
  status: "plan" | "available" | "active" | "ended";
  /** Que plano, quando status = "plan". */
  plan: "pro" | "vitalicio" | null;
  /** Até quando vale o Pro, ex.: "4 jan. 2027". */
  until: string;
  /** Tempo que falta, ex.: "23 h" ou "40 min". */
  left: string;
  /** Percentagem do dia que ainda falta. */
  pct: number;
  /** Nome curto do plano, para o menu. */
  planLabel: string;
}

export function useTrial(): Trial {
  const min = useSyncExternalStore(subscribe, readMinutesLeft, () => AVAILABLE);
  const plan = useSyncExternalStore(subscribe, readPlan, () => null);
  const end = useSyncExternalStore(subscribe, planEnd, () => 0);
  const status = min === PLAN ? "plan" : min === AVAILABLE ? "available" : min === 0 ? "ended" : "active";
  const left = min > 60 ? `${Math.ceil(min / 60)} h` : `${Math.max(0, min)} min`;
  return {
    status,
    plan: status === "plan" ? plan : null,
    until: plan === "pro" && Number.isFinite(end) ? DAY_FMT.format(end) : "",
    left,
    pct: status === "active" ? (min / TRIAL_MIN) * 100 : 0,
    planLabel: status === "plan" ? (plan === "vitalicio" ? "Vitalício" : "Nuvi Pro") : status === "active" ? "Em teste" : "Sem plano",
  };
}
