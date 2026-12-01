import crypto from "crypto";
import type { NextResponse } from "next/server";
import { ACCOUNT_COOKIE } from "./account-cookie";
import { sharedMap } from "./memory";
import { getOtpSecret } from "./otp";
import { isRole, type Role } from "./routes";

// Sessão sem base de dados: um cookie httpOnly assinado com HMAC.
// Usa SESSION_SECRET se existir; senão deriva da OTP_SECRET (com separação
// de domínio, para um valor nunca servir para as duas coisas).

export const SESSION_COOKIE = "nuvi_session";
export const GOOGLE_STATE_COOKIE = "nuvi_google_state";
export const SESSION_TTL_S = 7 * 24 * 60 * 60; // 7 dias

export interface Session {
  /** Identifica esta sessão, para a poder terminar. */
  id: string;
  email: string;
  /** Escolhido ao entrar: o mesmo e-mail pode ter uma conta de marca e outra de criador. */
  role: Role;
  name?: string;
  picture?: string;
  provider: "email" | "google";
  exp: number;
}

function secret(): string {
  const own = process.env.SESSION_SECRET?.trim();
  if (own && own.length >= 32) return own;
  return `session:${getOtpSecret()}`;
}

/** Assina com a chave das sessões. Quem usar isto para outra coisa tem de juntar um prefixo próprio. */
export const sign = (data: string) => crypto.createHmac("sha256", secret()).update(data).digest("base64url");

const revoked = () => sharedMap<number>("revoked-sessions");

function createSessionToken(s: Omit<Session, "exp" | "id">): string {
  const payload: Session = { ...s, id: crypto.randomBytes(16).toString("base64url"), exp: Date.now() + SESSION_TTL_S * 1000 };
  const encoded = Buffer.from(JSON.stringify(payload)).toString("base64url");
  return `${encoded}.${sign(encoded)}`;
}

export function readSessionToken(token: string | undefined | null): Session | null {
  if (!token) return null;
  try {
    const parts = token.split(".");
    if (parts.length !== 2) return null;
    const [encoded, sig] = parts;
    const a = Buffer.from(sig);
    const b = Buffer.from(sign(encoded));
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
    const s = JSON.parse(Buffer.from(encoded, "base64url").toString("utf8")) as Session;
    if (typeof s.email !== "string" || typeof s.id !== "string" || typeof s.exp !== "number" || !isRole(s.role)) return null;
    if (Date.now() > s.exp || revoked().has(s.id)) return null;
    return s;
  } catch {
    return null;
  }
}

/* ---------------- Cookies ---------------- */

const cookieOptions = {
  secure: process.env.NODE_ENV === "production",
  sameSite: "lax" as const,
  path: "/",
  maxAge: SESSION_TTL_S,
};

/**
 * Separa os dados que ainda ficam no browser por conta. Não dá acesso a nada no servidor.
 * Não depende das chaves: se mudasse com elas, a marca deixava de encontrar as suas campanhas.
 */
export const accountIdOf = (s: Pick<Session, "email" | "role">) =>
  crypto.createHash("sha256").update(`${s.role}:${s.email}`).digest("hex").slice(0, 24);

export function setAccountCookie(res: NextResponse, s: Pick<Session, "email" | "role">) {
  res.cookies.set(ACCOUNT_COOKIE, accountIdOf(s), { ...cookieOptions, httpOnly: false });
}

export function startSession(res: NextResponse, s: Omit<Session, "exp" | "id">) {
  res.cookies.set(SESSION_COOKIE, createSessionToken(s), { ...cookieOptions, httpOnly: true });
  setAccountCookie(res, s);
}

/** Apaga os cookies e deixa de aceitar esta sessão, mesmo que alguém tenha copiado o cookie. */
export function endSession(res: NextResponse, token: string | undefined) {
  const s = readSessionToken(token);
  if (s) {
    const list = revoked();
    const now = Date.now();
    for (const [id, exp] of list) if (exp <= now) list.delete(id);
    list.set(s.id, s.exp);
  }
  res.cookies.delete({ name: SESSION_COOKIE, path: "/" });
  res.cookies.delete({ name: ACCOUNT_COOKIE, path: "/" });
}
