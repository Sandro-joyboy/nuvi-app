import "server-only";
import { adminEmails, isAdmin } from "./admin-list";
import { ApiError, isUuid, notFound } from "./brand";
import { text } from "./clean";
import { query, transaction } from "./db";
import { sendEventEmail } from "./email";
import { appUrl, notifyCompany, notifyCreator } from "./notify";

// A equipa da Nuvi (/admin): procurar contas, suspender quem abusa, esconder campanhas,
// ver entregas e decidir disputas de pagamentos. Tudo o que faz fica em nuvi.admin_actions.

const kz = (n: number) => `${n.toLocaleString("pt-PT")} Kz`;

async function log(admin: string, action: string, target: string, note = "") {
  await query("insert into nuvi.admin_actions (admin_email, action, target_id, note) values ($1, $2, $3, $4)", [admin, action, target, note]);
}

/** Motivo escrito pela equipa: obrigatório para tirar algo de circulação. */
function reasonOf(v: unknown, min = 5) {
  const r = text(v, 300);
  if (r.length < min) throw new ApiError(400, "Escreve o motivo (fica registado e é enviado à pessoa).");
  return r;
}

/** Pesquisa: tira o que serviria de padrão no LIKE. */
const like = (q: string) => `%${q.replace(/[\\%_]/g, (c) => `\\${c}`)}%`;

/* ---------------- Contas ---------------- */

export interface AdminAccount {
  id: string;
  email: string;
  role: "marca" | "criador";
  name: string;
  handle: string | null;
  createdAt: string;
  lastLoginAt: string;
  blockedAt: string | null;
  blockedReason: string | null;
  deleted: boolean;
  /** Marca: campanhas publicadas. Criador: candidaturas. */
  activity: number;
  /** Marca: vídeos aprovados nas campanhas. Criador: vídeos aprovados. */
  approved: number;
}

export async function listAccounts(rawQuery: string, filter: string): Promise<AdminAccount[]> {
  const q = text(rawQuery, 120).toLowerCase();
  const { rows } = await query<{
    id: string;
    email: string;
    role: "marca" | "criador";
    name: string | null;
    handle: string | null;
    created_at: Date;
    last_login_at: Date;
    blocked_at: Date | null;
    blocked_reason: string | null;
    deleted_at: Date | null;
    activity: number;
    approved: number;
  }>(
    `select a.id, a.email, a.role, coalesce(nullif(cr.name, ''), nullif(co.name, ''), a.name) as name, cr.handle,
       a.created_at, a.last_login_at, a.blocked_at, a.blocked_reason, a.deleted_at,
       case a.role
         when 'criador' then (select count(*)::int from nuvi.applications ap where ap.creator_id = a.id)
         else (select count(*)::int from nuvi.campaigns ca join nuvi.companies c2 on c2.id = ca.company_id where c2.account_id = a.id and ca.ready)
       end as activity,
       case a.role
         when 'criador' then (select count(*)::int from nuvi.submissions s where s.creator_id = a.id and s.status = 'aprovada')
         else (select count(*)::int from nuvi.submissions s join nuvi.campaigns ca on ca.id = s.campaign_id
               join nuvi.companies c2 on c2.id = ca.company_id where c2.account_id = a.id and s.status = 'aprovada')
       end as approved
     from nuvi.accounts a
     left join nuvi.creators cr on cr.id = a.id
     left join lateral (select name from nuvi.companies c where c.account_id = a.id order by c.created_at limit 1) co on true
     where ($1 = '' or a.email ilike $2 or cr.name ilike $2 or cr.handle ilike $2 or co.name ilike $2)
       and case $3 when 'bloqueadas' then a.blocked_at is not null
                   when 'marca' then a.role = 'marca' and a.deleted_at is null
                   when 'criador' then a.role = 'criador' and a.deleted_at is null
                   else true end
     order by a.blocked_at desc nulls last, a.created_at desc limit 200`,
    [q, like(q), filter],
  );
  return rows.map((r) => ({
    id: r.id,
    email: r.deleted_at ? "(conta apagada)" : r.email,
    role: r.role,
    name: r.name ?? "",
    handle: r.handle,
    createdAt: r.created_at.toISOString(),
    lastLoginAt: r.last_login_at.toISOString(),
    blockedAt: r.blocked_at?.toISOString() ?? null,
    blockedReason: r.blocked_reason,
    deleted: !!r.deleted_at,
    activity: r.activity,
    approved: r.approved,
  }));
}

