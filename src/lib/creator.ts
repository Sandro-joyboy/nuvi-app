import "server-only";
import crypto from "crypto";
import { PLATFORMS, PROVINCES, isoDay, type CampaignForm, type PlatformId } from "@/app/components/campaigns/campaign-model";
import { ApiError } from "./brand";
import { asObj, image, text } from "./clean";
import {
  MAX_AGE,
  MAX_NICHES,
  MIN_AGE,
  NICHES,
  SOURCES,
  type CreatorProfileData,
  type MyApplication,
  type NicheId,
  type OpenCampaign,
} from "./creator-model";
import { query } from "./db";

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
}

const ageOf = (birthYear: number | null) => (birthYear ? new Date().getFullYear() - birthYear : null);

export async function getProfile(accountId: string): Promise<CreatorProfileData | null> {
  const { rows } = await query<ProfileRow>(
    "select name, handle, birth_year, niches, location, platforms, avatar, onboarded_at from nuvi.creators where id = $1",
    [accountId]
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
  };
}

/** O que o browser pode mudar no perfil, já validado. `avatar` undefined = não mexer. */
function cleanProfile(body: Record<string, unknown>) {
  const name = text(body.name, 60).replace(/\s+/g, " ").trim();
  if (name.length < 2) throw new ApiError(400, "Escreve o teu nome.");
  const age = Number(body.age);
  if (!Number.isInteger(age) || age < MIN_AGE || age > MAX_AGE + 30) throw new ApiError(400, "Escolhe a tua idade.");
  const niches = [...new Set(Array.isArray(body.niches) ? body.niches : [])].filter((n): n is NicheId =>
    NICHES.some((x) => x.id === n)
  );
  if (niches.length === 0 || niches.length > MAX_NICHES) throw new ApiError(400, `Escolhe de 1 a ${MAX_NICHES} nichos.`);
  const source = SOURCES.some((s) => s.id === body.source) ? (body.source as string) : null;
  const province = PROVINCES.includes(body.province as string) ? (body.province as string) : "";
  const platforms = PLATFORMS.map((p) => p.id).filter((id) => Array.isArray(body.platforms) && body.platforms.includes(id));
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
           platforms = excluded.platforms,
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
          p.platforms,
          p.avatar ?? null,
          JSON.stringify(card),
          p.avatar !== undefined,
        ]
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
  };
}

/** Ainda aberta: completa, não arquivada e dentro das datas. */
const isOpen = (f: Partial<CampaignForm>) => f.ongoing !== false || !f.endsOn || f.endsOn >= isoDay();

export async function listOpenCampaigns(accountId: string): Promise<OpenCampaign[]> {
  const { rows } = await query<CampaignRow>(
    `select ca.id, ca.form - 'cover' || jsonb_build_object('cover', case when ca.form ? 'cover' and ca.form ->> 'cover' <> '' then '1' else '' end) as form,
       co.name as company,
       exists (select 1 from nuvi.applications a where a.campaign_id = ca.id and a.creator_id = $1) as applied
     from nuvi.campaigns ca join nuvi.companies co on co.id = ca.company_id
     where ca.ready and not ca.archived
     order by ca.updated_at desc limit 60`,
    [accountId]
  );
  return rows.filter((r) => isOpen(r.form)).map(toOpenCampaign);
}

/** A capa de uma campanha aberta, como imagem. null se não houver. */
export async function campaignCover(campaignId: string): Promise<{ type: string; bytes: Buffer } | null> {
  const { rows } = await query<{ cover: string | null }>(
    "select form ->> 'cover' as cover from nuvi.campaigns where id = $1 and ready and not archived",
    [campaignId]
  );
  const match = /^data:(image\/(?:png|jpeg|webp|gif));base64,([A-Za-z0-9+/=]+)$/.exec(rows[0]?.cover ?? "");
  return match ? { type: match[1], bytes: Buffer.from(match[2], "base64") } : null;
}

/* ---------------- Candidaturas ---------------- */

/** Candidata-se a várias campanhas de uma vez. Repetir não duplica. Devolve quantas são novas. */
export async function apply(accountId: string, campaignIds: string[]): Promise<number> {
  const { rows } = await query<{ n: number; profile: number }>(
    `with me as (
       select id, name from nuvi.creators where id = $1 and onboarded_at is not null
     ), added as (
       insert into nuvi.applications (campaign_id, creator_id)
       select ca.id, me.id from nuvi.campaigns ca, me
       where ca.id = any($2::uuid[]) and ca.ready and not ca.archived
       on conflict (campaign_id, creator_id) do nothing
       returning campaign_id
     ), told as (
       insert into nuvi.activities (company_id, kind, title, detail)
       select ca.company_id, 'candidato', me.name || ' candidatou-se', coalesce(ca.form ->> 'name', '')
       from added join nuvi.campaigns ca on ca.id = added.campaign_id, me
     )
     select (select count(*)::int from added) as n, (select count(*)::int from me) as profile`,
    [accountId, campaignIds]
  );
  if (rows[0].profile === 0) throw new ApiError(409, "Completa o teu perfil primeiro.");
  return rows[0].n;
}

export async function listApplications(accountId: string): Promise<MyApplication[]> {
  const { rows } = await query<CampaignRow & { app_id: string; status: MyApplication["status"]; created_at: Date }>(
    `select a.id as app_id, a.status, a.created_at, ca.id,
       ca.form - 'cover' || jsonb_build_object('cover', case when ca.form ->> 'cover' <> '' then '1' else '' end) as form,
       co.name as company
     from nuvi.applications a
     join nuvi.campaigns ca on ca.id = a.campaign_id
     join nuvi.companies co on co.id = ca.company_id
     where a.creator_id = $1 order by a.created_at desc limit 100`,
    [accountId]
  );
  return rows.map((r) => {
    const c = toOpenCampaign(r);
    return {
      id: r.app_id,
      status: r.status,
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

/** Ganhos em kwanzas. Os pagamentos só são escritos pelo processador, quando existir. */
export async function earnings(accountId: string) {
  const { rows } = await query<{ paid: string; pending: string; approved: number }>(
    `select coalesce(sum(amount_kz) filter (where status = 'pago'), 0) as paid,
            coalesce(sum(amount_kz) filter (where status in ('pendente', 'processamento')), 0) as pending,
            (select count(*)::int from nuvi.submissions where creator_id = $1 and status = 'aprovada') as approved
     from nuvi.payouts where creator_id = $1`,
    [accountId]
  );
  return { paidKz: Number(rows[0].paid), pendingKz: Number(rows[0].pending), approvedVideos: rows[0].approved };
}
