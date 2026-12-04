import "server-only";
import crypto from "crypto";
import type { NextResponse } from "next/server";
import { ACCOUNT_COOKIE } from "./account-cookie";
import { query } from "./db";
import { isRole, type Role } from "./routes";
import { getOtpSecret, keyedHash } from "./secret";

// O cookie (httpOnly, assinado) diz quem é, e a base de dados diz se a sessão ainda vale.
// - readSessionToken: só o cookie. Serve para escolher páginas, nunca para dar acesso a dados.
// - getSession: confirma na base de dados. É o que as APIs e os dados têm de usar.
// Usa SESSION_SECRET se existir; senão deriva da OTP_SECRET (com separação
// de domínio, para um valor nunca servir para as duas coisas).

export const SESSION_COOKIE = "nuvi_session";
export const GOOGLE_STATE_COOKIE = "nuvi_google_state";
/** 2 dias sem usar a Nuvi. Cada utilização recomeça o prazo (ver `renewSession`). */
export const SESSION_TTL_S = 2 * 24 * 60 * 60;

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

const hashId = (id: string) => keyedHash("session", id);

function createSessionToken(s: Omit<Session, "exp">): string {
  const payload: Session = { ...s, exp: Date.now() + SESSION_TTL_S * 1000 };
  const encoded = Buffer.from(JSON.stringify(payload)).toString("base64url");
  return `${encoded}.${sign(encoded)}`;
}

/** Verificação rápida: assinatura e prazo do cookie. Não sabe se a sessão foi terminada. */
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
    if (Date.now() > s.exp) return null;
    return s;
  } catch {
    return null;
  }
}

export interface AccountSession extends Session {
  /** Id da conta na base de dados: é por ele que se confirma de quem são os dados. */
  accountId: string;
}

interface AccountRow {
  id: string;
  email: string;
  role: Role;
  name: string | null;
  picture: string | null;
}

const toSession = (s: Session, a: AccountRow): AccountSession => ({
  ...s,
  accountId: a.id,
  email: a.email,
  role: a.role,
  name: a.name ?? undefined,
  picture: a.picture ?? undefined,
});

/** A sessão, confirmada na base de dados. Dá erro se a base de dados não responder. */
export async function getSession(token: string | undefined | null): Promise<AccountSession | null> {
  const s = readSessionToken(token);
  if (!s) return null;
  const { rows } = await query<AccountRow>(
    `select a.id, a.email, a.role, a.name, a.picture
     from nuvi.sessions s join nuvi.accounts a on a.id = s.account_id
     where s.id_hash = $1 and s.expires_at > now() and a.blocked_at is null`,
    [hashId(s.id)]
  );
  return rows[0] ? toSession(s, rows[0]) : null;
}

