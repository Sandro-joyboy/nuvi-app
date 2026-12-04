import "server-only";
import { ApiError, isUuid, notFound } from "./brand";
import { text } from "./clean";
import { query } from "./db";
import { notifyCompany } from "./notify";

// NIF da empresa, confirmado pela equipa da Nuvi no portal da AGT. A consulta pública da AGT tem
// reCAPTCHA e não há API aberta, por isso a confirmação é feita por uma pessoa: a marca envia o NIF,
// a equipa abre-o no portal (/admin tem a ligação direta) e marca como verificado, com o nome que
// a AGT mostra. A marca vê o estado em Definições → Verificação.

/** Empresas: 10 algarismos. Empresários em nome individual: o n.º do BI (9 algarismos, 2 letras, 3 algarismos). */
export const NIF_RE = /^([0-9]{10}|[0-9]{9}[A-Z]{2}[0-9]{3})$/;
export const cleanNif = (v: unknown) => (typeof v === "string" ? v.replace(/[\s.-]/g, "").toUpperCase() : "");

export const agtLink = (nif: string) => `https://agt.minfin.gov.ao/PortalAGT/#!/servicos/consultar-nif/${encodeURIComponent(nif)}`;

export interface NifState {
  nif: string | null;
  status: "pendente" | "verificado" | "recusado" | null;
  name: string | null;
  note: string | null;
  checkedAt: string | null;
}

const iso = (col: string) => `to_char(${col} at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"')`;

export async function nifOf(companyId: string): Promise<NifState> {
  const { rows } = await query<NifState>(
    `select nif, nif_status as status, nif_name as name, nif_note as note, ${iso("nif_checked_at")} as "checkedAt" from nuvi.companies where id = $1`,
    [companyId],
  );
  return rows[0];
}

/** A marca envia (ou troca) o NIF: fica à espera de verificação. */
export async function submitNif(companyId: string, v: unknown): Promise<NifState> {
  const nif = cleanNif(v);
  if (!NIF_RE.test(nif)) throw new ApiError(400, "O NIF tem 10 algarismos (empresas) ou o formato do BI (ex.: 005123456LA042).");
  const now = await nifOf(companyId);
  if (now.nif === nif && now.status !== "recusado") return now;
  await query(
    `update nuvi.companies set nif = $2, nif_status = 'pendente', nif_name = null, nif_note = null, nif_sent_at = now(), nif_checked_at = null
     where id = $1`,
    [companyId, nif],
  );
  return nifOf(companyId);
}

/* ---------------- Equipa da Nuvi ---------------- */

export interface AdminNif {
  id: string;
  nif: string;
  status: "pendente" | "verificado" | "recusado";
  company: string;
  email: string;
  name: string | null;
  note: string | null;
  sentAt: string;
  agt: string;
}

export async function listNifs(): Promise<AdminNif[]> {
  const { rows } = await query<Omit<AdminNif, "agt">>(
    `select c.id, c.nif, c.nif_status as status, coalesce(nullif(c.settings->>'companyName', ''), nullif(c.name, ''), a.email) as company,
       a.email, c.nif_name as name, c.nif_note as note, ${iso("c.nif_sent_at")} as "sentAt"
     from nuvi.companies c join nuvi.accounts a on a.id = c.account_id
     where c.nif is not null order by c.nif_status <> 'pendente', c.nif_sent_at desc limit 200`,
  );
  return rows.map((r) => ({ ...r, agt: agtLink(r.nif) }));
}

/** { decision: "verificar", name } com o nome que a AGT mostra, ou { decision: "recusar", note }. */
export async function decideNif(admin: string, id: string, body: Record<string, unknown>) {
  if (!isUuid(id)) throw notFound();
  const ok = body.decision === "verificar";
  if (!ok && body.decision !== "recusar") throw new ApiError(400, "Decisão inválida.");
  const name = text(body.name, 200);
  const note = text(body.note, 300);
  if (ok && name.length < 2) throw new ApiError(400, "Escreve o nome que aparece na AGT.");
  if (!ok && note.length < 5) throw new ApiError(400, "Escreve o motivo (vai para a marca).");
  const { rows } = await query<{ nif: string }>(
    `update nuvi.companies set nif_status = $2, nif_name = nullif($3, ''), nif_note = nullif($4, ''), nif_checked_at = now()
     where id = $1 and nif_status = 'pendente' returning nif`,
    [id, ok ? "verificado" : "recusado", ok ? name : "", ok ? "" : note],
  );
  if (!rows.length) throw new ApiError(409, "Este NIF já foi decidido.");
  await query("insert into nuvi.admin_actions (admin_email, action, target_id, note) values ($1, $2, $3, $4)", [
    admin,
    ok ? "nif_verificado" : "nif_recusado",
    id,
    `${rows[0].nif} · ${ok ? name : note}`,
  ]);
  await notifyCompany(id, {
    tag: "Verificação",
    title: ok ? "NIF verificado" : "NIF não confirmado",
    body: ok ? `Confirmámos o NIF ${rows[0].nif} na AGT (${name}).` : note,
    href: "/painel/definicoes#verificacao",
  }).catch(() => null);
  return { ok: true };
}
