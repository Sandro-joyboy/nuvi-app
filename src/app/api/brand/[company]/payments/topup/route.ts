import { brandRoute } from "@/lib/brand";
import { topUp } from "@/lib/payments";
import { requirePlan } from "@/lib/plan";

/** Carrega a carteira pela AppyPay: { amountKz, method: "express" | "referencia", phone? }. Precisa de teste ou plano. */
export const POST = brandRoute<{ company: string }>({ body: true }, async ({ companyId, body }) => {
  await requirePlan(companyId);
  return topUp(companyId, body);
});
