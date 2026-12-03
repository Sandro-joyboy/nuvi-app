import { adminRoute } from "@/lib/admin";
import { listAccounts } from "@/lib/moderation";

/** Contas de marcas e criadores: ?q= pesquisa (e-mail, nome, @), ?filtro= todas | marca | criador | bloqueadas. */
export const GET = adminRoute(async ({ request }) => {
  const p = request.nextUrl.searchParams;
  return { items: await listAccounts(p.get("q") ?? "", p.get("filtro") ?? "todas") };
});
