import { brandRoute } from "@/lib/brand";
import { query } from "@/lib/db";

export const GET = brandRoute<{ company: string }>({}, async ({ companyId }) => {
  const { rows } = await query(
    "select key as id, name, handle from nuvi.contacts where company_id = $1 order by created_at, key",
    [companyId]
  );
  return { items: rows };
});
