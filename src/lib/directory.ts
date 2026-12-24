import "server-only";
import { PLATFORMS, type CampaignForm, type PlatformId } from "@/app/components/campaigns/campaign-model";
import { ApiError, isKey, notFound } from "./brand";
import { text } from "./clean";
import { isOpen } from "./creator";
import { NICHES, type NicheId } from "./creator-model";
import { query, transaction } from "./db";
import type { CreatorProfileForBrand, DirectoryCreator, InviteCampaign } from "./directory-model";
import { notifyCreator } from "./notify";
import { CAMPAIGN_LIVE, creatorLive } from "./visibility";

// Descobrir: os criadores que publicaram o perfil, com o que fizeram na Nuvi.
// Nunca devolve e-mails, idade exata nem dados da conta.

/** Convites por marca em 24 horas, para não virar spam. */
export const DAILY_INVITES = 30;

interface Row {
  id: string;
  name: string;
  handle: string;
  avatar: string | null;
  location: string;
  niches: string[];
  platforms: string[];
  created_at: Date;
  followers: string;
  approved: number;
  rating: string | null;
  ratings: number;
  invited: string[];
  applied: string[];
}

const STATS = `
  coalesce((select sum(followers) from nuvi.social_accounts s where s.creator_id = cr.id), 0) as followers,
  (select count(*)::int from nuvi.submissions s where s.creator_id = cr.id and s.status = 'aprovada') as approved,
  (select round(avg(rating), 1) from nuvi.submissions s where s.creator_id = cr.id and s.rating is not null) as rating,
  (select count(*)::int from nuvi.submissions s where s.creator_id = cr.id and s.rating is not null) as ratings,
  coalesce((select array_agg(ca.key order by i.created_at) from nuvi.campaign_invites i join nuvi.campaigns ca on ca.id = i.campaign_id
            where i.creator_id = cr.id and ca.company_id = $1), '{}') as invited,
  coalesce((select array_agg(ca.key) from nuvi.applications a join nuvi.campaigns ca on ca.id = a.campaign_id
            where a.creator_id = cr.id and ca.company_id = $1), '{}') as applied`;

const toCreator = (r: Row): DirectoryCreator => ({
  id: r.id,
  name: text(r.name, 60),
  handle: r.handle,
  avatar: r.avatar,
  province: r.location,
  niches: r.niches.filter((n): n is NicheId => NICHES.some((x) => x.id === n)),
  platforms: r.platforms.filter((p): p is PlatformId => PLATFORMS.some((x) => x.id === p)),
  followers: Number(r.followers),
  approved: r.approved,
  rating: r.rating === null ? null : Number(r.rating),
  ratings: r.ratings,
  joinedAt: r.created_at.toISOString(),
  invitedTo: r.invited,
  appliedTo: r.applied,
});

/** As campanhas desta marca abertas a candidaturas (e por isso a convites). */
async function openCampaigns(companyId: string): Promise<InviteCampaign[]> {
  const { rows } = await query<{ key: string; form: Partial<CampaignForm> }>(
    `select key, form - 'cover' as form from nuvi.campaigns ca where company_id = $1 and ready and not archived and ${CAMPAIGN_LIVE} order by updated_at desc limit 50`,
    [companyId],
  );
  return rows.filter((r) => isOpen(r.form)).map((r) => ({ id: r.key, name: text(r.form.name, 120) || "Campanha" }));
}

export async function listDirectory(companyId: string) {
  const [creators, campaigns, sent] = await Promise.all([
    query<Row>(
      `select cr.id, cr.name, cr.handle, cr.avatar, cr.location, cr.niches, cr.platforms, cr.created_at, ${STATS}
       from nuvi.creators cr where cr.listed and cr.onboarded_at is not null and ${creatorLive("cr")}
       order by cr.created_at desc limit 300`,
      [companyId],
    ),
    openCampaigns(companyId),
    invitesToday(companyId),
  ]);
  return { items: creators.rows.map(toCreator), campaigns, invitesLeft: Math.max(0, DAILY_INVITES - sent) };
}

async function invitesToday(companyId: string) {
  const { rows } = await query<{ n: number }>(
    `select count(*)::int as n from nuvi.campaign_invites i join nuvi.campaigns ca on ca.id = i.campaign_id
     where ca.company_id = $1 and i.created_at > now() - interval '24 hours'`,
    [companyId],
  );
  return rows[0].n;
}

const cleanHandle = (h: string) => {
  const handle = decodeURIComponent(h).replace(/^@/, "").toLowerCase();
  if (!/^[a-z0-9._]{2,40}$/.test(handle)) throw notFound();
  return handle;
};

/**
 * O perfil completo para a marca. Abre se o criador está em Descobrir ou se já tem ligação a esta
 * marca (candidatou-se a uma campanha dela ou falam por mensagens).
 */
