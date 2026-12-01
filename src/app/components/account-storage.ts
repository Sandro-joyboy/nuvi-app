"use client";

// Dados que ainda ficam no browser, separados por conta: quem entra a seguir no mesmo
// browser não vê as campanhas, mensagens e definições da conta anterior.
//
// Isto separa as contas dentro da Nuvi, mas não protege os dados de quem controla o
// computador. Para isso, têm de passar para o servidor.
import { ACCOUNT_COOKIE } from "@/lib/account-cookie";

/** Guardados sem conta, antes desta separação. */
const OLD_KEYS = [
  "nuvi-campaign",
  "nuvi-campaign-draft",
  "nuvi-campaigns",
  "nuvi-campaign-builder-draft",
  "nuvi-messages",
  "nuvi-profile",
  "nuvi-workspace-settings",
  "nuvi-trial-start",
];

function readAccount(): string | null {
  const found = document.cookie.split("; ").find((c) => c.startsWith(`${ACCOUNT_COOKIE}=`));
  return found?.slice(ACCOUNT_COOKIE.length + 1) || null;
}

/** undefined = ainda não lida. Não muda até a página recarregar (ver `watch`). */
let account: string | null | undefined;

/**
 * Passa os dados antigos para a primeira conta de marca que abrir o painel.
 * Apaga antes de copiar (as capas podem ocupar quase todo o espaço) e, se a cópia falhar, repõe.
 */
function adoptOldData(id: string) {
  for (const key of OLD_KEYS) {
    const value = localStorage.getItem(key);
    if (value === null) continue;
    const scoped = `${key}:${id}`;
    if (localStorage.getItem(scoped) !== null) continue;
    localStorage.removeItem(key);
    try {
      localStorage.setItem(scoped, value);
    } catch {
      localStorage.setItem(key, value);
    }
  }
}

/* ---------------- Empresas da conta ---------------- */

export interface Company {
  id: string;
  name: string;
}

export const COMPANIES_KEY = "nuvi-companies";
export const COMPANY_KEY = "nuvi-company";

/** Empresas adicionadas (a principal não entra nesta lista). */
export function readCompanies(): Company[] {
  try {
    const v: unknown = JSON.parse(localStorage.getItem(userKey(COMPANIES_KEY)) ?? "[]");
    return Array.isArray(v) ? v.filter((c) => /^[0-9a-f]{16}$/.test(c?.id) && typeof c.name === "string") : [];
  } catch {
    return [];
  }
}

function readActive(): string | null {
  try {
    const id = localStorage.getItem(userKey(COMPANY_KEY));
    return id && readCompanies().some((c) => c.id === id) ? id : null;
  } catch {
    return null;
  }
}

/** undefined = ainda não lida; null = a principal. Tal como a conta, só muda ao recarregar. */
let company: string | null | undefined;

export const activeCompany = () => (company === undefined ? (company = readActive()) : company);

/** Se a conta ou a empresa mudar (ou sair) noutro separador, esta página recarrega e deixa de mostrar os dados dela. */
function watch() {
  const check = () => {
    if (document.visibilityState === "visible" && (readAccount() !== account || readActive() !== activeCompany())) window.location.reload();
  };
  window.addEventListener("focus", check);
  window.addEventListener("pageshow", check); // voltar atrás depois de sair
  document.addEventListener("visibilitychange", check);
}

/** A conta que este separador tem aberta (não muda até recarregar). */
export function currentAccount(): string | null {
  userKey(""); // lê a conta na primeira vez
  return account ?? null;
}

/** Chave da conta, igual em todas as empresas (ex.: o teste de 1 dia). Só no browser. */
export function userKey(key: string): string {
  if (account === undefined) {
    account = readAccount();
    if (account) {
      try {
        adoptOldData(account);
      } catch {
        /* armazenamento indisponível */
      }
      watch();
    }
  }
  return `${key}:${account ?? "sem-conta"}`;
}

/** Chave de uma empresa. A principal ("") usa a chave da conta, como antes de haver várias. */
export const companyKey = (key: string, id: string) => (id ? `${userKey(key)}:${id}` : userKey(key));

/** Chave da empresa aberta, ex.: "nuvi-campaigns:3f2a…". Só no browser. */
export const accountKey = (key: string) => companyKey(key, activeCompany() ?? "");
