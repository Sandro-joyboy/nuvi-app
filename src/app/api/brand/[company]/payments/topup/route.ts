import { brandRoute } from "@/lib/brand";
import { topUp } from "@/lib/payments";

/** Carrega a carteira pela AppyPay: { amountKz, method: "express" | "referencia", phone? }. */
export const POST = brandRoute<{ company: string }>({ body: true }, ({ companyId, body }) => topUp(companyId, body));
