import "server-only";
import crypto from "crypto";
import type { CampaignForm } from "@/app/components/campaigns/campaign-model";
import { ApiError, isUuid, notFound } from "./brand";
import { asObj, image, text } from "./clean";
import { num, toOpenCampaign, type CampaignRow } from "./creator";
import type { Delivery, DeliveryPage } from "./creator-model";
import { query, transaction } from "./db";
import { notifyCompany } from "./notify";
import { looksLikeVideo, maxVideoBytes, peek, removeObjects, uploadUrl, VIDEO_TYPES, type VideoType } from "./storage";

// Entregas de vídeo do lado do criador. O vídeo vai do browser direto para o Storage:
// 1. `startUpload` confirma que pode enviar e devolve um endereço assinado para um só ficheiro;
// 2. o browser envia o vídeo;
// 3. `finishUpload` confirma o ficheiro guardado e cria a entrega (ou a nova versão).
// Cada passo volta a confirmar que a candidatura foi aceite: nunca confia no browser.

type Q = typeof query;

/** Versões por entrega: chega para várias rondas de alterações. */
const MAX_VERSIONS = 10;
/** Envios pedidos por hora, por criador. */
const UPLOADS_PER_HOUR = 12;
/** Tempo para acabar um envio. O endereço do Storage vale 2 horas. */
const UPLOAD_WINDOW = "3 hours";

interface Mine extends CampaignRow {
  archived: boolean;
  creator: string;
  company_id: string;
}

/** A campanha, só se a candidatura deste criador foi aceite. Com `lock`, bloqueia a candidatura até ao fim da transação. */
async function myCampaign(q: Q, accountId: string, campaignId: string, lock = false): Promise<Mine | null> {
  const { rows } = await q<Mine>(
    `select ca.id, ca.form, co.name as company, ca.archived, ca.company_id, cr.name as creator
     from nuvi.applications a
     join nuvi.campaigns ca on ca.id = a.campaign_id
     join nuvi.companies co on co.id = ca.company_id
     join nuvi.creators cr on cr.id = a.creator_id
     where a.creator_id = $1 and a.campaign_id = $2 and a.status = 'aceite'
     ${lock ? "for update of a" : ""}`,
    [accountId, campaignId],
  );
  return rows[0] ?? null;
}

/** Vídeos que a marca pede a cada criador (pelo menos um). */
function videosOf(form: CampaignForm): number {
  const f = asObj(form) as Partial<CampaignForm>;
  const posts = asObj(f.posts);
  const n = (f.platforms ?? []).reduce((sum, p) => sum + num(posts[p]), 0);
  return Math.min(50, Math.max(1, n));
}

export async function getDeliveries(accountId: string, campaignId: string): Promise<DeliveryPage> {
  if (!isUuid(campaignId)) throw notFound();
  const c = await myCampaign(query, accountId, campaignId);
  if (!c) throw notFound();
  const { rows } = await query<Delivery>(
    `select s.id, s.title, s.status, s.created_at as "createdAt", s.post_url as "postUrl", s.post_platform as "postPlatform",
       coalesce((select json_agg(json_build_object('id', v.id, 'src', '/api/videos/' || v.id, 'poster', v.poster, 'createdAt', v.created_at)
                  order by v.created_at, v.id)
          from nuvi.submission_versions v where v.submission_id = s.id), '[]') as versions,
       coalesce((select json_agg(json_build_object('id', m.id, 'versionId', m.version_id, 'time', m.second, 'text', m.body,
                  'createdAt', m.created_at, 'resolved', m.resolved) order by m.second, m.created_at)
          from nuvi.submission_comments m where m.submission_id = s.id), '[]') as comments
     from nuvi.submissions s
     where s.creator_id = $1 and s.campaign_id = $2
     order by s.created_at, s.id`,
    [accountId, campaignId],
  );
  return {
    campaign: toOpenCampaign(c),
    videos: videosOf(c.form),
    maxBytes: maxVideoBytes(),
    open: !c.archived,
    items: rows.map((r) => ({ ...r, createdAt: new Date(r.createdAt).toISOString() })),
  };
}

