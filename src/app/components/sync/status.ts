"use client";

import { useSyncExternalStore } from "react";

/** Só há estado para mostrar quando algo precisa de atenção. */
export type SyncProblem = "offline" | "rejected" | "signin" | "account" | "backup" | "full";

interface Status {
  problem: SyncProblem | null;
  /** Aviso de uma ação que falhou, ou o motivo da recusa. */
  notice: string;
}

const EMPTY: Status = { problem: null, notice: "" };
let status = EMPTY;
const listeners = new Set<() => void>();

function set(next: Partial<Status>) {
  const merged = { ...status, ...next };
  if (merged.problem === status.problem && merged.notice === status.notice) return;
  status = merged;
  listeners.forEach((l) => l());
}

export const setProblem = (problem: SyncProblem | null) => set({ problem });
export const notify = (notice: string) => set({ notice });

const subscribe = (cb: () => void) => {
  listeners.add(cb);
  return () => void listeners.delete(cb);
};
export const useSyncStatus = () => useSyncExternalStore(subscribe, () => status, () => EMPTY);
