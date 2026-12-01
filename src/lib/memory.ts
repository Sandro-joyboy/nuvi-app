// Estado de segurança em memória: códigos, limites e sessões terminadas.
//
// Vale para UM processo e perde-se ao reiniciar. Com várias instâncias (ou serverless) tem de
// passar para uma base de dados ou Redis: os códigos falham de forma segura (pede-se outro),
// mas os limites de envio e as sessões terminadas deixam de ser partilhados.

const root = globalThis as typeof globalThis & { __nuviSecurity?: Map<string, Map<string, unknown>> };

/** Mapa partilhado entre as rotas e o proxy (cada um tem a sua cópia dos módulos). */
export function sharedMap<T>(name: string): Map<string, T> {
  const all = (root.__nuviSecurity ??= new Map());
  if (!all.has(name)) all.set(name, new Map());
  return all.get(name) as Map<string, T>;
}

/* ---------------- Limites ---------------- */

interface Rule {
  key: string;
  max: number;
  windowMs: number;
}

const MAX_KEYS = 20_000;

/**
 * Gasta uma utilização em todas as regras, ou em nenhuma se alguma já estiver no limite.
 * Devolve quantos segundos falta esperar (0 = pode avançar). É síncrono de propósito:
 * dois pedidos ao mesmo tempo nunca gastam a mesma vaga.
 */
export function takeLimit(rules: Rule[]): number {
  const hits = sharedMap<{ count: number; resetAt: number }>("limits");
  const now = Date.now();
  let waitMs = 0;
  for (const r of rules) {
    const h = hits.get(r.key);
    if (h && h.resetAt > now && h.count >= r.max) waitMs = Math.max(waitMs, h.resetAt - now);
  }
  if (waitMs > 0) return Math.ceil(waitMs / 1000);

  if (hits.size > MAX_KEYS) {
    for (const [k, h] of hits) if (h.resetAt <= now) hits.delete(k);
    // Ainda cheio (ataque com muitos IPs): recusa, em vez de esquecer limites ativos.
    if (hits.size > MAX_KEYS) return 60;
  }
  for (const r of rules) {
    const h = hits.get(r.key);
    if (h && h.resetAt > now) h.count++;
    else hits.set(r.key, { count: 1, resetAt: now + r.windowMs });
  }
  return 0;
}