/** Confirma que ainda há lugar para este envio. Corre dentro da transação, com a candidatura bloqueada. */
async function checkSlot(q: Q, accountId: string, c: Mine, submissionId: string | null) {
  if (c.archived) throw new ApiError(409, "Esta campanha já terminou.");
  if (submissionId) {
    const { rows } = await q<{ status: string; versions: number }>(
      `select s.status, (select count(*)::int from nuvi.submission_versions v where v.submission_id = s.id) as versions
       from nuvi.submissions s where s.id = $1 and s.creator_id = $2 and s.campaign_id = $3 for update`,
      [submissionId, accountId, c.id],
    );
    if (!rows[0]) throw notFound();
    if (rows[0].status !== "criador") throw new ApiError(409, "Esta entrega não está à espera de uma nova versão.");
    if (rows[0].versions >= MAX_VERSIONS) throw new ApiError(409, "Esta entrega já tem demasiadas versões. Fala com a marca.");
    return rows[0].versions;
  }
  const { rows } = await q<{ n: number }>(
    "select count(*)::int as n from nuvi.submissions where creator_id = $1 and campaign_id = $2 and status <> 'recusada'",
    [accountId, c.id],
  );
  const videos = videosOf(c.form);
  if (rows[0].n >= videos) {
    throw new ApiError(409, videos === 1 ? "Já enviaste o vídeo desta campanha." : `Já enviaste os ${videos} vídeos desta campanha.`);
  }
  return rows[0].n;
}

/** Passo 1: pede um endereço para enviar o vídeo. */
export async function startUpload(accountId: string, body: Record<string, unknown>) {
  const campaignId = body.campaignId;
  const submissionId = body.submissionId ?? null;
  if (!isUuid(campaignId) || (submissionId !== null && !isUuid(submissionId))) throw new ApiError(400, "Pedido inválido.");
  const type = Object.keys(VIDEO_TYPES).find((t) => t === body.type) as VideoType | undefined;
  if (!type) throw new ApiError(400, "Envia um vídeo MP4, MOV ou WebM.");
  const size = body.size;
  const max = maxVideoBytes();
  if (typeof size !== "number" || !Number.isSafeInteger(size) || size <= 0) throw new ApiError(400, "Pedido inválido.");
  if (size > max) throw new ApiError(413, `O vídeo tem de ter até ${Math.round(max / 1024 / 1024)} MB.`);

  const id = crypto.randomUUID();
  const objectKey = `${accountId}/${id}.${VIDEO_TYPES[type]}`;
  await transaction(async (q) => {
    const c = await myCampaign(q, accountId, campaignId, true);
    if (!c) throw notFound();
    const recent = await q<{ n: number }>(
      "select count(*)::int as n from nuvi.uploads where creator_id = $1 and created_at > now() - interval '1 hour'",
      [accountId],
    );
    if (recent.rows[0].n >= UPLOADS_PER_HOUR) throw new ApiError(429, "Muitos envios seguidos. Tenta de novo daqui a pouco.");
    await checkSlot(q, accountId, c, submissionId);
    await q(
      `insert into nuvi.uploads (id, creator_id, campaign_id, submission_id, object_key, mime, size)
       values ($1, $2, $3, $4, $5, $6, $7)`,
      [id, accountId, campaignId, submissionId, objectKey, type, size],
    );
  });

  void cleanStale(accountId);
  return { id, url: await uploadUrl(objectKey), maxBytes: max };
}

/** Apaga os envios deste criador que nunca acabaram. */
async function cleanStale(accountId: string) {
  try {
    const { rows } = await query<{ object_key: string }>(
      `delete from nuvi.uploads where creator_id = $1 and used_at is null and created_at < now() - interval '${UPLOAD_WINDOW}'
       returning object_key`,
      [accountId],
    );
    await removeObjects(rows.map((r) => r.object_key));
  } catch (error) {
    console.error("[Nuvi] Não limpou envios antigos:", (error as Error).message);
  }
}

class AlreadySent extends ApiError {}

interface UploadRow {
  campaign_id: string;
  submission_id: string | null;
  object_key: string;
  mime: VideoType;
  size: string;
}

