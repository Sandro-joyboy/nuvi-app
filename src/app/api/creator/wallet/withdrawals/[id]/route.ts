import type { NextRequest } from "next/server";
import { accountRoute } from "@/lib/account";
import { cancelWithdrawal } from "@/lib/payments";

/** Cancela um levantamento ainda não processado. */
export const DELETE = accountRoute(
  async ({ request, account }) => {
    await cancelWithdrawal(account.accountId, request.nextUrl.pathname.split("/").at(-1) ?? "");
  },
  { role: "criador", limit: { reads: 0, writes: 60, scope: "carteira" } },
);
