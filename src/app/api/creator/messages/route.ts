import { accountRoute } from "@/lib/account";
import { listConversations, sendMessage } from "@/lib/messages";

const options = { role: "criador", limit: { reads: 1200, writes: 200 }, maxBody: 20_000 } as const;

/** As conversas deste criador com marcas. */
export const GET = accountRoute(async ({ account }) => ({ items: await listConversations(account.accountId) }), options);

/** Envia uma mensagem: { conversationId, body } ou { campaignId, body }. */
export const POST = accountRoute(async ({ account, body }) => sendMessage(account.accountId, body), options);
