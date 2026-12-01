import { ApiError, idsOf, notFound } from "./brand";
import { query } from "./db";

// Candidatos, pedidos e entregas: o que os criadores enviam e a marca decide.
// Todas as consultas passam pela campanha para confirmar que é desta empresa.

const PERSON = `json_build_object('name', cr.name, 'handle', cr.handle, 'avatar', cr.avatar)`;
const CAMPAIGN = `json_build_object('id', ca.key, 'name', ca.form ->> 'name')`;
const FROM = `join nuvi.campaigns ca on ca.id = w.campaign_id join nuvi.creators cr on cr.id = w.creator_id
  where ca.company_id = $1 order by w.created_at desc limit 500`;

export const listApplicants = async (companyId: string) =>
  (
    await query(
      `select w.id, ${PERSON} as creator, ${CAMPAIGN} as campaign, w.created_at as "appliedAt", cr.location,
         cr.platforms, w.fit, w.status, w.samples,
         case when cr.created_at > now() - interval '30 days' then cr.created_at end as "newSince"
       from nuvi.applications w ${FROM}`,
      [companyId]
    )
  ).rows;

export const listRequests = async (companyId: string) =>
  (
    await query(
      `select w.id, ${PERSON} as creator, ${CAMPAIGN} as campaign, coalesce(ca.form ->> 'brand', '') as brand,
         w.created_at as "requestedAt", w.status, w.item
       from nuvi.creator_requests w ${FROM}`,
      [companyId]
    )
  ).rows;

export const listSubmissions = async (companyId: string, accountId: string) =>
  (
    await query(
      `select w.id, w.title, ${PERSON} as creator, ${CAMPAIGN} as campaign, w.created_at as "submittedAt", w.status,
         (select json_agg(json_build_object('id', v.id, 'src', v.src, 'poster', v.poster) order by v.created_at, v.id)
            from nuvi.submission_versions v where v.submission_id = w.id) as versions,
         coalesce((select json_agg(json_build_object(
              'id', c.id, 'versionId', c.version_id, 'mine', c.author_id = $2,
              'author', case when c.author_id = $2 then 'Tu' else cr.name end,
              'time', c.second, 'text', c.body, 'createdAt', c.created_at, 'resolved', c.resolved) order by c.created_at)
            from nuvi.submission_comments c where c.submission_id = w.id), '[]') as comments
       from nuvi.submissions w ${FROM}`,
      [companyId, accountId]
    )
    // Uma entrega sem vídeo ainda não está pronta para rever.
  ).rows.filter((s) => s.versions);

const WORK = {
  applicants: { table: "applications", allowed: ["pendente", "aceite", "recusado"] },
  requests: { table: "creator_requests", allowed: ["pendente", "aprovado", "recusado"] },
  submissions: { table: "submissions", allowed: ["rever", "criador", "aprovada", "recusada"] },
} as const;

/** Decide um ou vários. Ou muda todos, ou nenhum: basta um não ser desta empresa para recusar. */
export async function decide(kind: keyof typeof WORK, companyId: string, body: Record<string, unknown>) {
  const { table, allowed } = WORK[kind];
  const ids = idsOf(body.ids);
  const status = allowed.find((s) => s === body.status);
  if (!status) throw new ApiError(400, "Escolhe uma decisão válida.");
  // `table` vem da lista acima, nunca do pedido. Um pedido que espera pelo criador só muda do lado dele.
  const waiting = kind === "requests" ? "and w.status <> 'criador'" : "";
  const { rowCount } = await query(
    `with mine as (
       select w.id from nuvi.${table} w join nuvi.campaigns ca on ca.id = w.campaign_id
       where ca.company_id = $1 and w.id = any($2::uuid[]) ${waiting}
       for update of w
     )
     update nuvi.${table} w
     set status = $3, decided_at = case when $3 in ('pendente', 'rever') then null else now() end
     from mine where w.id = mine.id and (select count(*) from mine) = $4`,
    [companyId, ids, status, ids.length]
  );
  if (rowCount !== ids.length) throw notFound();
}