/** Suspende ou volta a abrir uma conta: { blocked: boolean, reason? }. */
export async function setAccountBlocked(admin: string, id: string, body: Record<string, unknown>) {
  if (!isUuid(id)) throw notFound();
  const blocked = body.blocked === true;
  const reason = blocked ? reasonOf(body.reason) : "";
  const target = await query<{ email: string; role: string; deleted_at: Date | null }>("select email, role, deleted_at from nuvi.accounts where id = $1", [id]);
  const a = target.rows[0];
  if (!a) throw notFound();
  if (a.deleted_at) throw new ApiError(409, "Esta conta já foi apagada.");
  if (blocked && isAdmin(a.email)) throw new ApiError(409, "Não podes suspender uma conta da equipa.");

  await transaction(async (q) => {
    await q("update nuvi.accounts set blocked_at = $2, blocked_reason = $3 where id = $1", [id, blocked ? new Date() : null, blocked ? reason : null]);
    if (blocked) {
      // Sai já de todo o lado: as sessões abertas deixam de servir.
      await q("delete from nuvi.sessions where account_id = $1", [id]);
      await q("delete from nuvi.login_steps where account_id = $1", [id]);
    }
  });
  await log(admin, blocked ? "conta-suspensa" : "conta-reaberta", id, reason);

  // O e-mail segue sempre (a pessoa já não vê o sino).
  void sendEventEmail({
    email: a.email,
    title: blocked ? "A tua conta foi suspensa" : "A tua conta voltou a estar ativa",
    lead: blocked
      ? `A equipa da Nuvi suspendeu a tua conta. Motivo: ${reason}. Se achas que é um engano, responde a este e-mail.`
      : "A equipa da Nuvi voltou a abrir a tua conta. Já podes entrar.",
    cta: blocked ? "Ir para a Nuvi" : "Entrar",
    url: `${appUrl()}/entrar`,
  }).catch(() => {});
  return { blocked };
}

/* ---------------- Campanhas ---------------- */

export interface AdminCampaign {
  id: string;
  name: string;
  brand: string;
  brandEmail: string;
  ready: boolean;
  archived: boolean;
  hiddenAt: string | null;
  hiddenReason: string | null;
  applicants: number;
  videos: number;
  createdAt: string;
  updatedAt: string;
}

export async function listCampaigns(rawQuery: string, filter: string): Promise<AdminCampaign[]> {
  const q = text(rawQuery, 120);
  const { rows } = await query<{
    id: string;
    name: string | null;
    brand: string;
    email: string;
    ready: boolean;
    archived: boolean;
    hidden_at: Date | null;
    hidden_reason: string | null;
    applicants: number;
    videos: number;
    created_at: Date;
    updated_at: Date;
  }>(
    `select ca.id, ca.form ->> 'name' as name, coalesce(nullif(ca.form ->> 'brand', ''), nullif(co.name, ''), 'Marca') as brand, a.email,
       ca.ready, ca.archived, ca.hidden_at, ca.hidden_reason, ca.created_at, ca.updated_at,
       (select count(*)::int from nuvi.applications ap where ap.campaign_id = ca.id) as applicants,
       (select count(*)::int from nuvi.submissions s where s.campaign_id = ca.id) as videos
     from nuvi.campaigns ca join nuvi.companies co on co.id = ca.company_id join nuvi.accounts a on a.id = co.account_id
     where ($1 = '' or ca.form ->> 'name' ilike $2 or co.name ilike $2 or ca.form ->> 'brand' ilike $2 or a.email ilike $2)
       and case $3 when 'escondidas' then ca.hidden_at is not null
                   when 'publicadas' then ca.ready and not ca.archived and ca.hidden_at is null
                   else ca.ready end
     order by ca.hidden_at desc nulls last, ca.updated_at desc limit 200`,
    [q, like(q), filter],
  );
  return rows.map((r) => ({
    id: r.id,
    name: r.name || "Sem nome",
    brand: r.brand,
    brandEmail: r.email,
    ready: r.ready,
    archived: r.archived,
    hiddenAt: r.hidden_at?.toISOString() ?? null,
    hiddenReason: r.hidden_reason,
    applicants: r.applicants,
    videos: r.videos,
    createdAt: r.created_at.toISOString(),
    updatedAt: r.updated_at.toISOString(),
  }));
}

