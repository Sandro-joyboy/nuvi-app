import { adminRoute } from "@/lib/admin";
import { listCampaigns } from "@/lib/moderation";

/** Campanhas publicadas: ?q= pesquisa, ?filtro= todas | publicadas | escondidas. */
export const GET = adminRoute(async ({ request }) => {
  const p = request.nextUrl.searchParams;
  return { items: await listCampaigns(p.get("q") ?? "", p.get("filtro") ?? "todas") };
});
