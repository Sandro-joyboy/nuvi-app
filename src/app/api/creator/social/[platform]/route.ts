import type { NextRequest } from "next/server";
import { accountRoute } from "@/lib/account";
import { notFound } from "@/lib/brand";
import { isConnectPlatform, removeConnection } from "@/lib/meta";

/** Desliga uma rede. */
export const DELETE = accountRoute(
  async ({ request, account }: { request: NextRequest; account: { accountId: string } }) => {
    const platform = request.nextUrl.pathname.split("/").at(-1);
    if (!isConnectPlatform(platform)) throw notFound();
    await removeConnection(account.accountId, platform);
  },
  { role: "criador", limit: { reads: 0, writes: 60, scope: "redes" } },
);
