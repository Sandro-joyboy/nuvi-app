import { accountRoute } from "@/lib/account";
import { setEmailAlerts } from "@/lib/creator";

/** Avisos por e-mail: { on: boolean }. */
export const PUT = accountRoute(async ({ account, body }) => setEmailAlerts(account.accountId, body.on), {
  role: "criador",
  limit: { reads: 0, writes: 60, scope: "conta" },
});
