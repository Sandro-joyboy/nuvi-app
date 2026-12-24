import "server-only";
import crypto from "crypto";
import { PLATFORMS, PROVINCES, examplesOf, isoDay, type CampaignForm, type PlatformId } from "@/app/components/campaigns/campaign-model";
import { ApiError, isUuid, notFound } from "./brand";
import { asObj, image, text } from "./clean";
import {
  MAX_AGE,
  MAX_NICHES,
  MIN_AGE,
  NICHES,
  SOURCES,
  type CampaignBrief,
  type CreatorProfileData,
  type MyApplication,
  type NicheId,
  type OpenCampaign,
} from "./creator-model";
import { query } from "./db";
import { notifyCompany } from "./notify";
import { CAMPAIGN_LIVE, creatorLive } from "./visibility";

// Tudo o que a área do criador lê e grava. Cada função recebe o id da conta já confirmado
// pela sessão: nunca um id vindo do browser.

/* ---------------- Perfil ---------------- */

interface ProfileRow {
  name: string;
  handle: string;
  birth_year: number | null;
  niches: string[];
  location: string;
  platforms: string[];
  avatar: string | null;
  onboarded_at: Date | null;
  email_alerts: boolean;
}

const ageOf = (birthYear: number | null) => (birthYear ? new Date().getFullYear() - birthYear : null);

export async function getProfile(accountId: string): Promise<CreatorProfileData | null> {
  const { rows } = await query<ProfileRow>(
    "select name, handle, birth_year, niches, location, platforms, avatar, onboarded_at, email_alerts from nuvi.creators where id = $1",
    [accountId],
  );
  const r = rows[0];
  if (!r) return null;
  return {
    name: r.name,
    handle: r.handle,
    age: ageOf(r.birth_year),
    niches: r.niches.filter((n): n is NicheId => NICHES.some((x) => x.id === n)),
    province: r.location,
    platforms: r.platforms.filter((p): p is PlatformId => PLATFORMS.some((x) => x.id === p)),
    avatar: r.avatar,
    onboarded: r.onboarded_at !== null,
    emailAlerts: r.email_alerts,
  };
}

/** O que o browser pode mudar no perfil, já validado. `avatar` e `platforms` undefined = não mexer. */
function cleanProfile(body: Record<string, unknown>) {
  const name = text(body.name, 60).replace(/\s+/g, " ").trim();
  if (name.length < 2) throw new ApiError(400, "Escreve o teu nome.");
  const age = Number(body.age);
  if (!Number.isInteger(age) || age < MIN_AGE || age > MAX_AGE + 30) throw new ApiError(400, "Escolhe a tua idade.");
  const niches = [...new Set(Array.isArray(body.niches) ? body.niches : [])].filter((n): n is NicheId => NICHES.some((x) => x.id === n));
  if (niches.length === 0 || niches.length > MAX_NICHES) throw new ApiError(400, `Escolhe de 1 a ${MAX_NICHES} nichos.`);
  const source = SOURCES.some((s) => s.id === body.source) ? (body.source as string) : null;
  const province = PROVINCES.includes(body.province as string) ? (body.province as string) : "";
  // As redes vêm das ligações oficiais (Conectar); o formulário só as muda se as mandar.
  const platforms = Array.isArray(body.platforms) ? PLATFORMS.map((p) => p.id).filter((id) => (body.platforms as unknown[]).includes(id)) : undefined;
  const avatar = body.avatar === undefined ? undefined : image(body.avatar, 1_400_000);
  return { name, birthYear: new Date().getFullYear() - Math.min(age, MAX_AGE), niches, source, province, platforms, avatar };
}

/** "Ana Costa" → "ana.costa". O @ é único: se já existir, junta um número. */
function handleFrom(name: string, attempt: number) {
  const base =
    name
      .normalize("NFD")
      .replace(/[̀-ͯ]/g, "")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, ".")
      .replace(/^\.+|\.+$/g, "")
      .slice(0, 30) || "criador";
  const padded = base.length < 2 ? `${base}.nuvi` : base;
  return attempt === 0 ? padded : `${padded}.${crypto.randomInt(10, 10_000)}`;
}

