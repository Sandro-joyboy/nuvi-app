import "server-only";
import crypto from "crypto";
import { ApiError, roleIn } from "./brand";
import { query } from "./db";
import { sendEventEmail } from "./email";
import { isEmail } from "./email-address";

// Equipa de uma empresa: a dona convida por e-mail; quem aceita vê a empresa na sua conta de marca
// (com outra chave, ver brand.ts → findCompany) e trabalha nela. O plano que conta é o da dona.
// Administradores também convidam e removem; gestores trabalham nas campanhas.

export type TeamRole = "admin" | "gestor";
export const isTeamRole = (v: unknown): v is TeamRole => v === "admin" || v === "gestor";

const MAX_MEMBERS = 20;
const INVITE_DAYS = 7;
const hash = (t: string) => crypto.createHash("sha256").update(t).digest("hex");

export interface TeamMember {
  id: string;
  email: string;
  name: string | null;
  role: TeamRole;
  status: "ativo" | "convidado" | "expirado";
  invitedAt: string;
}

export interface Team {
  me: "dono" | TeamRole;
  owner: { email: string; name: string | null };
  members: TeamMember[];
}

async function myRole(accountId: string, companyId: string) {
  const role = await roleIn(accountId, companyId);
  if (!role) throw new ApiError(404, "Não encontrado.");
  return role;
}

export async function listTeam(accountId: string, companyId: string): Promise<Team> {
  const me = await myRole(accountId, companyId);
  const [owner, members] = await Promise.all([
    query<{ email: string; name: string | null }>(
      "select a.email, a.display_name as name from nuvi.companies c join nuvi.accounts a on a.id = c.account_id where c.id = $1",
      [companyId],
    ),
    query<TeamMember>(
      `select m.id, m.email, a.display_name as name, m.role,
         case when m.accepted_at is not null then 'ativo' when m.expires_at > now() then 'convidado' else 'expirado' end as status,
         to_char(m.invited_at at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"') as "invitedAt"
       from nuvi.team_members m left join nuvi.accounts a on a.id = m.account_id
       where m.company_id = $1 order by m.accepted_at is null, m.invited_at`,
      [companyId],
    ),
  ]);
  return { me, owner: owner.rows[0], members: members.rows };
}

/** Convida (ou volta a convidar) alguém. O e-mail leva um código de uso único que vale 7 dias. */
export async function inviteMember(p: { accountId: string; companyId: string; email: unknown; role: unknown; appUrl: string }): Promise<TeamMember> {
  const me = await myRole(p.accountId, p.companyId);
  if (me === "gestor") throw new ApiError(403, "Só a dona da conta e os administradores convidam pessoas.");
  const email = typeof p.email === "string" ? p.email.trim().toLowerCase() : "";
  if (!isEmail(email)) throw new ApiError(400, "Escreve um e-mail válido.");
  if (!isTeamRole(p.role)) throw new ApiError(400, "Escolhe a função.");

  const { rows: info } = await query<{ owner: string; company: string; inviter: string | null; count: number; accepted: boolean }>(
    `select a.email as owner, coalesce(nullif(c.settings->>'companyName', ''), nullif(c.name, ''), 'a marca') as company,
       (select coalesce(display_name, email) from nuvi.accounts where id = $2) as inviter,
       (select count(*)::int from nuvi.team_members where company_id = $1) as count,
       exists (select 1 from nuvi.team_members where company_id = $1 and email = $3 and accepted_at is not null) as accepted
     from nuvi.companies c join nuvi.accounts a on a.id = c.account_id where c.id = $1`,
    [p.companyId, p.accountId, email],
  );
  const i = info[0];
  if (email === i.owner) throw new ApiError(409, "Esta pessoa já é a dona da conta.");
  if (i.accepted) throw new ApiError(409, "Esta pessoa já faz parte da equipa.");
  if (i.count >= MAX_MEMBERS) throw new ApiError(409, `Podes ter até ${MAX_MEMBERS} pessoas na equipa.`);

  const token = crypto.randomBytes(32).toString("base64url");
  const { rows } = await query<TeamMember>(
    `insert into nuvi.team_members (company_id, email, role, token_hash, invited_by, expires_at)
     values ($1, $2, $3, $4, $5, now() + make_interval(days => $6))
     on conflict (company_id, email) do update set role = excluded.role, token_hash = excluded.token_hash,
       invited_by = excluded.invited_by, invited_at = now(), expires_at = excluded.expires_at
     where nuvi.team_members.accepted_at is null
     returning id, email, null::text as name, role, 'convidado' as status,
       to_char(invited_at at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"') as "invitedAt"`,
    [p.companyId, email, p.role, hash(token), p.accountId, INVITE_DAYS],
  );
  if (!rows.length) throw new ApiError(409, "Esta pessoa já faz parte da equipa.");

  const sent = await sendEventEmail({
    email,
    tag: "Equipa",
    title: `Convite para a equipa de ${i.company}`,
    lead: `${i.inviter ?? "Alguém"} convidou-te para trabalhares na ${i.company} na Nuvi. Entra com este e-mail (${email}) para aceitar.`,
    cta: "Aceitar o convite",
    url: `${p.appUrl}/painel/convite?t=${token}`,
    facts: [
      { label: "Função", value: p.role === "admin" ? "Administrador" : "Gestor" },
      { label: "Válido durante", value: `${INVITE_DAYS} dias` },
    ],
  });
  if (!sent.success) {
    await query("delete from nuvi.team_members where id = $1 and accepted_at is null", [rows[0].id]);
    throw new ApiError(503, "Não conseguimos enviar o convite agora. Tenta de novo daqui a pouco.");
  }
  return rows[0];
}

