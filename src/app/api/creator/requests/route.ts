import { accountRoute } from "@/lib/account";
import { createRequest, listRequests } from "@/lib/requests";

const options = { role: "criador", limit: { reads: 600, writes: 60, scope: "pedidos" }, maxBody: 8_000 } as const;

/** Os pedidos deste criador às marcas (conta para publicar, amostra do produto). */
export const GET = accountRoute(async ({ account }) => ({ items: await listRequests(account.accountId) }), options);

/** Novo pedido numa campanha aceite: { campaignId, item }. */
export const POST = accountRoute(async ({ account, body }) => createRequest(account.accountId, body), options);
