import { brandRoute } from "@/lib/brand";
import { cancelPlanRequest, planSummary, requestPlan } from "@/lib/plan-payments";

/** O plano da conta, o pedido de pagamento em aberto e os anteriores. */
export const GET = brandRoute({}, async ({ account }) => planSummary(account.accountId));

/** Pede o Nuvi Pro por transferência: { months: 1 | 12 }. Devolve a referência a usar. */
export const POST = brandRoute({ body: true }, async ({ account, body }) => ({ payment: await requestPlan(account.accountId, body) }));

/** Desiste do pedido em aberto. */
export const DELETE = brandRoute({}, async ({ account }) => cancelPlanRequest(account.accountId));