/** Cria ou atualiza o perfil. Fica visível às marcas em Descobrir. */
export async function saveProfile(accountId: string, body: Record<string, unknown>) {
  const p = cleanProfile(body);
  const card = { niches: p.niches.map((id) => ({ label: NICHES.find((n) => n.id === id)!.label, icon: NICHES.find((n) => n.id === id)!.icon })) };
  for (let attempt = 0; attempt < 5; attempt++) {
    try {
      await query(
        `insert into nuvi.creators as c
           (id, handle, name, birth_year, niches, source, location, platforms, avatar, card, listed, onboarded_at)
         values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, true, now())
         on conflict (id) do update set
           name = excluded.name,
           birth_year = excluded.birth_year,
           niches = excluded.niches,
           source = coalesce(c.source, excluded.source),
           location = excluded.location,
           platforms = case when $12 then excluded.platforms else c.platforms end,
           avatar = case when $11 then excluded.avatar else c.avatar end,
           card = c.card || excluded.card,
           listed = true,
           onboarded_at = coalesce(c.onboarded_at, now()),
           updated_at = now()`,
        [
          accountId,
          handleFrom(p.name, attempt),
          p.name,
          p.birthYear,
          p.niches,
          p.source,
          p.province,
          p.platforms ?? [],
          p.avatar ?? null,
          JSON.stringify(card),
          p.avatar !== undefined,
          p.platforms !== undefined,
        ],
      );
      return;
    } catch (error) {
      // Só o @ repetido merece outra tentativa.
      if ((error as { constraint?: string }).constraint !== "creators_handle_key") throw error;
    }
  }
  throw new ApiError(409, "Não foi possível criar o teu @. Tenta de novo.");
}

/* ---------------- Campanhas ---------------- */

export interface CampaignRow {
  id: string;
  form: CampaignForm;
  company: string;
  applied?: boolean;
  invited?: boolean;
  saved?: boolean;
  created_at?: Date;
}

export const num = (v: unknown) => (typeof v === "number" && Number.isFinite(v) && v > 0 ? Math.round(v) : 0);

/** Só o que o criador precisa de ver: nada de orçamentos internos, notas ou contactos. */
export function toOpenCampaign(r: CampaignRow): OpenCampaign {
  const f = asObj(r.form) as Partial<CampaignForm>;
  return {
    id: r.id,
    name: text(f.name, 120) || "Campanha",
    brand: text(f.brand, 80) || r.company || "Marca",
    type: f.type ?? null,
    cover: f.cover ? `/api/creator/campaigns/${r.id}/cover` : "",
    platforms: (f.platforms ?? []).filter((p) => PLATFORMS.some((x) => x.id === p)),
    payModel: f.payModel ?? "video",
    payPerVideo: num(f.payPerVideo),
    payPerCreator: num(f.payPerCreator),
    payPer1000: num(f.payPer1000),
    message: text(f.message, 600),
    where: f.nationwide !== false ? "Todo o país" : (f.provinces ?? []).slice(0, 3).join(", "),
    applied: r.applied === true,
    invited: r.invited === true,
    saved: r.saved === true,
    endsOn: f.ongoing === false ? text(f.endsOn, 10) : "",
    createdAt: r.created_at?.toISOString() ?? "",
  };
}

/** Ainda aberta: completa, não arquivada e dentro das datas. */
export const isOpen = (f: Partial<CampaignForm>) => f.ongoing !== false || !f.endsOn || f.endsOn >= isoDay();

export async function listOpenCampaigns(accountId: string): Promise<OpenCampaign[]> {
  const { rows } = await query<CampaignRow>(
    `select ca.id, ca.form - 'cover' || jsonb_build_object('cover', case when ca.form ? 'cover' and ca.form ->> 'cover' <> '' then '1' else '' end) as form,
       co.name as company,
       exists (select 1 from nuvi.applications a where a.campaign_id = ca.id and a.creator_id = $1) as applied,
       exists (select 1 from nuvi.campaign_invites i where i.campaign_id = ca.id and i.creator_id = $1) as invited,
       exists (select 1 from nuvi.campaign_saves v where v.campaign_id = ca.id and v.creator_id = $1) as saved, ca.created_at
     from nuvi.campaigns ca join nuvi.companies co on co.id = ca.company_id
     where ca.ready and not ca.archived and ${CAMPAIGN_LIVE}
     order by ca.updated_at desc limit 60`,
    [accountId],
  );
  return rows.filter((r) => isOpen(r.form)).map(toOpenCampaign);
}

