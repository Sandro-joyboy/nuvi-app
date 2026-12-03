import { brandRoute } from "@/lib/brand";
import { openDispute } from "@/lib/moderation";

/** A marca contesta um pagamento por fazer: { reason }. A equipa da Nuvi decide. */
export const POST = brandRoute<{ company: string; id: string }>({ body: true }, async ({ companyId, params, body }) =>
  openDispute(companyId, params.id, body),
);
