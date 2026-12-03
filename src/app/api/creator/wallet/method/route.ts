import { accountRoute } from "@/lib/account";
import { savePayoutMethod } from "@/lib/payments";

/** Guarda como quer receber: { method: { kind, phone | iban, name } } (null remove). */
export const PUT = accountRoute(async ({ account, body }) => savePayoutMethod(account.accountId, body), {
  role: "criador",
  limit: { reads: 0, writes: 60, scope: "carteira" },
  maxBody: 4_000,
});
