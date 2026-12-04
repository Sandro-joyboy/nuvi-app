import { brandRoute } from "@/lib/brand";
import { acceptInvite } from "@/lib/team";

/** Aceita um convite para a equipa: { token }. Devolve a empresa como aparece nesta conta. */
export const POST = brandRoute({ body: true }, async ({ account, body }) => ({ company: await acceptInvite(account.accountId, account.email, body.token) }));
