import { accountRoute } from "@/lib/account";
import { listPosts, metaEnabled } from "@/lib/meta";

/** As últimas publicações do Instagram ligado, para o separador "Postagens" do perfil. */
export const GET = accountRoute(async ({ account }) => ({ meta: metaEnabled(), ...(await listPosts(account.accountId)) }), {
  role: "criador",
  limit: { reads: 120, writes: 0 },
});
