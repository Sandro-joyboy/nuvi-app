import { accountRoute } from "@/lib/account";
import { earnings } from "@/lib/creator";

/** Ganhos em kwanzas, para o Início e a Carteira. */
export const GET = accountRoute(async ({ account }) => earnings(account.accountId), {
  role: "criador",
  limit: { reads: 600, writes: 0 },
});