/** A capa de uma campanha aberta, como imagem. null se não houver. */
export async function campaignCover(campaignId: string): Promise<{ type: string; bytes: Buffer } | null> {
  const { rows } = await query<{ cover: string | null }>(
    "select form ->> 'cover' as cover from nuvi.campaigns where id = $1 and ready and not archived",
    [campaignId],
  );
  const match = /^data:(image\/(?:png|jpeg|webp|gif));base64,([A-Za-z0-9+/=]+)$/.exec(rows[0]?.cover ?? "");
  return match ? { type: match[1], bytes: Buffer.from(match[2], "base64") } : null;
}

/** Guarda (ou deixa de guardar) uma campanha aberta, para ver depois em "Guardadas". */
export async function saveCampaign(accountId: string, campaignId: string, saved: boolean) {
  if (!isUuid(campaignId)) return false;
  if (!saved) {
    await query("delete from nuvi.campaign_saves where creator_id = $1 and campaign_id = $2", [accountId, campaignId]);
    return true;
  }
  const { rowCount } = await query(
    `insert into nuvi.campaign_saves (creator_id, campaign_id)
     select $1, ca.id from nuvi.campaigns ca where ca.id = $2 and ca.ready and not ca.archived and ${CAMPAIGN_LIVE}
       and exists (select 1 from nuvi.creators where id = $1)
     on conflict do nothing`,
    [accountId, campaignId],
  );
  return (rowCount ?? 0) > 0 || (await query("select 1 from nuvi.campaign_saves where creator_id = $1 and campaign_id = $2", [accountId, campaignId])).rows.length > 0;
}

/* ---------------- Candidaturas ---------------- */

/** Candidata-se a várias campanhas de uma vez. Repetir não duplica. Devolve quantas são novas. */
export async function apply(accountId: string, campaignIds: string[]): Promise<number> {
  const { rows } = await query<{ n: number; profile: number; who: string | null; added: { company: string; campaign: string }[] }>(
    `with me as (
       select id, name from nuvi.creators where id = $1 and onboarded_at is not null
     ), added as (
       insert into nuvi.applications (campaign_id, creator_id)
       select ca.id, me.id from nuvi.campaigns ca, me
       where ca.id = any($2::uuid[]) and ca.ready and not ca.archived and ${CAMPAIGN_LIVE}
       on conflict (campaign_id, creator_id) do nothing
       returning campaign_id
     ), told as (
       insert into nuvi.activities (company_id, kind, title, detail)
       select ca.company_id, 'candidato', me.name || ' candidatou-se', coalesce(ca.form ->> 'name', '')
       from added join nuvi.campaigns ca on ca.id = added.campaign_id, me
     )
     select (select count(*)::int from added) as n, (select count(*)::int from me) as profile, (select name from me) as who,
       (select coalesce(json_agg(json_build_object('company', ca.company_id, 'campaign', coalesce(ca.form ->> 'name', ''))), '[]')
          from added join nuvi.campaigns ca on ca.id = added.campaign_id) as added`,
    [accountId, campaignIds],
  );
  if (rows[0].profile === 0) throw new ApiError(409, "Completa o teu perfil primeiro.");
  const who = text(rows[0].who, 60) || "Um criador";
  for (const a of rows[0].added) {
    const campaign = text(a.campaign, 120) || "uma campanha";
    void notifyCompany(a.company, {
      title: "Nova candidatura",
      body: `${who} candidatou-se a ${campaign}.`,
      tag: "Candidatura",
      href: "/painel/candidatos",
      facts: [
        { label: "Criador", value: who },
        { label: "Campanha", value: campaign },
      ],
    });
  }
  return rows[0].n;
}

