import { brandRoute } from "@/lib/brand";
import { paymentsEnabled } from "@/lib/appypay";
import { listCharges } from "@/lib/payments";

/** Os carregamentos desta empresa e se os pagamentos estão ligados. */
export const GET = brandRoute<{ company: string }>({}, async ({ companyId }) => ({
  enabled: paymentsEnabled(),
  items: await listCharges(companyId),
}));
