"use client";

// Contactos que a marca juntou à página Criadores a partir das Mensagens.
// Guardados no browser e enviados para o servidor.
import { useSyncExternalStore } from "react";
import { accountKey } from "@/app/components/account-storage";
import { markDirty } from "@/app/components/sync/dirty";

export interface RosterContact {
  /** Id da conversa de onde veio. */
  id: string;
  name: string;
  /** Com "@". */
  handle: string;
}

const KEY = "nuvi-roster";
const EVENT = "nuvi-roster-change";
const EMPTY: RosterContact[] = [];

const isContact = (v: unknown): v is RosterContact => {
  const c = v as Partial<RosterContact> | null;
  return typeof c?.id === "string" && typeof c.name === "string" && typeof c.handle === "string";
};

let cacheRaw: string | null = null;
let cache = EMPTY;

function read(): RosterContact[] {
  try {
    const raw = localStorage.getItem(accountKey(KEY));
    if (raw !== cacheRaw) {
      cacheRaw = raw;
      const parsed: unknown = JSON.parse(raw ?? "[]");
      cache = Array.isArray(parsed) ? parsed.filter(isContact) : EMPTY;
    }
  } catch {
    cache = EMPTY;
  }
  return cache;
}

/** Devolve false se o browser não deixar guardar. */
function write(list: RosterContact[]): boolean {
  try {
    localStorage.setItem(accountKey(KEY), JSON.stringify(list));
  } catch {
    return false;
  }
  window.dispatchEvent(new Event(EVENT));
  return true;
}

function subscribe(cb: () => void) {
  window.addEventListener("storage", cb);
  window.addEventListener(EVENT, cb);
  return () => {
    window.removeEventListener("storage", cb);
    window.removeEventListener(EVENT, cb);
  };
}

export const useRoster = () => useSyncExternalStore(subscribe, read, () => EMPTY);

export function addToRoster(contacts: RosterContact[]): boolean {
  const known = new Set(read().map((c) => c.handle));
  const added = contacts.filter((c) => !known.has(c.handle));
  const ok = write([...read(), ...added]);
  if (ok) added.forEach((c) => markDirty(`contact/${c.id}`));
  return ok;
}

export function removeFromRoster(id: string): boolean {
  const ok = write(read().filter((c) => c.id !== id));
  if (ok) markDirty(`contact/${id}`);
  return ok;
}