export async function listApplications(accountId: string): Promise<MyApplication[]> {
  const { rows } = await query<CampaignRow & { app_id: string; status: MyApplication["status"]; created_at: Date; archived: boolean }>(
    `select a.id as app_id, a.status, a.created_at, ca.id, ca.archived,
       ca.form - 'cover' || jsonb_build_object('cover', case when ca.form ->> 'cover' <> '' then '1' else '' end) as form,
       co.name as company
     from nuvi.applications a
     join nuvi.campaigns ca on ca.id = a.campaign_id
     join nuvi.companies co on co.id = ca.company_id
     where a.creator_id = $1 order by a.created_at desc limit 100`,
    [accountId],
  );
  return rows.map((r) => {
    const c = toOpenCampaign(r);
    return {
      id: r.app_id,
      status: r.status,
      completed: r.archived,
      appliedAt: r.created_at.toISOString(),
      campaign: {
        id: c.id,
        name: c.name,
        brand: c.brand,
        // Arquivada: a capa deixa de ser servida.
        cover: c.cover,
        type: c.type,
        payModel: c.payModel,
        payPerVideo: c.payPerVideo,
        payPerCreator: c.payPerCreator,
        payPer1000: c.payPer1000,
      },
    };
  });
}

/** Cancela uma candidatura ainda em análise. */
export async function cancelApplication(accountId: string, id: string) {
  if (!isUuid(id)) throw notFound();
  const { rows } = await query<{ status: string }>("select status from nuvi.applications where id = $1 and creator_id = $2", [id, accountId]);
  if (!rows[0]) throw notFound();
  const { rowCount } = await query("delete from nuvi.applications where id = $1 and creator_id = $2 and status = 'pendente'", [id, accountId]);
  if (rowCount !== 1) throw new ApiError(409, "Esta candidatura já foi decidida pela marca.");
}

/** Uma campanha aberta, com o briefing completo, para a página de detalhe. */
export async function getOpenCampaign(accountId: string, campaignId: string): Promise<(OpenCampaign & { brief: CampaignBrief }) | null> {
  if (!isUuid(campaignId)) return null;
  const { rows } = await query<CampaignRow & { archived: boolean; ready: boolean }>(
    `select ca.id, ca.archived or not (${CAMPAIGN_LIVE}) as archived, ca.ready, ca.form - 'cover' || jsonb_build_object('cover', case when ca.form ->> 'cover' <> '' then '1' else '' end) as form,
       co.name as company,
       exists (select 1 from nuvi.applications a where a.campaign_id = ca.id and a.creator_id = $1) as applied,
       exists (select 1 from nuvi.campaign_invites i where i.campaign_id = ca.id and i.creator_id = $1) as invited,
       exists (select 1 from nuvi.campaign_saves v where v.campaign_id = ca.id and v.creator_id = $1) as saved, ca.created_at
     from nuvi.campaigns ca join nuvi.companies co on co.id = ca.company_id where ca.id = $2`,
    [accountId, campaignId],
  );
  const r = rows[0];
  // Uma campanha fechada só abre para quem já se candidatou.
  if (!r || !r.ready || ((r.archived || !isOpen(r.form)) && !r.applied)) return null;
  const f = asObj(r.form) as Partial<CampaignForm>;
  const posts = asObj(f.posts);
  return {
    ...toOpenCampaign(r),
    brief: {
      open: !r.archived && isOpen(f),
      videos: (f.platforms ?? []).reduce((n, p) => n + num(posts[p]), 0),
      duration: text(f.duration, 10),
      language: Array.isArray(f.languages) ? f.languages.map((l) => text(l, 20)).join(", ") : "",
      rights: text(f.rights, 20),
      access: text(f.access, 20),
      destination: text(f.destination, 20),
      startsOn: text(f.startsOn, 10),
      endsOn: f.ongoing === false ? text(f.endsOn, 10) : "",
      payCycle: text(f.payCycle, 20),
      viewsCap: num(f.viewsCap),
      examples: examplesOf(f.examples),
    },
  };
}

/** Dias seguidos com entregas, a acabar hoje ou ontem (hora de Luanda). */
function streakOf(days: string[], today: string): number {
  const set = new Set(days);
  const d = new Date(`${today}T12:00:00Z`);
  if (!set.has(today)) d.setUTCDate(d.getUTCDate() - 1);
  let n = 0;
  while (set.has(d.toISOString().slice(0, 10))) {
    n++;
    d.setUTCDate(d.getUTCDate() - 1);
  }
  return n;
}