/** Conta bloqueada pela equipa da Nuvi: não volta a entrar. Mensagem para mostrar, ou null. */
export async function blockedLogin(email: string, role: Role): Promise<string | null> {
  const { rows } = await query<{ blocked: boolean }>(
    "select blocked_at is not null as blocked from nuvi.accounts where email = $1 and role = $2",
    [email, role]
  );
  return rows[0]?.blocked ? "Esta conta foi suspensa pela equipa da Nuvi. Se achas que é um engano, escreve para o suporte." : null;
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

export function setSessionCookies(res: NextResponse, s: Omit<Session, "exp">) {
  res.cookies.set(SESSION_COOKIE, createSessionToken(s), { ...cookieOptions, httpOnly: true });
  setAccountCookie(res, s);
}

/* ---------------- Entrar ---------------- */

export const LOGIN_STEP_COOKIE = "nuvi_login_step";
/** Tempo para escrever o código da app autenticadora. */
const LOGIN_STEP_TTL_S = 10 * 60;
const LOGIN_STEP_ATTEMPTS = 5;
const LOGIN_STEP_PATH = "/api/auth";

const newId = () => crypto.randomBytes(32).toString("base64url");
const hashLoginStep = (id: string) => keyedHash("login-step", id);

/** Para terminar as outras sessões da conta, mas não esta. */
export const sessionHash = (s: Session) => hashId(s.id);

interface LoginStart {
  /** Ainda falta o código da app. */
  twoFactor: boolean;
  /** Põe na resposta os cookies da sessão ou, com dois passos, só o da espera. */
  setCookies: (res: NextResponse) => void;
}

/**
 * Chamar só depois de confirmar o e-mail ou o Google. Cria a conta, se for a primeira vez.
 * Sem dois passos, abre a sessão. Com dois passos, não abre nada: guarda só que falta o código
 * da app (ver `finishLogin`). É a mesma instrução que decide e grava, para nunca abrir as duas.
 */
export async function startLogin(s: Omit<Session, "exp" | "id">): Promise<LoginStart> {
  const id = newId();
  const stepId = newId();
  const { rows } = await query<{ two_factor: boolean }>(
    `with account as (
       insert into nuvi.accounts as a (email, role, name, picture) values ($1, $2, $3, $4)
       on conflict (email, role) do update set
         name = coalesce(excluded.name, a.name),
         picture = coalesce(excluded.picture, a.picture),
         last_login_at = case when exists (
           select 1 from nuvi.two_factor t where t.account_id = a.id and t.enabled_at is not null
         ) then a.last_login_at else now() end
       returning id
     ), target as (
       select a.id, exists (
         select 1 from nuvi.two_factor t where t.account_id = a.id and t.enabled_at is not null
       ) as two_factor
       from account a
     ), opened as (
       insert into nuvi.sessions (id_hash, account_id, provider, expires_at)
       select $5, id, $6, now() + $7 * interval '1 second' from target where not two_factor
     ), waiting as (
       insert into nuvi.login_steps (id_hash, account_id, provider, expires_at)
       select $8, id, $6, now() + $9 * interval '1 second' from target where two_factor
     )
     select two_factor from target`,
    [
      s.email,
      s.role,
      s.name ?? null,
      s.picture ?? null,
      hashId(id),
      s.provider,
      SESSION_TTL_S,
      hashLoginStep(stepId),
      LOGIN_STEP_TTL_S,
    ]
  );
  const twoFactor = rows[0].two_factor;
  return {
    twoFactor,
    setCookies: (res) => {
      if (!twoFactor) return setSessionCookies(res, { ...s, id });
      res.cookies.set(LOGIN_STEP_COOKIE, stepId, {
        ...cookieOptions,
        httpOnly: true,
        path: LOGIN_STEP_PATH,
        maxAge: LOGIN_STEP_TTL_S,
      });
    },
  };
}

/** A conta que espera pelo segundo código. Conta a tentativa; null depois da 5.ª ou se expirou. */
export async function takeLoginStep(stepId: string | undefined): Promise<string | null> {
  if (!stepId) return null;
  const { rows } = await query<{ account_id: string }>(
    `update nuvi.login_steps set attempts = attempts + 1
     where id_hash = $1 and attempts < $2 and expires_at > now()
     returning account_id`,
    [hashLoginStep(stepId), LOGIN_STEP_ATTEMPTS]
  );
  return rows[0]?.account_id ?? null;
}

/** Segundo código confirmado: troca a espera por uma sessão, uma única vez. */
export async function finishLogin(stepId: string): Promise<Omit<Session, "exp"> | null> {
  const id = newId();
  const { rows } = await query<AccountRow & { provider: Session["provider"] }>(
    `with step as (
       delete from nuvi.login_steps where id_hash = $1 and expires_at > now() returning account_id, provider
     ), opened as (
       insert into nuvi.sessions (id_hash, account_id, provider, expires_at)
       select $2, account_id, provider, now() + $3 * interval '1 second' from step
     )
     update nuvi.accounts a set last_login_at = now()
     from step where a.id = step.account_id
     returning a.id, a.email, a.role, a.name, a.picture, step.provider`,
    [hashLoginStep(stepId), hashId(id), SESSION_TTL_S]
  );
  const a = rows[0];
  return a
    ? {
        id,
        email: a.email,
        role: a.role,
        name: a.name ?? undefined,
        picture: a.picture ?? undefined,
        provider: a.provider,
      }
    : null;
}

export function clearLoginStep(res: NextResponse) {
  res.cookies.delete({ name: LOGIN_STEP_COOKIE, path: LOGIN_STEP_PATH });
}

/**
 * Mais 2 dias, com o mesmo id: terminar a sessão recusa também as cópias renovadas.
 * Devolve false se a sessão já não existir.
 */
export async function renewSession(res: NextResponse, token: string | undefined): Promise<boolean> {
  const s = readSessionToken(token);
  if (!s) return false;
  const { rowCount } = await query(
    `update nuvi.sessions set last_seen_at = now(), expires_at = now() + $2 * interval '1 second'
     where id_hash = $1 and expires_at > now()`,
    [hashId(s.id), SESSION_TTL_S]
  );
  if (rowCount !== 1) return false;
  setSessionCookies(res, s);
  return true;
}

/** Apaga a sessão na base de dados (mesmo as cópias do cookie deixam de servir) e limpa os cookies. */
export async function endSession(res: NextResponse, token: string | undefined) {
  const s = readSessionToken(token);
  if (s) await query("delete from nuvi.sessions where id_hash = $1", [hashId(s.id)]);
  clearSessionCookies(res);
}

export function clearSessionCookies(res: NextResponse) {
  res.cookies.delete({ name: SESSION_COOKIE, path: "/" });
  res.cookies.delete({ name: ACCOUNT_COOKIE, path: "/" });
}
