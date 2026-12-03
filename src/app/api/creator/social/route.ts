import { accountRoute } from "@/lib/account";
import { listConnections, metaEnabled, refreshConnection } from "@/lib/meta";

/** As redes ligadas por OAuth e se a ligação Meta está ativa. Atualiza os seguidores de hora a hora. */
export const GET = accountRoute(
  async ({ account }) => {
    const items = await listConnections(account.accountId);
    if (metaEnabled())
      await Promise.all(
        items.filter((i) => i.platform === "instagram" || i.platform === "facebook").map((i) => refreshConnection(account.accountId, i.platform)),
      );
    return { meta: metaEnabled(), items: metaEnabled() ? await listConnections(account.accountId) : items };
  },
  { role: "criador", limit: { reads: 600, writes: 0 } },
);