/** A maior sequência de dias seguidos com entregas, nos dias dados. */
function bestStreakOf(days: string[]): number {
  const sorted = [...new Set(days)].sort();
  let best = 0;
  let run = 0;
  let prev = 0;
  for (const day of sorted) {
    const t = Date.parse(`${day}T12:00:00Z`);
    run = prev && t - prev === 86_400_000 ? run + 1 : 1;
    best = Math.max(best, run);
    prev = t;
  }
  return best;
}

/**
 * Ganhos em kwanzas e os números do topo: vídeos aprovados, dias seguidos com entregas e o que
 * espera pelo criador. Os pagamentos só são escritos pelo processador, quando existir.
 */
export async function earnings(accountId: string) {
  const { rows } = await query<{
    paid: string;
    pending: string;
    approved: number;
    alerts: number;
    days: string[];
    today: string;
    unread: number;
    unreadMessages: number;
    waitingRequests: number;
    toPublish: number;
    invites: number;
    rating: number;
    ratings: number;
    withdrawn: string;
  }>(
    `select
       (select coalesce(sum(amount_kz) filter (where status = 'pago'), 0) from nuvi.payouts where creator_id = $1) as paid,
       (select coalesce(sum(amount_kz) filter (where status in ('pendente', 'processamento')), 0) from nuvi.payouts where creator_id = $1) as pending,
       (select count(*)::int from nuvi.submissions where creator_id = $1 and status = 'aprovada') as approved,
       (select count(*)::int from nuvi.submissions where creator_id = $1 and status = 'criador')
         + (select count(*)::int from nuvi.applications a join nuvi.campaigns ca on ca.id = a.campaign_id
            where a.creator_id = $1 and a.status = 'aceite' and not ca.archived
              and not exists (select 1 from nuvi.submissions s where s.campaign_id = a.campaign_id and s.creator_id = $1)) as alerts,
       coalesce((select array_agg(distinct to_char(v.created_at at time zone 'Africa/Luanda', 'YYYY-MM-DD'))
          from nuvi.submission_versions v join nuvi.submissions s on s.id = v.submission_id
          where s.creator_id = $1 and v.created_at > now() - interval '400 days'), '{}') as days,
       to_char(now() at time zone 'Africa/Luanda', 'YYYY-MM-DD') as today,
       (select count(*)::int from nuvi.notifications n where n.account_id = $1 and n.read_at is null) as unread,
       (select count(*)::int from nuvi.messages m join nuvi.conversations c on c.id = m.conversation_id
          where c.creator_id = $1 and c.creator_hidden_at is null and m.sender = 'marca' and m.created_at > c.creator_read_at) as "unreadMessages",
       (select count(*)::int from nuvi.creator_requests r where r.creator_id = $1 and r.status = 'criador') as "waitingRequests",
       (select count(*)::int from nuvi.submissions s where s.creator_id = $1 and s.status = 'aprovada' and s.post_url is null) as "toPublish",
       (select count(*)::int from nuvi.campaign_invites i join nuvi.campaigns ca on ca.id = i.campaign_id
          where i.creator_id = $1 and ca.ready and not ca.archived and ${CAMPAIGN_LIVE}
            and not exists (select 1 from nuvi.applications a where a.campaign_id = ca.id and a.creator_id = $1)) as invites,
       (select coalesce(avg(rating), 0)::float8 from nuvi.submissions where creator_id = $1 and rating is not null) as rating,
       (select count(*)::int from nuvi.submissions where creator_id = $1 and rating is not null) as ratings,
       (select coalesce(sum(amount_kz), 0) from nuvi.withdrawals where creator_id = $1 and status <> 'recusado') as withdrawn`,
    [accountId],
  );
  const r = rows[0];
  return {
    paidKz: Number(r.paid),
    pendingKz: Number(r.pending),
    /** O que pode levantar: recebido menos o que já pediu. */
    balanceKz: Math.max(0, Number(r.paid) - Number(r.withdrawn)),
    approvedVideos: r.approved,
    streakDays: streakOf(r.days, r.today),
    // Para a página da Ofensiva: os dias com entregas das últimas semanas, hoje e o recorde.
    streak: {
      today: r.today,
      days: r.days.filter((d) => d >= new Date(Date.parse(`${r.today}T12:00:00Z`) - 42 * 86_400_000).toISOString().slice(0, 10)).sort(),
      best: bestStreakOf(r.days),
    },
    alerts: r.alerts + r.waitingRequests + r.toPublish,
    unread: r.unread,
    unreadMessages: r.unreadMessages,
    toPublish: r.toPublish,
    /** Convites de marcas ainda por responder (o número em Explorar). */
    invites: r.invites,
    rating: Math.round(r.rating * 10) / 10,
    ratings: r.ratings,
  };
}

