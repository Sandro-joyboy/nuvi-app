"use client";

// Aviso para quem não tem plano nem teste ativo. Bloqueia as ações (criar campanhas, aceitar,
// aprovar, pagar): sem teste ativo nem plano, só segue depois de começar o teste.
import { useSyncExternalStore } from "react";
import { userKey } from "@/app/components/account-storage";
import { hasAccess } from "./trial";

export const PROMPT_EVERY_MS = 2 * 60_000;

/** `run` é a ação à espera; null quando o aviso veio do temporizador. */
export interface PlanPrompt {
  run: (() => void) | null;
}

const KEY = "nuvi-plan-prompt";
let prompt: PlanPrompt | null = null;
let gates = 0;
let memory = 0; // se o browser não deixar usar o sessionStorage
const listeners = new Set<() => void>();

function set(next: PlanPrompt | null) {
  prompt = next;
  listeners.forEach((l) => l());
}

function subscribe(cb: () => void) {
  listeners.add(cb);
  return () => {
    listeners.delete(cb);
  };
}

export const usePlanPrompt = () => useSyncExternalStore(subscribe, () => prompt, () => null);

/** Regista o componente que mostra o aviso. Sem ele, as ações seguem logo. */
export function mountGate() {
  gates++;
  return () => {
    gates--;
    if (gates === 0 && prompt) set(null);
  };
}

/** Recomeça a contagem dos 2 minutos. */
export function restartTimer() {
  memory = Date.now();
  try {
    sessionStorage.setItem(userKey(KEY), String(memory));
  } catch {
    /* fica só em memória */
  }
}

/** Passaram 2 minutos? Guardado por separador: mudar de página ou recarregar não recomeça. */
export function promptDue(): boolean {
  let last = memory;
  try {
    last = Number(sessionStorage.getItem(userKey(KEY))) || 0;
  } catch {
    /* usa a memória */
  }
  if (last <= 0 || last > Date.now()) {
    restartTimer();
    return false;
  }
  return Date.now() - last >= PROMPT_EVERY_MS;
}

export function openTimedPrompt() {
  if (!prompt && !hasAccess()) set({ run: null });
}

/** Fecha o aviso e recomeça a contagem. */
export function closePrompt() {
  restartTimer();
  set(null);
}

/** Com plano ou teste ativo faz logo a ação; sem eles, mostra primeiro o aviso. */
export function requirePlan(run: () => void) {
  if (gates === 0 || hasAccess()) run();
  else set({ run });
}
