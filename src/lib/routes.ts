// Tipos de conta e as áreas de cada um. Usado no servidor (proxy, login) e no browser.

export type Role = "marca" | "criador";

const AREAS: Record<Role, readonly [home: string, ...others: string[]]> = {
  marca: ["/painel", "/campanhas", "/onboarding"],
  criador: ["/criador"],
};

export const isRole = (v: unknown): v is Role => v === "marca" || v === "criador";
export const homeOf = (role: Role) => AREAS[role][0];

const inside = (path: string, area: string) => path === area || path.startsWith(`${area}/`);

/** De que tipo de conta é esta página; null se for pública. */
export function areaOf(path: string): Role | null {
  if (inside(path, "/dashboard")) return "marca"; // endereço antigo do painel
  return (["marca", "criador"] as const).find((role) => AREAS[role].some((a) => inside(path, a))) ?? null;
}

/**
 * Para onde ir depois do login. Só aceita páginas da área da própria conta.
 * O endereço é lido como o browser o lê ("/<tab>/site", "/.//site"…), porque
 * comparar só o início do texto deixa passar endereços de outros sites.
 */
export function safeNext(next: string | null | undefined, role: Role, fallback = homeOf(role)): string {
  if (!next) return fallback;
  try {
    const base = "http://nuvi.invalid";
    const url = new URL(next, base);
    return url.origin === base && areaOf(url.pathname) === role ? url.pathname + url.search : fallback;
  } catch {
    return fallback;
  }
}
