import { accountRoute } from "@/lib/account";
import { portfolio } from "@/lib/creator";

/** Vídeos aprovados e pagamentos recebidos deste criador. */
export const GET = accountRoute(async ({ account }) => portfolio(account.accountId), {
  role: "criador",
  limit: { reads: 600, writes: 0 },
});
