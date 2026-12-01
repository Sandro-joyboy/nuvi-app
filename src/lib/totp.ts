import crypto from "crypto";

// Códigos das apps autenticadoras (RFC 6238): 6 dígitos, SHA-1, um novo a cada 30 segundos.
// São os valores que o Google Authenticator e as outras apps usam.

const STEP_S = 30;
const ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";

/** Base32, o formato em que as apps recebem a chave. */
export function base32(bytes: Uint8Array): string {
  let out = "";
  let value = 0;
  let bits = 0;
  for (const byte of bytes) {
    value = (value << 8) | byte;
    bits += 8;
    while (bits >= 5) {
      out += ALPHABET[(value >>> (bits - 5)) & 31];
      bits -= 5;
    }
    value &= (1 << bits) - 1;
  }
  return bits > 0 ? out + ALPHABET[(value << (5 - bits)) & 31] : out;
}

export const stepAt = (ms: number) => Math.floor(ms / 1000 / STEP_S);

export function totp(key: Buffer, step: number): string {
  const counter = Buffer.alloc(8);
  counter.writeBigUInt64BE(BigInt(step));
  const mac = crypto.createHmac("sha1", key).update(counter).digest();
  const offset = mac[mac.length - 1] & 15;
  return String((mac.readUInt32BE(offset) & 0x7fffffff) % 1_000_000).padStart(6, "0");
}

/**
 * A que intervalo pertence este código; null se estiver errado.
 * Aceita também o anterior e o seguinte, porque o relógio do telemóvel pode estar um pouco fora.
 */
export function matchStep(key: Buffer, code: string, now = Date.now()): number | null {
  if (!/^\d{6}$/.test(code)) return null;
  const current = stepAt(now);
  let found: number | null = null;
  for (const step of [current - 1, current, current + 1]) {
    if (crypto.timingSafeEqual(Buffer.from(totp(key, step)), Buffer.from(code))) found = step;
  }
  return found;
}
