import { accountRoute, requireCode } from "@/lib/account";
import { ApiError } from "@/lib/brand";
import { renewRecoveryCodes } from "@/lib/two-factor";

/** Códigos de recuperação novos. Os antigos deixam de servir. */
export const POST = accountRoute(async ({ account, body }) => {
  const refused = await requireCode(account.accountId, body.code);
  if (refused) return refused;
  const codes = await renewRecoveryCodes(account.accountId);
  if (!codes) throw new ApiError(409, "A verificação em dois passos não está ativa.");
  return { codes };
});
