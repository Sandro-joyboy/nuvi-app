import { brandRoute, isKey } from "@/lib/brand";
import { query } from "@/lib/db";

/** Poucas de cada vez: cada uma pode levar uma capa, e o Vercel limita as respostas a 4,5 MB. */
const PAGE = 5;

/** Campanhas da empresa, das mais recentes para as mais antigas. `?after=` pede as seguintes. */
export const GET = brandRoute<{ company: string }>({}, async ({ companyId, request }) => {
  const after = request.nextUrl.searchParams.get("after");
  const { rows } = await query<{ id: string }>(
    `select c.key as id, c.created_at as "createdAt", c.archived, c.form from nuvi.campaigns c
     where c.company_id = $1 and ($2::text is null or (c.created_at, c.id) <
       (select a.created_at, a.id from nuvi.campaigns a where a.company_id = $1 and a.key = $2))
     order by c.created_at desc, c.id desc limit $3`,
    [companyId, isKey(after) ? after : null, PAGE + 1]
  );
  const items = rows.slice(0, PAGE);
  return { items, next: rows.length > PAGE ? items[PAGE - 1].id : null };
});
