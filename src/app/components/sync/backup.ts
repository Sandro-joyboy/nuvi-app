"use client";

import { currentAccount } from "@/app/components/account-storage";

// Cópia dos dados originais desta conta, feita uma única vez, antes da primeira sincronização.
// Fica no IndexedDB, que tem muito mais espaço do que o localStorage, e nunca é substituída.

const DB = "nuvi-copia";
const STORE = "originais";

const done = <T>(r: IDBRequest<T>) =>
  new Promise<T>((resolve, reject) => {
    r.onsuccess = () => resolve(r.result);
    r.onerror = () => reject(r.error);
  });

function open(): Promise<IDBDatabase> {
  const r = indexedDB.open(DB, 1);
  r.onupgradeneeded = () => r.result.createObjectStore(STORE);
  return done(r);
}

/** Devolve true só depois de ler a cópia e confirmar que está completa. */
export async function backupOnce(): Promise<boolean> {
  const account = currentAccount();
  if (!account) return false;
  let db: IDBDatabase | undefined;
  try {
    db = await open();
    const read = () => done(db!.transaction(STORE).objectStore(STORE).get(account)) as Promise<{ data: Record<string, string> } | undefined>;
    if (await read()) return true;

    const data: Record<string, string> = {};
    for (const key of Object.keys(localStorage)) {
      if (key.startsWith("nuvi-") && key.includes(`:${account}`)) data[key] = localStorage.getItem(key) ?? "";
    }
    const tx = db.transaction(STORE, "readwrite", { durability: "strict" });
    tx.objectStore(STORE).add({ at: new Date().toISOString(), data }, account);
    await new Promise<void>((resolve, reject) => {
      tx.oncomplete = () => resolve();
      tx.onerror = tx.onabort = () => reject(tx.error);
    });
    const saved = await read();
    return !!saved && Object.entries(data).every(([k, v]) => saved.data[k] === v);
  } catch {
    return false;
  } finally {
    db?.close();
  }
}
