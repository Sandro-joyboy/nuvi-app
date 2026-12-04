import { adminRoute } from "@/lib/admin";
import { listPlanPayments } from "@/lib/plan-payments";

/** Pedidos do Nuvi Pro por transferência: os por confirmar primeiro. */
export const GET = adminRoute(async () => ({ items: await listPlanPayments() }));
