import { brandRoute, isUuid, notFound } from "@/lib/brand";
import { refreshCharge } from "@/lib/payments";

/** O estado de um carregamento, confirmado junto da AppyPay ("Já paguei" e a verificação periódica). */
export const GET = brandRoute<{ company: string; id: string }>({}, async ({ companyId, params }) => {
  if (!isUuid(params.id)) throw notFound();
  const c = await refreshCharge({ id: params.id, companyId });
  if (!c) throw notFound();
  return c;
});