/** Esconde uma campanha de Explorar (ou volta a mostrar): { hidden: boolean, reason? }. */
export async function setCampaignHidden(admin: string, id: string, body: Record<string, unknown>) {
  if (!isUuid(id)) throw notFound();
  const hidden = body.hidden === true;
  const reason = hidden ? reasonOf(body.reason) : "";
  const { rows } = await query<{ company_id: string; name: string | null }>(
    "update nuvi.campaigns set hidden_at = $2, hidden_reason = $3 where id = $1 returning company_id, form ->> 'name' as name",
    [id, hidden ? new Date() : null, hidden ? reason : null],
  );
  const c = rows[0];
  if (!c) throw notFound();
  await log(admin, hidden ? "campanha-escondida" : "campanha-reposta", id, reason);
  const name = text(c.name, 120) || "A tua campanha";
  void notifyCompany(c.company_id, {
    title: hidden ? "Campanha escondida pela Nuvi" : "Campanha de volta a Explorar",
    body: hidden
      ? `“${name}” deixou de aparecer aos criadores. Motivo: ${reason}. Responde ao e-mail se precisares de ajuda.`
      : `“${name}” voltou a aparecer aos criadores.`,
    tag: "Nuvi",
    href: "/painel/campanhas",
    facts: [{ label: "Campanha", value: name }],
  });
  return { hidden };
}

/* ---------------- Entregas ---------------- */

export interface AdminDelivery {
  id: string;
  title: string;
  status: "rever" | "criador" | "aprovada" | "recusada";
  campaign: string;
  brand: string;
  creator: { name: string; handle: string };
  versions: number;
  /** A versão mais recente, para ver o vídeo. */
  versionId: string | null;
  postUrl: string | null;
  createdAt: string;
}

export async function listDeliveries(rawQuery: string, filter: string): Promise<AdminDelivery[]> {
  const q = text(rawQuery, 120);
  const { rows } = await query<{
    id: string;
    title: string;
    status: AdminDelivery["status"];
    campaign: string | null;
    brand: string;
    name: string;
    handle: string;
    versions: number;
    version_id: string | null;
    post_url: string | null;
    created_at: Date;
  }>(
    `select s.id, s.title, s.status, ca.form ->> 'name' as campaign, coalesce(nullif(ca.form ->> 'brand', ''), nullif(co.name, ''), 'Marca') as brand,
       cr.name, cr.handle, s.post_url, s.created_at,
       (select count(*)::int from nuvi.submission_versions v where v.submission_id = s.id) as versions,
       (select v.id from nuvi.submission_versions v where v.submission_id = s.id order by v.created_at desc limit 1) as version_id
     from nuvi.submissions s join nuvi.campaigns ca on ca.id = s.campaign_id join nuvi.companies co on co.id = ca.company_id
     join nuvi.creators cr on cr.id = s.creator_id
     where ($1 = '' or s.title ilike $2 or ca.form ->> 'name' ilike $2 or co.name ilike $2 or cr.name ilike $2 or cr.handle ilike $2)
       and ($3 = 'todas' or s.status = $3)
     order by s.created_at desc limit 200`,
    [q, like(q), filter],
  );
  return rows.map((r) => ({
    id: r.id,
    title: r.title,
    status: r.status,
    campaign: r.campaign || "Sem nome",
    brand: r.brand,
    creator: { name: r.name, handle: r.handle },
    versions: r.versions,
    versionId: r.version_id,
    postUrl: r.post_url,
    createdAt: r.created_at.toISOString(),
  }));
}

