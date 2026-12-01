import "server-only";
import crypto from "crypto";
import { query } from "./db";
import { takeLimit } from "./limits";
import { getOtpSecret, keyedHash } from "./secret";
import { base32, matchStep } from "./totp";

/** Tempo para ler o QR e confirmar o primeiro código. */
const SETUP_TTL_S = 15 * 60;
const RECOVERY_CODES = 8;
const MINUTE = 60_000;

/* ---------------- Cifra da chave ---------------- */

// A chave tem de poder ser lida para calcular os códigos, por isso é cifrada em vez de passar por um hash.
// Depende da OTP_SECRET: se ela mudar, ninguém com dois passos ativos consegue entrar.
const cipherKey = () => Buffer.from(crypto.hkdfSync("sha256", getOtpSecret(), "", "nuvi:two-factor", 32));

/** O id da conta faz parte da cifra: a chave de uma conta não serve noutra. */
function encrypt(accountId: string, key: Buffer): string {
  const iv = crypto.randomBytes(12);
  const c = crypto.createCipheriv("aes-256-gcm", cipherKey(), iv).setAAD(Buffer.from(accountId));
  const data = Buffer.concat([c.update(key), c.final()]);
  return [iv, c.getAuthTag(), data].map((b) => b.toString("base64url")).join(".");
}

function decrypt(accountId: string, stored: string): Buffer {
  const [iv, tag, data] = stored.split(".").map((p) => Buffer.from(p, "base64url"));
  const d = crypto.createDecipheriv("aes-256-gcm", cipherKey(), iv, { authTagLength: 16 });
  d.setAAD(Buffer.from(accountId)).setAuthTag(tag);
  return Buffer.concat([d.update(data), d.final()]);
}

/* ---------------- Códigos ---------------- */

/** Sem espaços nem traços: "abcde-fghij" → "ABCDEFGHIJ". */
export const normalizeCode = (v: unknown) =>
  typeof v === "string" && v.length <= 40 ? v.replace(/[\s-]/g, "").toUpperCase() : "";

/** 6 dígitos da app ou 10 caracteres de recuperação. */
export const isSecondCode = (code: string) => /^(\d{6}|[A-Z2-7]{10})$/.test(code);

const hashRecovery = (accountId: string, code: string) => keyedHash("recovery", `${accountId}:${code}`);

function newRecoveryCodes(accountId: string) {
  // 50 bits cada um.
  const raw = Array.from({ length: RECOVERY_CODES }, () => base32(crypto.randomBytes(7)).slice(0, 10));
  return {
    codes: raw.map((c) => `${c.slice(0, 5)}-${c.slice(5)}`),
    hashes: raw.map((c) => hashRecovery(accountId, c)),
  };
}

/**
 * Limite por conta, somando todas as sessões e entradas: no máximo 50 palpites por dia em 1 000 000.
 * Só quem já passou o e-mail ou o Google chega aqui, por isso um desconhecido não bloqueia a conta.
 */
export const limitCodes = (accountId: string) =>
  takeLimit([
    { key: `2fa:${accountId}`, max: 10, windowMs: 15 * MINUTE },
    { key: `2fa-dia:${accountId}`, max: 50, windowMs: 24 * 60 * MINUTE },
  ]);

/** Confirma o código e gasta-o. Com pedidos em paralelo, só um o consegue usar. */
export async function spendCode(accountId: string, code: string): Promise<boolean> {
  if (code.length === 10) {
    const { rowCount } = await query(
      `delete from nuvi.recovery_codes r using nuvi.two_factor t
       where r.account_id = $1 and r.code_hash = $2 and t.account_id = r.account_id and t.enabled_at is not null`,
      [accountId, hashRecovery(accountId, code)]
    );
    return rowCount === 1;
  }
  const { rows } = await query<{ secret: string }>(
    "select secret from nuvi.two_factor where account_id = $1 and enabled_at is not null",
    [accountId]
  );
  const step = rows[0] ? matchStep(decrypt(accountId, rows[0].secret), code) : null;
  if (step === null) return false;
  const { rowCount } = await query(
    `update nuvi.two_factor set last_step = $2
     where account_id = $1 and secret = $3 and enabled_at is not null and last_step < $2`,
    [accountId, step, rows[0].secret]
  );
  return rowCount === 1;
}

