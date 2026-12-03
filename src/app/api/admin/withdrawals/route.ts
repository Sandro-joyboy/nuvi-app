import { adminRoute } from "@/lib/admin";
import { listAllWithdrawals } from "@/lib/payments";

/** Todos os levantamentos pedidos pelos criadores, com os dados para pagar. */
export const GET = adminRoute(async () => ({ items: await listAllWithdrawals() }));