export async function creatorForBrand(companyId: string, rawHandle: string): Promise<CreatorProfileForBrand> {
  const handle = cleanHandle(rawHandle);
  const { rows } = await query<Row>(
    `select cr.id, cr.name, cr.handle, cr.avatar, cr.location, cr.niches, cr.platforms, cr.created_at, ${STATS}
     from nuvi.creators cr
     where cr.handle = $2 and cr.onboarded_at is not null
       and ${creatorLive("cr")} and (
       cr.listed
       or exists (select 1 from nuvi.applications a join nuvi.campaigns ca on ca.id = a.campaign_id where a.creator_id = cr.id and ca.company_id = $1)
       or exists (select 1 from nuvi.conversations c where c.creator_id = cr.id and c.company_id = $1)
     )`,
    [companyId, handle],
  );
  const r = rows[0];
  if (!r) throw notFound();
  const [social, videos, withUs] = await Promise.all([
    query<{ platform: string; username: string; followers: string }>(
      "select platform, username, followers from nuvi.social_accounts where creator_id = $1 order by followers desc",
      [r.id],
    ),
    query<{ id: string; title: string; brand: string; poster: string | null; post_url: string | null; version_id: string; ours: boolean }>(
      `select s.id, s.title, coalesce(nullif(ca.form ->> 'brand', ''), co.name) as brand, s.post_url, v.id as version_id, v.poster,
         ca.company_id = $2 as ours
       from nuvi.submissions s
       join nuvi.campaigns ca on ca.id = s.campaign_id
       join nuvi.companies co on co.id = ca.company_id
       join lateral (
         select id, poster from nuvi.submission_versions where submission_id = s.id order by created_at desc, id desc limit 1
       ) v on true
       where s.creator_id = $1 and s.status = 'aprovada'
       order by s.decided_at desc nulls last limit 12`,
      [r.id, companyId],
    ),
    query<{ campaign: string | null; status: "pendente" | "aceite" | "recusado"; created_at: Date }>(
      `select ca.form ->> 'name' as campaign, a.status, a.created_at
       from nuvi.applications a join nuvi.campaigns ca on ca.id = a.campaign_id
       where a.creator_id = $1 and ca.company_id = $2 order by a.created_at desc limit 20`,
      [r.id, companyId],
    ),
  ]);
  return {
    ...toCreator(r),
    social: social.rows.map((s) => ({ platform: s.platform, username: text(s.username, 60), followers: Number(s.followers) })),
    // O vídeo em si só abre para a marca que o pagou; dos outros, a imagem e o link do post público.
    videos: videos.rows.map((v) => ({
      id: v.id,
      title: text(v.title, 80),
      brand: text(v.brand, 80),
      poster: v.poster,
      postUrl: v.post_url,
      src: v.ours ? `/api/videos/${v.version_id}` : null,
      ours: v.ours,
    })),
    withUs: withUs.rows.map((a) => ({ campaign: text(a.campaign, 120) || "Campanha", status: a.status, at: a.created_at.toISOString() })),
  };
}

/** Convida o criador para uma campanha aberta desta marca. Ele recebe o aviso e decide se se candidata. */
export async function inviteCreator(companyId: string, rawHandle: string, body: Record<string, unknown>) {
  const handle = cleanHandle(rawHandle);
  if (!isKey(body.campaign)) throw new ApiError(400, "Escolhe a campanha.");
  const sent = await transaction(async (q) => {
    // Um convite de cada vez por marca: a contagem do limite não pode ser ultrapassada em paralelo.
    await q("select pg_advisory_xact_lock(hashtext('invites:' || $1))", [companyId]);
    const creator = await q<{ id: string }>(
      `select id from nuvi.creators cr where handle = $1 and listed and onboarded_at is not null and ${creatorLive("cr")}`,
      [handle],
    );
    if (!creator.rows[0]) throw notFound();
    const campaign = await q<{ id: string; form: Partial<CampaignForm>; brand: string }>(
      `select ca.id, ca.form - 'cover' as form, coalesce(nullif(ca.form ->> 'brand', ''), co.name) as brand
       from nuvi.campaigns ca join nuvi.companies co on co.id = ca.company_id
       where ca.company_id = $1 and ca.key = $2 and ca.ready and not ca.archived and ${CAMPAIGN_LIVE}`,
      [companyId, body.campaign],
    );
    const c = campaign.rows[0];
    if (!c || !isOpen(c.form)) throw new ApiError(409, "Esta campanha já não está aberta a candidaturas.");
    const applied = await q("select 1 from nuvi.applications where campaign_id = $1 and creator_id = $2", [c.id, creator.rows[0].id]);
    if (applied.rowCount) throw new ApiError(409, "Este criador já se candidatou a esta campanha.");
    const today = await q<{ n: number }>(
      `select count(*)::int as n from nuvi.campaign_invites i join nuvi.campaigns ca on ca.id = i.campaign_id
       where ca.company_id = $1 and i.created_at > now() - interval '24 hours'`,
      [companyId],
    );
    if (today.rows[0].n >= DAILY_INVITES) throw new ApiError(429, `Já enviaste ${DAILY_INVITES} convites nas últimas 24 horas. Tenta amanhã.`);
    const added = await q("insert into nuvi.campaign_invites (campaign_id, creator_id) values ($1, $2) on conflict do nothing", [
      c.id,
      creator.rows[0].id,
    ]);
    if (!added.rowCount) throw new ApiError(409, "Já convidaste este criador para esta campanha.");
    return {
      creatorId: creator.rows[0].id,
      campaignId: c.id,
      campaign: text(c.form.name, 120) || "a campanha",
      brand: text(c.brand, 80) || "Uma marca",
      left: DAILY_INVITES - today.rows[0].n - 1,
    };
  });
  void notifyCreator(sent.creatorId, {
    title: "Convite para uma campanha",
    body: `${sent.brand} convidou-te para ${sent.campaign}. Vê o briefing e candidata-te se te interessar.`,
    tag: "Convite",
    href: `/criador/explorar?c=${sent.campaignId}`,
    facts: [
      { label: "Campanha", value: sent.campaign },
      { label: "Marca", value: sent.brand },
    ],
  });
  return { invitesLeft: sent.left };
}