/* ---------------- Disputas ---------------- */

export interface AdminDispute {
  id: string;
  amountKz: number;
  status: "disputa" | "pendente" | "cancelado" | "pago" | "processamento";
  reason: string;
  resolution: string | null;
  disputedAt: string;
  resolvedAt: string | null;
  brand: { name: string; email: string };
  creator: { name: string; handle: string; email: string };
  video: { title: string; campaign: string; versionId: string | null; postUrl: string | null } | null;
}

export async function listDisputes(): Promise<AdminDispute[]> {
  const { rows } = await query<{
    id: string;
    amount_kz: string;
    status: AdminDispute["status"];
    dispute_reason: string | null;
    resolution: string | null;
    disputed_at: Date;
    resolved_at: Date | null;
    brand: string;
    brand_email: string;
    creator: string;
    handle: string;
    creator_email: string;
    title: string | null;
    campaign: string | null;
    version_id: string | null;
    post_url: string | null;
  }>(
    `select p.id, p.amount_kz, p.status, p.dispute_reason, p.resolution, p.disputed_at, p.resolved_at,
       coalesce(nullif(co.name, ''), 'Marca') as brand, ba.email as brand_email, cr.name as creator, cr.handle, ca2.email as creator_email,
       s.title, ca.form ->> 'name' as campaign, s.post_url,
       (select v.id from nuvi.submission_versions v where v.submission_id = s.id order by v.created_at desc limit 1) as version_id
     from nuvi.payouts p join nuvi.companies co on co.id = p.company_id join nuvi.accounts ba on ba.id = co.account_id
     join nuvi.creators cr on cr.id = p.creator_id join nuvi.accounts ca2 on ca2.id = cr.id
     left join nuvi.submissions s on s.id = p.submission_id left join nuvi.campaigns ca on ca.id = s.campaign_id
     where p.disputed_at is not null
     order by (p.status = 'disputa') desc, p.disputed_at desc limit 300`,
  );
  return rows.map((r) => ({
    id: r.id,
    amountKz: Number(r.amount_kz),
    status: r.status,
    reason: r.dispute_reason ?? "",
    resolution: r.resolution,
    disputedAt: r.disputed_at.toISOString(),
    resolvedAt: r.resolved_at?.toISOString() ?? null,
    brand: { name: r.brand, email: r.brand_email },
    creator: { name: r.creator, handle: r.handle, email: r.creator_email },
    video: r.title !== null ? { title: r.title, campaign: r.campaign ?? "", versionId: r.version_id, postUrl: r.post_url } : null,
  }));
}

/**
 * A equipa decide uma disputa: { favor: "criador" | "marca", note }.
 * A favor do criador, o pagamento volta a estar por pagar (vence em 3 dias). A favor da marca, é cancelado.
 */
export async function resolveDispute(admin: string, id: string, body: Record<string, unknown>) {
  if (!isUuid(id)) throw notFound();
  const favor = body.favor === "criador" ? "criador" : body.favor === "marca" ? "marca" : null;
  if (!favor) throw new ApiError(400, "Escolhe a favor de quem.");
  const note = reasonOf(body.note);
  const { rows } = await query<{ company_id: string; creator_id: string; amount_kz: string; title: string | null }>(
    `update nuvi.payouts p set status = $2, resolution = $3, resolved_at = now(),
       due_at = case when $2 = 'pendente' then now() + interval '3 days' else p.due_at end
     from (select id from nuvi.payouts where id = $1 and status = 'disputa' for update) d
     where p.id = d.id
     returning p.company_id, p.creator_id, p.amount_kz, (select title from nuvi.submissions s where s.id = p.submission_id) as title`,
    [id, favor === "criador" ? "pendente" : "cancelado", note],
  );
  const p = rows[0];
  if (!p) throw new ApiError(409, "Esta disputa já foi decidida. Recarrega a página.");
  await log(admin, `disputa-${favor}`, id, note);

  const amount = kz(Number(p.amount_kz));
  const video = text(p.title, 80) || "o vídeo";
  const facts = [
    { label: "Valor", value: amount },
    { label: "Vídeo", value: video },
    { label: "Decisão", value: note },
  ];
  void notifyCreator(p.creator_id, {
    title: favor === "criador" ? "Disputa decidida a teu favor" : "Disputa decidida a favor da marca",
    body:
      favor === "criador"
        ? `A Nuvi analisou e a marca tem de te pagar ${amount} por ${video}. ${note}`
        : `A Nuvi analisou e o pagamento de ${amount} por ${video} foi cancelado. ${note}`,
    tag: "Pagamento",
    href: "/criador/carteira",
    facts,
  });
  void notifyCompany(p.company_id, {
    title: favor === "criador" ? "Disputa decidida a favor do criador" : "Disputa decidida a teu favor",
    body:
      favor === "criador"
        ? `A Nuvi analisou: o pagamento de ${amount} por ${video} volta a estar por pagar (3 dias). ${note}`
        : `A Nuvi analisou: o pagamento de ${amount} por ${video} foi cancelado. ${note}`,
    tag: "Nuvi",
    href: "/painel/pagamentos",
    facts,
  });
  return { status: favor === "criador" ? "pendente" : "cancelado" };
}