/* ---------------- Portfólio ---------------- */

/** Os vídeos aprovados (última versão de cada um) e os pagamentos recebidos, para o portfólio. */
export async function portfolio(accountId: string) {
  const [videos, payments] = await Promise.all([
    query<{ id: string; title: string; approvedAt: Date | null; campaign: string | null; brand: string; versionId: string; poster: string | null }>(
      `select s.id, s.title, s.decided_at as "approvedAt", ca.form ->> 'name' as campaign,
         coalesce(nullif(ca.form ->> 'brand', ''), co.name) as brand, v.id as "versionId", v.poster
       from nuvi.submissions s
       join nuvi.campaigns ca on ca.id = s.campaign_id
       join nuvi.companies co on co.id = ca.company_id
       join lateral (
         select id, poster from nuvi.submission_versions where submission_id = s.id order by created_at desc, id desc limit 1
       ) v on true
       where s.creator_id = $1 and s.status = 'aprovada'
       order by s.decided_at desc nulls last limit 60`,
      [accountId],
    ),
    query<{ amount: string; at: Date }>(
      "select amount_kz as amount, coalesce(paid_at, created_at) as at from nuvi.payouts where creator_id = $1 and status = 'pago' order by at desc limit 500",
      [accountId],
    ),
  ]);
  return {
    videos: videos.rows.map((v) => ({
      id: v.id,
      title: text(v.title, 80),
      campaign: text(v.campaign, 120),
      brand: text(v.brand, 80),
      approvedAt: (v.approvedAt ?? new Date(0)).toISOString(),
      src: `/api/videos/${v.versionId}`,
      poster: v.poster,
    })),
    payments: payments.rows.map((p) => ({ amountKz: Number(p.amount), at: p.at.toISOString() })),
  };
}

/* ---------------- O que espera pelo criador ---------------- */

export interface TodoItem {
  kind: "entrega" | "alteracoes" | "link" | "pedido";
  campaignId: string;
  campaign: string;
  brand: string;
  cover: string;
}

/** As pendências do Início, por ordem de urgência: alterações pedidas, vídeos por entregar, links por colar, pedidos devolvidos. */
export async function listTodo(accountId: string): Promise<TodoItem[]> {
  const { rows } = await query<TodoItem & { rank: number }>(
    `with mine as (
       select ca.id, ca.form ->> 'name' as campaign, coalesce(nullif(ca.form ->> 'brand', ''), co.name) as brand,
         case when ca.form ->> 'cover' <> '' then '/api/creator/campaigns/' || ca.id || '/cover' else '' end as cover
       from nuvi.applications a join nuvi.campaigns ca on ca.id = a.campaign_id join nuvi.companies co on co.id = ca.company_id
       where a.creator_id = $1 and a.status = 'aceite' and not ca.archived
     )
     select distinct on (kind, id) kind, id as "campaignId", campaign, brand, cover, rank from (
       select 'alteracoes' as kind, m.*, 1 as rank from mine m where exists (select 1 from nuvi.submissions s where s.campaign_id = m.id and s.creator_id = $1 and s.status = 'criador')
       union all
       select 'entrega', m.*, 2 from mine m where not exists (select 1 from nuvi.submissions s where s.campaign_id = m.id and s.creator_id = $1 and s.status <> 'recusada')
       union all
       select 'link', m.*, 3 from mine m where exists (select 1 from nuvi.submissions s where s.campaign_id = m.id and s.creator_id = $1 and s.status = 'aprovada' and s.post_url is null)
       union all
       select 'pedido', m.*, 4 from mine m where exists (select 1 from nuvi.creator_requests r where r.campaign_id = m.id and r.creator_id = $1 and r.status = 'criador')
     ) t order by kind, id, rank`,
    [accountId],
  );
  return rows
    .sort((a, b) => a.rank - b.rank)
    .slice(0, 8)
    .map((t) => ({ kind: t.kind, campaignId: t.campaignId, cover: t.cover, campaign: text(t.campaign, 120), brand: text(t.brand, 80) }));
}