/** Recusa o ficheiro: apaga-o e gasta o envio, para não ser usado de novo. */
async function reject(uploadId: string, objectKey: string, error: ApiError): Promise<never> {
  await query("update nuvi.uploads set used_at = now() where id = $1", [uploadId]);
  await removeObjects([objectKey]);
  throw error;
}

/** Passo 3: confirma o vídeo guardado e cria a entrega ou a nova versão. */
export async function finishUpload(accountId: string, body: Record<string, unknown>) {
  const uploadId = body.uploadId;
  if (!isUuid(uploadId)) throw new ApiError(400, "Pedido inválido.");
  const title = text(body.title, 80).replace(/\s+/g, " ");
  const poster = image(body.poster, 400_000);

  const { rows } = await query<UploadRow>(
    `select campaign_id, submission_id, object_key, mime, size from nuvi.uploads
     where id = $1 and creator_id = $2 and used_at is null and created_at > now() - interval '${UPLOAD_WINDOW}'`,
    [uploadId, accountId],
  );
  const up = rows[0];
  if (!up) throw new ApiError(404, "Este envio expirou. Envia o vídeo de novo.");

  const file = await peek(up.object_key);
  if (!file) throw new ApiError(409, "O vídeo ainda não chegou. Tenta de novo.");
  if (file.size !== Number(up.size) || file.size > maxVideoBytes() || file.type !== up.mime || !looksLikeVideo(file.head, up.mime)) {
    await reject(uploadId, up.object_key, new ApiError(400, "Este ficheiro não é um vídeo válido."));
  }

  try {
    return await transaction(async (q) => {
      const c = await myCampaign(q, accountId, up.campaign_id, true);
      if (!c) throw notFound();
      const spent = await q("update nuvi.uploads set used_at = now() where id = $1 and used_at is null", [uploadId]);
      if (spent.rowCount !== 1) throw new AlreadySent(409, "Este vídeo já foi enviado.");
      const before = await checkSlot(q, accountId, c, up.submission_id);
      const versionId = crypto.randomUUID();
      let submissionId = up.submission_id;

      if (submissionId) {
        await q("update nuvi.submissions set status = 'rever', decided_at = null where id = $1", [submissionId]);
      } else {
        const created = await q<{ id: string }>(`insert into nuvi.submissions (campaign_id, creator_id, title) values ($1, $2, $3) returning id`, [
          c.id,
          accountId,
          title || `Vídeo ${before + 1}`,
        ]);
        submissionId = created.rows[0].id;
      }
      await q(`insert into nuvi.submission_versions (id, submission_id, src, poster, object_key) values ($1, $2, $3, $4, $5)`, [
        versionId,
        submissionId,
        `/api/videos/${versionId}`,
        poster,
        up.object_key,
      ]);
      await q(`insert into nuvi.activities (company_id, kind, title, detail) values ($1, 'entrega', $2, $3)`, [
        c.company_id,
        `${c.creator} ${up.submission_id ? "enviou uma nova versão" : "enviou um vídeo"}`,
        text(asObj(c.form).name, 120),
      ]);
      return {
        id: submissionId,
        versionId,
        companyId: c.company_id,
        creator: c.creator,
        campaign: text(asObj(c.form).name, 120),
        resend: !!up.submission_id,
      };
    }).then((r) => {
      void notifyCompany(r.companyId, {
        title: r.resend ? "Nova versão para rever" : "Novo vídeo para rever",
        body: `${text(r.creator, 60)} ${r.resend ? "enviou uma nova versão" : "enviou um vídeo"} em ${r.campaign || "uma campanha"}.`,
        tag: "Entrega",
        href: "/painel/entregas",
      });
      return { id: r.id, versionId: r.versionId };
    });
  } catch (error) {
    // Sem lugar ou sem acesso: o vídeo não fica guardado à toa. Se já foi usado por outro pedido,
    // é o dessa entrega e fica. Uma falha da base de dados deixa tentar de novo.
    if (error instanceof ApiError && !(error instanceof AlreadySent)) await reject(uploadId, up.object_key, error);
    throw error;
  }
}