/** A marca contesta um pagamento por fazer: { reason }. A equipa da Nuvi decide. */
export async function openDispute(companyId: string, id: string, body: Record<string, unknown>) {
  if (!isUuid(id)) throw notFound();
  const reason = text(body.reason, 500);
  if (reason.length < 15) throw new ApiError(400, "Explica o problema em pelo menos 15 caracteres.");
  const { rows } = await query<{ creator_id: string; amount_kz: string; title: string | null; brand: string }>(
    `update nuvi.payouts p set status = 'disputa', dispute_reason = $3, disputed_at = now(), resolution = null, resolved_at = null
     where p.id = $1 and p.company_id = $2 and p.status = 'pendente'
     returning p.creator_id, p.amount_kz, (select title from nuvi.submissions s where s.id = p.submission_id) as title,
       (select coalesce(nullif(name, ''), 'A marca') from nuvi.companies c where c.id = p.company_id) as brand`,
    [id, companyId, reason],
  );
  const p = rows[0];
  if (!p) throw new ApiError(409, "Este pagamento já não está por pagar. Recarrega a página.");
  const amount = kz(Number(p.amount_kz));
  const video = text(p.title, 80) || "um vídeo";
  void notifyCreator(p.creator_id, {
    title: "Pagamento em análise",
    body: `${text(p.brand, 80)} contestou o pagamento de ${amount} por ${video}. A equipa da Nuvi vai analisar e avisa-te da decisão.`,
    tag: "Pagamento",
    href: "/criador/carteira",
    facts: [
      { label: "Valor", value: amount },
      { label: "Vídeo", value: video },
    ],
  });
  // A equipa sabe logo, por e-mail.
  for (const email of adminEmails()) {
    void sendEventEmail({
      email,
      title: "Nova disputa para decidir",
      lead: `${text(p.brand, 80)} contestou ${amount} por ${video}. Motivo: ${reason}`,
      cta: "Abrir disputas",
      url: `${appUrl()}/admin?ver=disputas`,
      tag: "Pagamento",
    }).catch(() => {});
  }
  return { status: "disputa" };
}

/* ---------------- Resumo ---------------- */

export async function adminCounts() {
  const { rows } = await query<{ withdrawals: number; disputes: number; blocked: number; hidden: number; plans: number; nifs: number }>(
    `select (select count(*)::int from nuvi.withdrawals where status in ('pedido', 'processamento')) as withdrawals,
       (select count(*)::int from nuvi.payouts where status = 'disputa') as disputes,
       (select count(*)::int from nuvi.plan_payments where status = 'pendente') as plans,
       (select count(*)::int from nuvi.companies where nif_status = 'pendente') as nifs,
       (select count(*)::int from nuvi.accounts where blocked_at is not null) as blocked,
       (select count(*)::int from nuvi.campaigns where hidden_at is not null) as hidden`,
  );
  return rows[0];
}
