import type { NextRequest } from "next/server";
import { accountRoute } from "@/lib/account";
import { setPostLink } from "@/lib/deliveries";

/** Depois de aprovado: o link do post publicado. { url } (vazio remove). */
export const PUT = accountRoute(
  async ({ request, account, body }) => setPostLink(account.accountId, request.nextUrl.pathname.split("/").at(-2) ?? "", body),
  { role: "criador", limit: { reads: 0, writes: 60, scope: "entregas" }, maxBody: 4_000 },
);
