"use client";

// Teste de 1 dia (localStorage até existirem contas e planos no servidor).
import { useSyncExternalStore } from "react";
import { userKey } from "@/app/components/account-storage";
import { USER, markDirty } from "@/app/components/sync/dirty";

const KEY = "nuvi-trial-start";
const EVENT = "nuvi-trial-change";
const TRIAL_MIN = 24 * 60;
const AVAILABLE = -1;

/** Minutos que faltam: -1 = por começar, 0 = terminado. Primitivo, para o snapshot ser estável. */
function readMinutesLeft(): number {
  try {
    const raw = localStorage.getItem(userKey(KEY));
    if (!raw) return AVAILABLE;
    const start = Number(raw);
    if (!Number.isFinite(start)) return AVAILABLE;
    return Math.min(TRIAL_MIN, Math.max(0, Math.ceil(TRIAL_MIN - (Date.now() - start) / 60_000)));
  } catch {
    return AVAILABLE;
  }
}

/** Há acesso ativo? Hoje só o teste; quando houver planos pagos, juntam-se aqui. */
export const hasAccess = () => readMinutesLeft() > 0;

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

export interface Trial {
  status: "available" | "active" | "ended";
  /** Tempo que falta, ex.: "23 h" ou "40 min". */
  left: string;
  /** Percentagem do dia que ainda falta. */
  pct: number;
  /** Nome curto do plano, para o menu. */
  planLabel: string;
}

export function useTrial(): Trial {
  const min = useSyncExternalStore(subscribe, readMinutesLeft, () => AVAILABLE);
  const status = min === AVAILABLE ? "available" : min === 0 ? "ended" : "active";
  const left = min > 60 ? `${Math.ceil(min / 60)} h` : `${Math.max(0, min)} min`;
  return {
    status,
    left,
    pct: status === "active" ? (min / TRIAL_MIN) * 100 : 0,
    planLabel: status === "active" ? "Em teste" : "Sem plano",
  };
}
