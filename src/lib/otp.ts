import crypto from "crypto";
import { sharedMap } from "./memory";

// Chave só para desenvolvimento local. Nunca é usada em produção.
const DEV_FALLBACK_SECRET = "nuvi-dev-otp-secret-change-in-production";
const PLACEHOLDER_SECRETS = new Set([
  DEV_FALLBACK_SECRET,
  "troque-por-uma-chave-secreta-segura", // valor do .env.example
]);
const MIN_SECRET_LENGTH = 32;

/**
 * Lida no momento do uso (não no import) para não partir o `next build`.
 * Em produção exige OTP_SECRET real: sem ela, qualquer pessoa com a chave
 * pública do repositório poderia forjar sessões válidas.
 */
export function getOtpSecret(): string {
  const secret = process.env.OTP_SECRET?.trim();
  if (process.env.NODE_ENV !== "production") {
    return secret || DEV_FALLBACK_SECRET;
  }
  if (!secret || PLACEHOLDER_SECRETS.has(secret) || secret.length < MIN_SECRET_LENGTH) {
    throw new Error(
      `OTP_SECRET em falta ou inválida. Define uma chave aleatória com pelo menos ${MIN_SECRET_LENGTH} caracteres (ex.: openssl rand -base64 48).`
    );
  }
  return secret;
}

export const OTP_COOKIE_NAME = "nuvi_otp_token";
export const OTP_TTL_MS = 10 * 60 * 1000; // 10 minutos
export const OTP_MAX_ATTEMPTS = 5;

interface Challenge {
  email: string;
  codeHash: Buffer;
  exp: number;
  attempts: number;
}

// O código fica no servidor e o browser só recebe um identificador aleatório.
// Antes ia assinado no cookie e, assim, não se podiam contar tentativas nem gastar o código.
const challenges = () => sharedMap<Challenge>("otp");

const hashCode = (id: string, code: string) =>
  crypto.createHmac("sha256", getOtpSecret()).update(`otp:${id}:${code}`).digest();

/** Cria um código para este e-mail. `id` vai para o cookie e `code` para o e-mail. */
export function createChallenge(email: string): { id: string; code: string } {
  const store = challenges();
  const now = Date.now();
  for (const [k, c] of store) if (c.exp <= now) store.delete(k);

  const id = crypto.randomBytes(32).toString("base64url");
  const code = crypto.randomInt(100000, 1000000).toString();
  store.set(id, { email, codeHash: hashCode(id, code), exp: now + OTP_TTL_MS, attempts: 0 });
  return { id, code };
}

export const dropChallenge = (id: string | undefined) => void (id && challenges().delete(id));

/**
 * Confirma o código: até 5 tentativas e só uma utilização.
 * É síncrono de propósito: com pedidos em paralelo, só um consegue usar o código.
 */
export function verifyChallenge(id: string | undefined, email: string, code: string): { valid: true } | { valid: false; reason: string } {
  const store = challenges();
  const c = id ? store.get(id) : undefined;
  if (!id || !c || c.exp <= Date.now()) {
    dropChallenge(id);
    return { valid: false, reason: "Este código já não é válido. Pede um novo." };
  }
  c.attempts++;
  if (c.email === email && crypto.timingSafeEqual(c.codeHash, hashCode(id, code))) {
    store.delete(id);
    return { valid: true };
  }
  if (c.attempts >= OTP_MAX_ATTEMPTS) {
    store.delete(id);
    return { valid: false, reason: "Demasiadas tentativas. Pede um novo código." };
  }
  return { valid: false, reason: "Código incorreto. Confirma e tenta de novo." };
}
