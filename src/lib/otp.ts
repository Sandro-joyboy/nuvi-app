import crypto from "crypto";
import { query } from "./db";
import { keyedHash } from "./secret";

export const OTP_COOKIE_NAME = "nuvi_otp_token";
export const OTP_TTL_MS = 10 * 60 * 1000; // 10 minutos
export const OTP_MAX_ATTEMPTS = 5;

// O browser só recebe um identificador aleatório. A base de dados só guarda hashes.
const hashId = (id: string) => keyedHash("otp-id", id);
const hashCode = (id: string, code: string) => keyedHash("otp", `${id}:${code}`);

/** Cria um código para este e-mail. `id` vai para o cookie e `code` para o e-mail. */
export async function createChallenge(email: string): Promise<{ id: string; code: string }> {
  const id = crypto.randomBytes(32).toString("base64url");
  const code = crypto.randomInt(100000, 1000000).toString();
  await query(
    `insert into nuvi.login_codes (id_hash, email, code_hash, expires_at)
     values ($1, $2, $3, now() + $4 * interval '1 millisecond')`,
    [hashId(id), email, hashCode(id, code), OTP_TTL_MS]
  );
  return { id, code };
}

/** Deixa de aceitar este código. Devolve true se foi este pedido que o apagou. */
export async function dropChallenge(id: string | undefined): Promise<boolean> {
  if (!id) return false;
  const { rowCount } = await query("delete from nuvi.login_codes where id_hash = $1", [hashId(id)]);
  return rowCount === 1;
}

/** Confirma o código: até 5 tentativas e só uma utilização, mesmo com pedidos em paralelo. */
export async function verifyChallenge(
  id: string | undefined,
  email: string,
  code: string
): Promise<{ valid: true } | { valid: false; reason: string }> {
  const gone = { valid: false, reason: "Este código já não é válido. Pede um novo." } as const;
  if (!id) return gone;

  // Conta a tentativa antes de comparar. A base de dados nunca deixa passar da 5.ª.
  const { rows } = await query<{ email: string; code_hash: string; attempts: number }>(
    `update nuvi.login_codes set attempts = attempts + 1
     where id_hash = $1 and attempts < $2 and expires_at > now()
     returning email, code_hash, attempts`,
    [hashId(id), OTP_MAX_ATTEMPTS]
  );
  const c = rows[0];
  if (!c) return gone;

  const a = Buffer.from(c.code_hash);
  const b = Buffer.from(hashCode(id, code));
  if (c.email === email && a.length === b.length && crypto.timingSafeEqual(a, b)) {
    // Só um pedido consegue apagar a linha, e só esse entra.
    return (await dropChallenge(id)) ? { valid: true } : gone;
  }
  if (c.attempts >= OTP_MAX_ATTEMPTS) {
    return { valid: false, reason: "Demasiadas tentativas. Pede um novo código." };
  }
  return { valid: false, reason: "Código incorreto. Confirma e tenta de novo." };
}
