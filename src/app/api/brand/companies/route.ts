import { brandRoute } from "@/lib/brand";
import { query } from "@/lib/db";

/** As empresas da conta, com a principal primeiro, e depois as partilhadas pela equipa. */
export const GET = brandRoute({}, async ({ account }) => {
  const { rows } = await query(
    `select id, name from (
       select key as id, name, key <> 'main' as other, created_at as at, false as shared from nuvi.companies where account_id = $1
       union all
       select m.member_key, c.name, true, m.accepted_at, true from nuvi.team_members m join nuvi.companies c on c.id = m.company_id
       where m.account_id = $1
     ) x order by other, shared, at`,
    [account.accountId]
  );
  return { companies: rows };
});
