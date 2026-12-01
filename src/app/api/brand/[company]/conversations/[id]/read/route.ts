import { brandRoute, isKey, notFound } from "@/lib/brand";
import { pastDate } from "@/lib/clean";
import { query } from "@/lib/db";

/** Marca como lida até à hora indicada, para não esconder uma mensagem que chegue entretanto. */
export const PUT = brandRoute<{ company: string; id: string }>({ body: true }, async ({ companyId, params, body }) => {
  if (!isKey(params.id)) throw notFound();
  await query(
    `update nuvi.conversations set brand_read_at = greatest(brand_read_at, coalesce($3::timestamptz, now()))
     where company_id = $1 and key = $2`,
    [companyId, params.id, pastDate(body.until)]
  );
});
