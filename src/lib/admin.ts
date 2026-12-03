import "server-only";
import { accountRoute } from "./account";
import { isAdmin } from "./admin-list";
import { ApiError } from "./brand";

// Área da equipa da Nuvi (/admin): quem paga os levantamentos aos criadores.
// Quem é admin vem de ADMIN_EMAILS (e-mails separados por vírgulas). Entra com a conta normal
// (marca ou criador) e, se o e-mail estiver na lista, vê a área. Para os outros, não existe.

export { isAdmin } from "./admin-list";

/** Rota só para a equipa. Para quem não é, responde como se não existisse. */
export function adminRoute(handler: Parameters<typeof accountRoute>[0], options: Parameters<typeof accountRoute>[1] = {}) {
  return accountRoute(
    async (ctx) => {
      if (!isAdmin(ctx.account.email)) throw new ApiError(404, "Não encontrado.");
      return handler(ctx);
    },
    { ...options, limit: options.limit ?? { reads: 1200, writes: 300, scope: "admin" } },
  );
}
