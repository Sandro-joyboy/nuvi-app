import { brandRoute, isUuid, notFound } from "@/lib/brand";
import { removeMember } from "@/lib/team";

/** Remove a pessoa da equipa (ou sai, se for a própria). */
export const DELETE = brandRoute<{ company: string; id: string }>({}, async ({ account, companyId, params }) => {
  if (!isUuid(params.id)) throw notFound();
  await removeMember(account.accountId, companyId, params.id);
});
