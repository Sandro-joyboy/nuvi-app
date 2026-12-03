import { ApiError, brandRoute, isUuid, notFound } from "@/lib/brand";
import { query } from "@/lib/db";

/** A marca avalia o criador por um vídeo aprovado: { rating: 1..5 } (null remove). */
export const PATCH = brandRoute<{ company: string; id: string }>({ body: true }, async ({ companyId, params, body }) => {
  if (!isUuid(params.id)) throw notFound();
  const rating = body.rating;
  if (rating !== null && !(Number.isInteger(rating) && (rating as number) >= 1 && (rating as number) <= 5))
    throw new ApiError(400, "Escolhe de 1 a 5 estrelas.");
  const { rowCount } = await query(
    `update nuvi.submissions s set rating = $3::smallint, rated_at = case when $3::smallint is null then null else now() end
     from nuvi.campaigns ca where ca.id = s.campaign_id and ca.company_id = $1 and s.id = $2 and s.status = 'aprovada'`,
    [companyId, params.id, rating],
  );
  if (rowCount !== 1) throw new ApiError(409, "Só podes avaliar vídeos aprovados.");
});
