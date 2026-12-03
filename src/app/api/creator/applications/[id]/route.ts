import type { NextRequest } from "next/server";
import { accountRoute } from "@/lib/account";
import { cancelApplication } from "@/lib/creator";

/** Cancela uma candidatura ainda em análise. */
export const DELETE = accountRoute(
  async ({ request, account }) => {
    await cancelApplication(account.accountId, request.nextUrl.pathname.split("/").at(-1) ?? "");
  },
  { role: "criador", limit: { reads: 0, writes: 60, scope: "candidaturas" } },
);