/** Liga ou desliga os avisos por e-mail. */
export async function setEmailAlerts(accountId: string, on: unknown) {
  if (typeof on !== "boolean") throw new ApiError(400, "Pedido inválido.");
  await query("update nuvi.creators set email_alerts = $2 where id = $1", [accountId, on]);
}

/* ---------------- Página pública ---------------- */

export interface PublicProfile {
  name: string;
  handle: string;
  avatar: string | null;
  province: string;
  niches: NicheId[];
  platforms: PlatformId[];
  social: { platform: string; username: string; followers: number }[];
  approvedVideos: number;
  campaigns: number;
  memberSince: string;
  /** Vídeos aprovados: só a imagem e, quando existe, o link público do post. */
  videos: { id: string; title: string; brand: string; poster: string | null; postUrl: string | null; postPlatform: string | null }[];
}

/** O cartão de visita do criador, sem login. Não expõe o vídeo em si: só o poster e o link do post publicado. */
export async function publicProfile(handle: string): Promise<PublicProfile | null> {
  const h = handle.replace(/^@/, "").toLowerCase();
  if (!/^[a-z0-9._]{2,40}$/.test(h)) return null;
  const { rows } = await query<{
    id: string;
    name: string;
    handle: string;
    avatar: string | null;
    location: string;
    niches: string[];
    platforms: string[];
    created_at: Date;
  }>(
    `select id, name, handle, avatar, location, niches, platforms, created_at from nuvi.creators c where handle = $1 and onboarded_at is not null and ${creatorLive("c")}`,
    [h],
  );
  const r = rows[0];
  if (!r) return null;
  const [social, videos] = await Promise.all([
    query<{ platform: string; username: string; followers: number }>(
      "select platform, username, followers from nuvi.social_accounts where creator_id = $1 order by followers desc",
      [r.id],
    ),
    query<{
      id: string;
      title: string;
      brand: string;
      poster: string | null;
      post_url: string | null;
      post_platform: string | null;
      campaign_id: string;
    }>(
      `select s.id, s.title, coalesce(nullif(ca.form ->> 'brand', ''), co.name) as brand, s.post_url, s.post_platform, s.campaign_id,
         (select poster from nuvi.submission_versions where submission_id = s.id order by created_at desc, id desc limit 1) as poster
       from nuvi.submissions s
       join nuvi.campaigns ca on ca.id = s.campaign_id
       join nuvi.companies co on co.id = ca.company_id
       where s.creator_id = $1 and s.status = 'aprovada'
       order by s.decided_at desc nulls last limit 12`,
      [r.id],
    ),
  ]);
  return {
    name: text(r.name, 60),
    handle: r.handle,
    avatar: r.avatar,
    province: r.location,
    niches: r.niches.filter((n): n is NicheId => NICHES.some((x) => x.id === n)),
    platforms: r.platforms.filter((p): p is PlatformId => PLATFORMS.some((x) => x.id === p)),
    social: social.rows.map((s) => ({ platform: s.platform, username: text(s.username, 60), followers: Number(s.followers) })),
    approvedVideos: videos.rowCount ?? videos.rows.length,
    campaigns: new Set(videos.rows.map((v) => v.campaign_id)).size,
    memberSince: r.created_at.toISOString(),
    videos: videos.rows.map((v) => ({
      id: v.id,
      title: text(v.title, 80),
      brand: text(v.brand, 80),
      poster: v.poster,
      postUrl: v.post_url,
      postPlatform: v.post_platform,
    })),
  };
}
