"use client";

// Campanhas criadas pela marca e o rascunho em curso. Ficam no browser e são enviadas para o servidor.
import { useSyncExternalStore } from "react";
import { accountKey } from "@/app/components/account-storage";
import { markDirty } from "@/app/components/sync/dirty";
import { reviveDraft, reviveList, type CampaignForm, type Draft, type SavedCampaign } from "./campaign-model";

export * from "./campaign-model";

/* ---------------- Armazenamento ---------------- */

const LIST_KEY = "nuvi-campaigns";
const DRAFT_KEY = "nuvi-campaign-builder-draft";
const EVENT = "nuvi-campaigns-change";

function parse(raw: string | null): unknown {
  try {
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

/** Leitor com cache: o snapshot só muda quando o texto guardado muda. */
function cached<T>(key: string, revive: (v: unknown) => T) {
  let raw: string | null | undefined;
  let value: T;
  return () => {
    let next: string | null = null;
    try {
      next = localStorage.getItem(accountKey(key));
    } catch {
      /* armazenamento indisponível */
    }
    if (next !== raw) {
      raw = next;
      value = revive(parse(next));
    }
    return value;
  };
}

const readList = cached(LIST_KEY, reviveList);
export const readDraft = cached(DRAFT_KEY, reviveDraft);

/** Devolve false se o browser não deixar guardar. */
function write(key: string, value: unknown): boolean {
  try {
    if (value === null) localStorage.removeItem(accountKey(key));
    else localStorage.setItem(accountKey(key), JSON.stringify(value));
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

const NO_CAMPAIGNS: SavedCampaign[] = [];
export const useCampaigns = () => useSyncExternalStore(subscribe, readList, () => NO_CAMPAIGNS);
export const useDraft = () => useSyncExternalStore(subscribe, readDraft, () => null);

export const findCampaign = (id: string) => readList().find((c) => c.id === id) ?? null;

let draftFailed = false;
/** true se a última gravação do rascunho falhou (ex.: armazenamento cheio). */
export const useDraftFailed = () => useSyncExternalStore(subscribe, () => draftFailed, () => false);

export function saveDraft(form: CampaignForm, step: number) {
  const ok = write(DRAFT_KEY, { form, step, savedAt: new Date().toISOString() } satisfies Draft);
  if (ok) markDirty("doc/draft");
  if (draftFailed === ok) {
    draftFailed = !ok;
    window.dispatchEvent(new Event(EVENT));
  }
}

export function clearDraft() {
  draftFailed = false;
  if (write(DRAFT_KEY, null)) markDirty("doc/draft");
}

/** Devolve o id da campanha nova, ou null se o browser não deixar guardar. */
export function addCampaign(form: CampaignForm): string | null {
  // getRandomValues também existe em http (ex.: testar no telemóvel pela rede local).
  const id = Array.from(crypto.getRandomValues(new Uint8Array(8)), (b) => b.toString(16).padStart(2, "0")).join("");
  const ok = write(LIST_KEY, [{ id, createdAt: new Date().toISOString(), archived: false, form }, ...readList()]);
  if (ok) markDirty(`campaign/${id}`);
  return ok ? id : null;
}

/** Se ficou guardada no browser, falta enviá-la. */
function saved(id: string, ok: boolean): boolean {
  if (ok) markDirty(`campaign/${id}`);
  return ok;
}

/** Apaga de vez. Devolve false se o browser não deixar guardar a alteração. */
export const deleteCampaign = (id: string) => saved(id, write(LIST_KEY, readList().filter((c) => c.id !== id)));

export const updateCampaign = (id: string, patch: Partial<Pick<SavedCampaign, "form" | "archived">>) =>
  saved(id, write(LIST_KEY, readList().map((c) => (c.id === id ? { ...c, ...patch } : c))));
