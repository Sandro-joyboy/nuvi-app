import { accountRoute } from "@/lib/account";
import { listOpenCampaigns } from "@/lib/creator";

/** Campanhas abertas a candidaturas, com o estado da candidatura deste criador. */
export const GET = accountRoute(async ({ account }) => ({ items: await listOpenCampaigns(account.accountId) }), {
  role: "criador",
  limit: { reads: 600, writes: 0 },
});
