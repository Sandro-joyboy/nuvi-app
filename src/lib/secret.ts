import "server-only";
import crypto from "crypto";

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

/** Hash com chave: quem ler a base de dados não consegue descobrir o valor original. `use` separa os fins. */
export const keyedHash = (use: string, value: string) =>
  crypto.createHmac("sha256", getOtpSecret()).update(`${use}:${value}`).digest("base64url");
