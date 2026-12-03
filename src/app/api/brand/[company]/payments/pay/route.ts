import { brandRoute } from "@/lib/brand";
import { payPayouts } from "@/lib/payments";

/** Paga criadores com o saldo da carteira: { ids }. */
export const POST = brandRoute<{ company: string }>({ body: true }, ({ companyId, body }) => payPayouts(companyId, body));
