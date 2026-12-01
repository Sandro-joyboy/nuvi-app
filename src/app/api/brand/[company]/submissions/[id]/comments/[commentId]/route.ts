import { ApiError, brandRoute, isUuid, notFound } from "@/lib/brand";
import { text } from "@/lib/clean";
import { query } from "@/lib/db";

type P = { company: string; id: string; commentId: string };

/** Comenta um segundo do vídeo. Repetir o pedido não duplica o comentário. */
export const PUT = brandRoute<P>({ body: true }, async ({ companyId, account, params, body }) => {
  const { id, commentId } = params;
  const { versionId, time } = body;
  const comment = text(body.text, 2000);
  if (!isUuid(id) || !isUuid(commentId)) throw notFound();
  if (!isUuid(versionId) || !comment || !Number.isInteger(time) || (time as number) < 0 || (time as number) > 86_400) {
    throw new ApiError(400, "Comentário inválido.");
  }
  const { rows } = await query<{ found: boolean }>(
    `with target as (
       select s.id from nuvi.submissions s join nuvi.campaigns ca on ca.id = s.campaign_id
       join nuvi.submission_versions v on v.submission_id = s.id and v.id = $3
       where ca.company_id = $1 and s.id = $2
     ), added as (
       insert into nuvi.submission_comments (id, submission_id, version_id, author_id, second, body)
       select $4, id, $3, $5, $6, $7 from target
       on conflict (submission_id, id) do nothing
     )
     select exists (select 1 from target) as found`,
    [companyId, id, versionId, commentId, account.accountId, time, comment]
  );
  if (!rows[0].found) throw notFound();
});

/** Marca como resolvido, ou volta a abrir. */
export const PATCH = brandRoute<P>({ body: true }, async ({ companyId, params, body }) => {
  if (!isUuid(params.id) || !isUuid(params.commentId)) throw notFound();
  if (typeof body.resolved !== "boolean") throw new ApiError(400, "Pedido inválido.");
  const { rowCount } = await query(
    `update nuvi.submission_comments c set resolved = $4
     from nuvi.submissions s join nuvi.campaigns ca on ca.id = s.campaign_id
     where c.submission_id = s.id and ca.company_id = $1 and s.id = $2 and c.id = $3`,
    [companyId, params.id, params.commentId, body.resolved]
  );
  if (rowCount !== 1) throw notFound();
});
