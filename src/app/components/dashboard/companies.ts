"use client";

// Empresas da mesma conta, guardadas no browser e enviadas para o servidor.
// A principal não tem id: continua com as chaves que já usava.
import { COMPANIES_KEY, COMPANY_KEY, activeCompany, companyKey, readCompanies, userKey, type Company } from "@/app/components/account-storage";
import { markDirty } from "@/app/components/sync/dirty";
import { useCampaign } from "@/app/components/onboarding/campaign";
import { useWorkspaceSettings } from "./settings";

export const MAIN = "";
const NO_NAME = "A tua marca";

/** A empresa aberta (nome e logótipo de Definições → Empresa). O perfil é da pessoa: ver prefs.ts. */
export function useCompany(): { name: string; logo: string | null } {
  const settings = useWorkspaceSettings();
  const campaign = useCampaign();
  return { name: settings.companyName.trim() || campaign?.brandName.trim() || NO_NAME, logo: settings.companyLogo };
}

const parse = (key: string): Record<string, unknown> => {
  try {
    const v: unknown = JSON.parse(localStorage.getItem(key) ?? "{}");
    return v && typeof v === "object" ? (v as Record<string, unknown>) : {};
  } catch {
    return {};
  }
};

/** O mesmo nome que o menu mostra quando essa empresa está aberta. */
function nameOf(id: string, saved = ""): string {
  const names = [
    parse(companyKey("nuvi-workspace-settings", id)).companyName,
    parse(companyKey("nuvi-campaign", id)).brandName,
    saved,
  ];
  return (names.find((n) => typeof n === "string" && n.trim()) as string | undefined) ?? NO_NAME;
}

/** Todas as empresas, com a principal primeiro. */
export const listCompanies = (): (Company & { logo: string | null })[] =>
  [{ id: MAIN, name: "" }, ...readCompanies()].map((c) => {
    const logo = parse(companyKey("nuvi-workspace-settings", c.id)).companyLogo;
    return { id: c.id, name: nameOf(c.id, c.name), logo: typeof logo === "string" ? logo : null };
  });

export const currentCompany = () => activeCompany() ?? MAIN;

/** Abre outra empresa. Recarrega a página: nada da anterior fica em memória. */
export function openCompany(id: string): boolean {
  try {
    if (id === MAIN) localStorage.removeItem(userKey(COMPANY_KEY));
    else localStorage.setItem(userKey(COMPANY_KEY), id);
  } catch {
    return false;
  }
  // eslint-disable-next-line @next/next/no-location-assign-relative-destination
  window.location.assign("/painel");
  return true;
}

/** Cria a empresa e abre-a. Devolve false, sem deixar restos, se o browser não deixar guardar. */
export function addCompany(name: string): boolean {
  const id = Array.from(crypto.getRandomValues(new Uint8Array(8)), (b) => b.toString(16).padStart(2, "0")).join("");
  const before = readCompanies();
  const settings = companyKey("nuvi-workspace-settings", id);
  try {
    // O e-mail é da pessoa: passa para a empresa nova.
    const email = parse(companyKey("nuvi-workspace-settings", currentCompany())).email;
    localStorage.setItem(settings, JSON.stringify({ companyName: name, ...(typeof email === "string" && { email }) }));
    localStorage.setItem(userKey(COMPANIES_KEY), JSON.stringify([...before, { id, name }]));
    markDirty("company", id);
    markDirty("doc/settings", id);
    if (openCompany(id)) return true;
    localStorage.setItem(userKey(COMPANIES_KEY), JSON.stringify(before));
  } catch {
    /* sem espaço ou bloqueado: limpa em baixo */
  }
  localStorage.removeItem(settings);
  return false;
}
