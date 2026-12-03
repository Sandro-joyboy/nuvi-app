import type { NextRequest } from "next/server";
import { accountRoute } from "@/lib/account";
import { cancelRequest, updateRequest } from "@/lib/requests";

const options = { role: "criador", limit: { reads: 600, writes: 60, scope: "pedidos" }, maxBody: 8_000 } as const;
const idOf = (request: NextRequest) => request.nextUrl.pathname.split("/").at(-1) ?? "";

/** Responde a um pedido que a marca devolveu ("à espera do criador"): { item }. */
export const PUT = accountRoute(async ({ request, account, body }) => updateRequest(account.accountId, idOf(request), body), options);

/** Cancela um pedido ainda por decidir. */
export const DELETE = accountRoute(async ({ request, account }) => {
  await cancelRequest(account.accountId, idOf(request));
}, options);