/** Remove alguém (dona e administradores) ou sai da equipa (o próprio). */
export async function removeMember(accountId: string, companyId: string, id: string) {
  const me = await myRole(accountId, companyId);
  const { rows } = await query<{ account_id: string | null }>("select account_id from nuvi.team_members where id = $1 and company_id = $2", [id, companyId]);
  if (!rows.length) throw new ApiError(404, "Não encontrado.");
  const self = rows[0].account_id === accountId;
  if (me === "gestor" && !self) throw new ApiError(403, "Só a dona da conta e os administradores removem pessoas.");
  await query("delete from nuvi.team_members where id = $1 and company_id = $2", [id, companyId]);
}

/** Aceita o convite com a conta de marca que tem o mesmo e-mail. Devolve a chave da empresa nesta conta. */
export async function acceptInvite(accountId: string, email: string, token: unknown): Promise<{ id: string; name: string }> {
  if (typeof token !== "string" || !/^[A-Za-z0-9_-]{30,60}$/.test(token)) throw new ApiError(404, "Este convite não existe ou já foi usado.");
  const { rows } = await query<{ id: string; email: string; expired: boolean; own: boolean; name: string }>(
    `select m.id, m.email, m.expires_at <= now() as expired, c.account_id = $2 as own,
       coalesce(nullif(c.settings->>'companyName', ''), nullif(c.name, ''), 'A marca') as name
     from nuvi.team_members m join nuvi.companies c on c.id = m.company_id
     where m.token_hash = $1 and m.accepted_at is null`,
    [hash(token), accountId],
  );
  const inv = rows[0];
  if (!inv) throw new ApiError(404, "Este convite não existe ou já foi usado.");
  if (inv.expired) throw new ApiError(410, "Este convite expirou. Pede um novo a quem te convidou.");
  if (inv.own) throw new ApiError(409, "Esta empresa já é tua.");
  if (inv.email !== email.toLowerCase()) {
    const [user, domain] = inv.email.split("@");
    throw new ApiError(403, `Este convite é para ${user.slice(0, 2)}…@${domain}. Entra com esse e-mail para aceitar.`);
  }
  const key = crypto.randomBytes(8).toString("hex");
  const done = await query(
    "update nuvi.team_members set account_id = $2, member_key = $3, accepted_at = now(), token_hash = null where id = $1 and accepted_at is null",
    [inv.id, accountId, key],
  );
  if (!done.rowCount) throw new ApiError(404, "Este convite não existe ou já foi usado.");
  return { id: key, name: inv.name };
}