/** O ficheiro de uma versão, se esta conta o pode ver: o criador que o enviou ou a marca da campanha. */
export async function videoKeyFor(versionId: string, accountId: string, role: string): Promise<string | null> {
  if (!isUuid(versionId)) return null;
  const { rows } = await query<{ object_key: string | null }>(
    `select v.object_key from nuvi.submission_versions v
     join nuvi.submissions s on s.id = v.submission_id
     join nuvi.campaigns ca on ca.id = s.campaign_id
     join nuvi.companies co on co.id = ca.company_id
     where v.id = $1 and case $3 when 'criador' then s.creator_id = $2 when 'marca' then co.account_id = $2 when 'admin' then true else false end`,
    [versionId, accountId, role],
  );
  return rows[0]?.object_key ?? null;
}

/* ---------------- Post publicado ---------------- */

const POST_HOSTS: [RegExp, "tiktok" | "instagram" | "facebook" | "youtube" | "whatsapp"][] = [
  [/(^|\.)tiktok\.com$/, "tiktok"],
  [/(^|\.)instagram\.com$/, "instagram"],
  [/(^|\.)(facebook\.com|fb\.watch)$/, "facebook"],
  [/(^|\.)(youtube\.com|youtu\.be)$/, "youtube"],
  [/(^|\.)(whatsapp\.com|wa\.me)$/, "whatsapp"],
];

/** Lê o link de um post numa rede conhecida. null se não for. */
export function parsePostUrl(v: unknown): { url: string; platform: (typeof POST_HOSTS)[number][1] } | null {
  const raw = text(v, 500);
  if (!raw) return null;
  try {
    const u = new URL(/^https?:\/\//i.test(raw) ? raw : `https://${raw}`);
    if (u.protocol !== "https:" || u.username || u.password) return null;
    const host = u.hostname.toLowerCase().replace(/^www\./, "");
    const match = POST_HOSTS.find(([re]) => re.test(host));
    if (!match || u.pathname.length < 2) return null;
    u.hash = "";
    return { url: u.toString(), platform: match[1] };
  } catch {
    return null;
  }
}

/** Depois de aprovado, o criador cola o link do post. Fica na entrega e nos posts da marca. */
export async function setPostLink(accountId: string, submissionId: string, body: Record<string, unknown>) {
  if (!isUuid(submissionId)) throw notFound();
  const raw = text(body.url, 500);
  const post = raw ? parsePostUrl(raw) : null;
  if (raw && !post) throw new ApiError(400, "Cola o link do post no TikTok, Instagram, Facebook, YouTube ou WhatsApp.");
  const own = await query("select 1 from nuvi.submissions where id = $1 and creator_id = $2", [submissionId, accountId]);
  if (!own.rows[0]) throw notFound();
  const { rows } = await query<{ company_id: string; title: string; name: string; creator: string; handle: string }>(
    `update nuvi.submissions s set post_url = $3::text, post_platform = $4::text, posted_at = case when $3::text is null then null else now() end
     from nuvi.campaigns ca, nuvi.creators cr
     where ca.id = s.campaign_id and cr.id = s.creator_id and s.id = $1 and s.creator_id = $2 and s.status = 'aprovada'
     returning ca.company_id, s.title, ca.form ->> 'name' as name, cr.name as creator, cr.handle`,
    [submissionId, accountId, post?.url ?? null, post?.platform ?? null],
  );
  const r = rows[0];
  if (!r) throw new ApiError(409, "Só podes pôr o link num vídeo aprovado.");
  // Um post por entrega: apagar o link apaga o post; pôr outro substitui-o.
  await query("delete from nuvi.posts where company_id = $1 and creator_id = $2 and title = $3", [r.company_id, accountId, r.title]);
  if (post) {
    await query("insert into nuvi.posts (company_id, creator_id, title, handle, platform) values ($1, $2, $3, $4, $5)", [
      r.company_id,
      accountId,
      r.title,
      r.handle,
      post.platform,
    ]);
    void notifyCompany(r.company_id, {
      title: "Vídeo publicado",
      body: `${text(r.creator, 60)} publicou ${text(r.title, 80)} de ${text(r.name, 120) || "uma campanha"}.`,
      tag: "Publicação",
      href: "/painel/entregas",
    });
  }
  return { url: post?.url ?? null, platform: post?.platform ?? null };
}
