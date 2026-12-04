import { brandRoute } from "@/lib/brand";
import { requirePlan } from "@/lib/plan";
import { decide, listApplicants } from "@/lib/brand-work";

type P = { company: string };

export const GET = brandRoute<P>({}, async ({ companyId }) => ({ items: await listApplicants(companyId) }));

/** Decide um ou vários: { ids, status }. */
export const PATCH = brandRoute<P>({ body: true }, async ({ companyId, body }) => {
  // Decidir precisa de teste ou plano; voltar atrás ("pendente") nunca.
  if (body.status !== "pendente") await requirePlan(companyId);
  return decide("applicants", companyId, body);
});
