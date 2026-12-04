import { ApiError, brandRoute } from "@/lib/brand";
import { takeLimit } from "@/lib/limits";
import { requirePlan } from "@/lib/plan";
import { appOrigin } from "@/lib/request";
import { inviteMember, listTeam } from "@/lib/team";

type P = { company: string };

/** A equipa da empresa e a função de quem pergunta. */
export const GET = brandRoute<P>({}, async ({ account, companyId }) => listTeam(account.accountId, companyId));

/** Convida alguém por e-mail: { email, role: "admin" | "gestor" }. */
export const POST = brandRoute<P>({ body: true }, async ({ request, account, companyId, body }) => {
  if ((await takeLimit([{ key: `team:${account.accountId}`, max: 20, windowMs: 60 * 60_000 }])) > 0) {
    throw new ApiError(429, "Muitos convites seguidos. Tenta de novo daqui a pouco.");
  }
  await requirePlan(companyId);
  return { member: await inviteMember({ accountId: account.accountId, companyId, email: body.email, role: body.role, appUrl: appOrigin(request) }) };
});
