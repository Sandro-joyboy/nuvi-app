import { accountRoute } from "@/lib/account";
import { ApiError, isUuid } from "@/lib/brand";
import { apply, listApplications } from "@/lib/creator";

const options = { role: "criador", limit: { reads: 600, writes: 60 } } as const;

/** As candidaturas deste criador. */
export const GET = accountRoute(async ({ account }) => ({ items: await listApplications(account.accountId) }), options);

/** Candidata-se a uma ou mais campanhas (até 20 de cada vez). */
export const POST = accountRoute(async ({ account, body }) => {
  const ids = [...new Set(Array.isArray(body.campaignIds) ? body.campaignIds : [])];
  if (ids.length === 0 || ids.length > 20 || !ids.every(isUuid)) throw new ApiError(400, "Escolhe pelo menos uma campanha.");
  return { added: await apply(account.accountId, ids) };
}, options);
