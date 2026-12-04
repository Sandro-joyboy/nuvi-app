import { accountRoute } from "@/lib/account";
import { isSocialPlatform, listConnections, metaEnabled, refreshConnection } from "@/lib/meta";
import { oauthEnabled } from "@/lib/social-oauth";

/** As redes ligadas por OAuth e quais já se podem ligar. Atualiza os seguidores do Instagram e do Facebook de hora a hora. */
export const GET = accountRoute(
  async ({ account }) => {
    const meta = metaEnabled();
    if (meta) {
      const linked = await listConnections(account.accountId);
      await Promise.all(linked.flatMap((i) => (isSocialPlatform(i.platform) ? [refreshConnection(account.accountId, i.platform)] : [])));
    }
    return {
      meta,
      available: { instagram: meta, facebook: meta, tiktok: oauthEnabled("tiktok"), youtube: oauthEnabled("youtube") },
      items: await listConnections(account.accountId),
    };
  },
  { role: "criador", limit: { reads: 600, writes: 0 } },
);
