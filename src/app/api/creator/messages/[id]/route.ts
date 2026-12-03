import type { NextRequest } from "next/server";
import { accountRoute } from "@/lib/account";
import { getConversation, hideConversation } from "@/lib/messages";

const options = { role: "criador", limit: { reads: 1200, writes: 200 } } as const;

const idOf = (request: NextRequest) => request.nextUrl.pathname.split("/").at(-1) ?? "";

/** Uma conversa com as mensagens. Abrir marca como lida. */
export const GET = accountRoute(async ({ request, account }) => getConversation(account.accountId, idOf(request)), options);

/** Tira a conversa da lista. */
export const DELETE = accountRoute(async ({ request, account }) => {
  await hideConversation(account.accountId, idOf(request));
}, options);
