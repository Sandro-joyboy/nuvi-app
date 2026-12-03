import { brandRoute, idsOf } from "@/lib/brand";
import { query } from "@/lib/db";

type P = { company: string };

export const GET = brandRoute<P>({}, async ({ companyId }) => {
  const { rows } = await query(
    `select id, title, body, tag, href, read_at is not null as read from nuvi.notifications
     where company_id = $1 order by created_at desc limit 100`,
    [companyId],
  );
  return { items: rows };
});

/** Marca como lidas: { ids }. */
export const PATCH = brandRoute<P>({ body: true }, async ({ companyId, body }) => {
  await query("update nuvi.notifications set read_at = coalesce(read_at, now()) where company_id = $1 and id = any($2::uuid[])", [
    companyId,
    idsOf(body.ids),
  ]);
});
