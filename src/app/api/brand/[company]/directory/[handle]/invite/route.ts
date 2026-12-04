import { brandRoute } from "@/lib/brand";
import { inviteCreator } from "@/lib/directory";
import { requirePlan } from "@/lib/plan";

/** Convida o criador para uma campanha aberta: { campaign }. Precisa de teste ou plano. */
export const POST = brandRoute<{ company: string; handle: string }>({ body: true }, async ({ companyId, params, body }) => {
  await requirePlan(companyId);
  return inviteCreator(companyId, params.handle, body);
});
