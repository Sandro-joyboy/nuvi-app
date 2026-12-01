import { brandRoute } from "@/lib/brand";
import { query } from "@/lib/db";

/** As empresas da conta, com a principal primeiro. */
export const GET = brandRoute({}, async ({ account }) => {
  const { rows } = await query(
    "select key as id, name from nuvi.companies where account_id = $1 order by key <> 'main', created_at",
    [account.accountId]
  );
  return { companies: rows };
});
