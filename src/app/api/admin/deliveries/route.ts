import { adminRoute } from "@/lib/admin";
import { listDeliveries } from "@/lib/moderation";

/** Entregas de vídeo mais recentes: ?q= pesquisa, ?filtro= todas | rever | criador | aprovada | recusada. */
export const GET = adminRoute(async ({ request }) => {
  const p = request.nextUrl.searchParams;
  return { items: await listDeliveries(p.get("q") ?? "", p.get("filtro") ?? "todas") };
});
