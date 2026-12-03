import { accountRoute } from "@/lib/account";
import { idsOf } from "@/lib/brand";
import { query } from "@/lib/db";

const options = { role: "criador", limit: { reads: 1200, writes: 200 } } as const;

/** Os avisos deste criador (os 100 mais recentes). */
export const GET = accountRoute(async ({ account }) => {
  const { rows } = await query(
    `select id, title, body, tag, href, created_at as "createdAt", read_at is not null as read from nuvi.notifications
     where account_id = $1 order by created_at desc limit 100`,
    [account.accountId],
  );
  return { items: rows };
}, options);

/** Marca como lidos: { ids } ou { all: true }. */
export const PATCH = accountRoute(async ({ account, body }) => {
  if (body.all === true) {
    await query("update nuvi.notifications set read_at = coalesce(read_at, now()) where account_id = $1 and read_at is null", [account.accountId]);
    return;
  }
  await query("update nuvi.notifications set read_at = coalesce(read_at, now()) where account_id = $1 and id = any($2::uuid[])", [
    account.accountId,
    idsOf(body.ids),
  ]);
}, options);
