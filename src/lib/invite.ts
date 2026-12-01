import crypto from "crypto";
import { sign, type Session } from "./session";

// Link de convite para criadores: assinado, para não se poder inventar nem prolongar.
// Não leva e-mail nem nome da marca: as marcas ainda não são verificadas, e assim um
// convite não serve para fingir que vem de outra empresa.

export const INVITE_DAYS = [1, 7, 14, 30] as const;
export type InviteDays = (typeof INVITE_DAYS)[number];

const DAY_MS = 24 * 60 * 60 * 1000;

/** O prefixo impede que uma sessão sirva de convite, e o contrário. */
const signature = (payload: string) => sign(`invite:${payload}`);

export function createInvite(session: Session, days: InviteDays): string {
  const data = {
    // Identifica a conta sem a revelar, para ligar o convite à marca quando houver base de dados.
    by: sign(`invite-by:${session.role}:${session.email}`).slice(0, 16),
    id: crypto.randomBytes(9).toString("base64url"),
    exp: Date.now() + days * DAY_MS,
  };
  const payload = Buffer.from(JSON.stringify(data)).toString("base64url");
  return `${payload}.${signature(payload)}`;
}

export function isInviteValid(token: string): boolean {
  if (token.length > 400) return false;
  const [payload, sig, ...rest] = token.split(".");
  if (!payload || !sig || rest.length > 0) return false;
  try {
    const a = Buffer.from(sig);
    const b = Buffer.from(signature(payload));
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return false;
    const { exp } = JSON.parse(Buffer.from(payload, "base64url").toString("utf8")) as { exp?: unknown };
    return typeof exp === "number" && Date.now() < exp;
  } catch {
    return false;
  }
}
