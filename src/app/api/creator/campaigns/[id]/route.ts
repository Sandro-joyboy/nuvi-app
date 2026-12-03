import type { NextRequest } from "next/server";
import { accountRoute } from "@/lib/account";
import { notFound } from "@/lib/brand";
import { getOpenCampaign } from "@/lib/creator";

/** Uma campanha aberta com o briefing completo (página de detalhe antes de candidatar). */
export const GET = accountRoute(
  async ({ request, account }: { request: NextRequest; account: { accountId: string } }) => {
    const c = await getOpenCampaign(account.accountId, request.nextUrl.pathname.split("/").at(-1) ?? "");
    if (!c) throw notFound();
    return c;
  },
  { role: "criador", limit: { reads: 600, writes: 0 } },
);
