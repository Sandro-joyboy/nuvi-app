import { brandRoute } from "@/lib/brand";
import { payPayouts } from "@/lib/payments";
import { requirePlan } from "@/lib/plan";

/** Paga criadores com o saldo da carteira: { ids }. Precisa de teste ou plano. */
export const POST = brandRoute<{ company: string }>({ body: true }, async ({ companyId, body }) => {
  await requirePlan(companyId);
  return payPayouts(companyId, body);
});
