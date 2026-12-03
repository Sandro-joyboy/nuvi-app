import { accountRoute } from "@/lib/account";
import { getPayoutMethod, listWithdrawals } from "@/lib/payments";

/** Como o criador recebe e os levantamentos pedidos. */
export const GET = accountRoute(
  async ({ account }) => ({ method: await getPayoutMethod(account.accountId), withdrawals: await listWithdrawals(account.accountId) }),
  { role: "criador", limit: { reads: 600, writes: 0 } },
);
