"use client";

// O que mudou neste browser e ainda não chegou ao servidor. Guarda só a indicação
// ("a campanha X mudou"): o envio lê sempre a versão atual, por isso pode repetir-se sem duplicar.
// Cada indicação tem a sua chave, para dois separadores não apagarem as marcas um do outro.
import { activeCompany, currentAccount, userKey } from "@/app/components/account-storage";

/** Dados da pessoa, iguais em todas as empresas. */
export const USER = "*";
export const DIRTY_EVENT = "nuvi-dirty";

export interface Dirty {
  /** Chave no localStorage. */
  key: string;
  company: string;
  kind: string;
  /** Muda a cada alteração: se mudar durante o envio, é preciso enviar outra vez. */
  rev: string;
}

const PREFIX = "nuvi-dirty:";
/** Se o localStorage estiver cheio, as marcas valem até a página fechar. */
const memory = new Map<string, string>();
let memorySeq = 0;

const newRev = () => `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;

/**
 * Regista uma alteração, logo a seguir a guardá-la no browser. `kind` diz o quê, por exemplo
 * "doc/settings" ou "campaign/<id>".
 */
export function markDirty(kind: string, company: string = activeCompany() ?? "") {
  const account = currentAccount();
  if (!account) return;
  const key = `${PREFIX}${account}|${company}|${kind}`;
  const rev = newRev();
  memorySeq++;
  try {
    localStorage.setItem(key, rev);
    memory.delete(key);
  } catch {
    memory.set(key, rev);
  }
  try {
    localStorage.setItem(userKey("nuvi-seq"), rev);
  } catch {
    /* memorySeq chega para este separador */
  }
  window.dispatchEvent(new Event(DIRTY_EVENT));
}

/** Muda a cada alteração, em qualquer separador. */
export function changeSeq(): string {
  let shared = "";
  try {
    shared = localStorage.getItem(userKey("nuvi-seq")) ?? "";
  } catch {
    /* armazenamento indisponível */
  }
  return `${shared}|${memorySeq}`;
}

export function listDirty(): Dirty[] {
  const account = currentAccount();
  if (!account) return [];
  const start = `${PREFIX}${account}|`;
  const found = new Map<string, string>();
  try {
    for (const key of Object.keys(localStorage)) if (key.startsWith(start)) found.set(key, localStorage.getItem(key) ?? "");
  } catch {
    /* armazenamento indisponível */
  }
  for (const [key, rev] of memory) if (key.startsWith(start)) found.set(key, rev);
  return [...found].map(([key, rev]) => {
    const [company, kind] = key.slice(start.length).split("|");
    return { key, rev, company, kind };
  });
}

/** Já foi enviado. Se entretanto mudou outra vez, a marca fica. */
export function clearDirty({ key, rev }: Dirty) {
  if (memory.get(key) === rev) memory.delete(key);
  try {
    if (localStorage.getItem(key) === rev) localStorage.removeItem(key);
  } catch {
    /* armazenamento indisponível */
  }
}