/* ---------------- Ativar, desativar e códigos novos ---------------- */

export async function twoFactorStatus(accountId: string) {
  const { rows } = await query<{ left: number }>(
    `select (select count(*)::int from nuvi.recovery_codes r where r.account_id = t.account_id) as left
     from nuvi.two_factor t where t.account_id = $1 and t.enabled_at is not null`,
    [accountId]
  );
  return { enabled: rows.length === 1, recoveryLeft: rows[0]?.left ?? 0 };
}

/** Cria uma chave por confirmar. null se os dois passos já estiverem ativos. */
export async function beginSetup(accountId: string, email: string) {
  const key = crypto.randomBytes(20);
  const { rowCount } = await query(
    `insert into nuvi.two_factor as t (account_id, secret) values ($1, $2)
     on conflict (account_id) do update set secret = excluded.secret, last_step = 0, created_at = now()
     where t.enabled_at is null`,
    [accountId, encrypt(accountId, key)]
  );
  if (rowCount !== 1) return null;
  const secret = base32(key);
  const uri = `otpauth://totp/${encodeURIComponent(`Nuvi:${email}`)}?secret=${secret}&issuer=Nuvi&algorithm=SHA1&digits=6&period=30`;
  return { secret, uri };
}

/**
 * Ativa com o primeiro código certo e termina as outras sessões desta conta, que entraram
 * sem o segundo passo. Tudo numa só instrução. Devolve os códigos de recuperação, ou null.
 */
export async function confirmSetup(accountId: string, sessionHash: string, code: string): Promise<string[] | null> {
  const { rows } = await query<{ secret: string }>(
    `select secret from nuvi.two_factor
     where account_id = $1 and enabled_at is null and created_at > now() - $2 * interval '1 second'`,
    [accountId, SETUP_TTL_S]
  );
  const step = rows[0] ? matchStep(decrypt(accountId, rows[0].secret), code) : null;
  if (step === null) return null;

  const { codes, hashes } = newRecoveryCodes(accountId);
  const done = await query(
    `with enabled as (
       update nuvi.two_factor set enabled_at = now(), last_step = $2
       where account_id = $1 and enabled_at is null and secret = $3
       returning account_id
     ), others as (
       delete from nuvi.sessions s using enabled e where s.account_id = e.account_id and s.id_hash <> $5
     )
     insert into nuvi.recovery_codes (account_id, code_hash)
     select e.account_id, h from enabled e, unnest($4::text[]) as h`,
    [accountId, step, rows[0].secret, hashes, sessionHash]
  );
  return done.rowCount === RECOVERY_CODES ? codes : null;
}

/** Troca todos os códigos de recuperação: os antigos deixam de servir. */
export async function renewRecoveryCodes(accountId: string): Promise<string[] | null> {
  const { codes, hashes } = newRecoveryCodes(accountId);
  const { rowCount } = await query(
    `with old as (delete from nuvi.recovery_codes where account_id = $1)
     insert into nuvi.recovery_codes (account_id, code_hash)
     select t.account_id, h from nuvi.two_factor t, unnest($2::text[]) as h
     where t.account_id = $1 and t.enabled_at is not null`,
    [accountId, hashes]
  );
  return rowCount === RECOVERY_CODES ? codes : null;
}

/** Apaga a chave, os códigos de recuperação e as entradas a meio. */
export const disableTwoFactor = (accountId: string) => query("delete from nuvi.two_factor where account_id = $1", [accountId]);
