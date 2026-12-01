import { brandRoute, isKey, notFound } from "@/lib/brand";
import { query } from "@/lib/db";

/** Cancela o convite: o link deixa logo de funcionar. */
export const DELETE = brandRoute<{ company: string; id: string }>({}, async ({ companyId, params }) => {
  if (!isKey(params.id)) throw notFound();
  const { rowCount } = await query(
    "update nuvi.invites set revoked_at = coalesce(revoked_at, now()) where company_id = $1 and id = $2",
    [companyId, params.id]
  );
  if (rowCount !== 1) throw notFound();
});
