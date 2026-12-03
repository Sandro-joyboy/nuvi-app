import { accountRoute } from "@/lib/account";
import { getProfile, saveProfile } from "@/lib/creator";

const options = { role: "criador", limit: { reads: 600, writes: 120 }, maxBody: 1_600_000 } as const;

/** O perfil do criador, ou null antes do onboarding. */
export const GET = accountRoute(async ({ account }) => ({ profile: await getProfile(account.accountId) }), options);

/** Cria ou atualiza o perfil (onboarding e página Perfil). */
export const PUT = accountRoute(async ({ account, body }) => {
  await saveProfile(account.accountId, body);
  return { profile: await getProfile(account.accountId) };
}, options);
