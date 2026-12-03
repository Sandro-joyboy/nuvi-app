import { adminRoute } from "@/lib/admin";
import { resolveDispute } from "@/lib/moderation";

/** Decide uma disputa: { favor: "criador" | "marca", note }. */
export const PATCH = adminRoute(
  async ({ request, account, body }) => resolveDispute(account.email, request.nextUrl.pathname.split("/").at(-1) ?? "", body),
  { maxBody: 4_000 },
);
