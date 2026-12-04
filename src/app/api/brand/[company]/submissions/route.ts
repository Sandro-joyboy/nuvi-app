import { brandRoute } from "@/lib/brand";
import { requirePlan } from "@/lib/plan";
import { decide, listSubmissions } from "@/lib/brand-work";

type P = { company: string };

export const GET = brandRoute<P>({}, async ({ companyId, account }) => ({
  items: await listSubmissions(companyId, account.accountId),
}));

/** Decide uma ou várias: { ids, status }. */
export const PATCH = brandRoute<P>({ body: true }, async ({ companyId, body }) => {
  // Decidir precisa de teste ou plano; voltar atrás ("rever") nunca.
  if (body.status !== "rever") await requirePlan(companyId);
  return decide("submissions", companyId, body);
});
