import { accountRoute } from "@/lib/account";
import { requestWithdrawal } from "@/lib/payments";

/** Pede um levantamento: { amountKz }. */
export const POST = accountRoute(async ({ account, body }) => requestWithdrawal(account.accountId, body), {
  role: "criador",
  limit: { reads: 0, writes: 30, scope: "carteira" },
  maxBody: 4_000,
});
