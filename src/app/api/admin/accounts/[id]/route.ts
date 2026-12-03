import { adminRoute } from "@/lib/admin";
import { setAccountBlocked } from "@/lib/moderation";

/** Suspende ou reabre uma conta: { blocked: boolean, reason? }. */
export const PATCH = adminRoute(
  async ({ request, account, body }) => setAccountBlocked(account.email, request.nextUrl.pathname.split("/").at(-1) ?? "", body),
  { maxBody: 4_000 },
);
