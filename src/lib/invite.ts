import crypto from "crypto";
import { query } from "./db";
import { sign } from "./session";

// Link de convite para criadores. A assinatura recusa links inventados sem ir à base de dados,
// e a base de dados diz se o convite ainda vale (pode ter sido cancelado).
// Não leva o e-mail nem o nome da marca: as marcas ainda não são verificadas, e assim um
// convite não serve para fingir que vem de outra empresa.

export const INVITE_DAYS = [1, 7, 14, 30] as const;
export type InviteDays = (typeof INVITE_DAYS)[number];

/** O prefixo impede que uma sessão sirva de convite, e o contrário. */
const signature = (id: string) => sign(`invite:${id}`);

export async function createInvite(companyId: string, days: InviteDays): Promise<{ id: string; token: string }> {
  const id = crypto.randomBytes(16).toString("base64url");
  await query(
    "insert into nuvi.invites (id, company_id, expires_at) values ($1, $2, now() + $3 * interval '1 day')",
    [id, companyId, days]
  );
  return { id, token: `${id}.${signature(id)}` };
}

export async function isInviteValid(token: string): Promise<boolean> {
  const [id, sig, ...rest] = token.slice(0, 401).split(".");
  if (!id || !sig || rest.length > 0) return false;
  const a = Buffer.from(sig);
  const b = Buffer.from(signature(id));
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return false;
  const { rowCount } = await query(
    "select 1 from nuvi.invites where id = $1 and revoked_at is null and expires_at > now()",
    [id]
  );
  return rowCount === 1;
}
