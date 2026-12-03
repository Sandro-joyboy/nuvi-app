import { adminRoute } from "@/lib/admin";
import { setCampaignHidden } from "@/lib/moderation";

/** Esconde uma campanha de Explorar, ou volta a mostrar: { hidden: boolean, reason? }. */
export const PATCH = adminRoute(
  async ({ request, account, body }) => setCampaignHidden(account.email, request.nextUrl.pathname.split("/").at(-1) ?? "", body),
  { maxBody: 4_000 },
);
