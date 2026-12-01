import { query } from "./db";
import { keyedHash } from "./secret";

interface Rule {
  key: string;
  max: number;
  windowMs: number;
}

/**
 * Gasta uma utilização em todas as regras, ou em nenhuma se alguma já estiver no limite.
 * Devolve quantos segundos falta esperar (0 = pode avançar). É a base de dados que decide,
 * por isso vale para todos os servidores e dois pedidos nunca gastam a mesma vaga.
 */
export async function takeLimit(rules: Rule[]): Promise<number> {
  const { rows } = await query<{ wait: number }>("select nuvi.take_limit($1::text[], $2::int[], $3::bigint[]) as wait", [
    rules.map((r) => keyedHash("limit", r.key)),
    rules.map((r) => r.max),
    rules.map((r) => r.windowMs),
  ]);
  return rows[0].wait;
}

/** Apaga o que expirou, em cerca de 1 em cada 50 chamadas. */
export async function cleanupSometimes() {
  if (Math.random() >= 0.02) return;
  await query("select nuvi.cleanup()").catch(() => console.error("[Nuvi] Limpeza da base de dados falhou."));
}
