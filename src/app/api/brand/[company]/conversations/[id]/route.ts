import { ApiError, brandRoute, checkRoom, isKey, notFound } from "@/lib/brand";
import { text } from "@/lib/clean";
import { query } from "@/lib/db";

type P = { company: string; id: string };

/** Abre a conversa. Uma conversa apagada antes volta à lista (menos na primeira cópia). */
export const PUT = brandRoute<P>({ body: true }, async ({ companyId, params, body, ifAbsent }) => {
  if (!isKey(params.id)) throw notFound();
  const name = text(body.name, 120);
  const handle = text(body.handle, 80);
  if (!name || !handle) throw new ApiError(400, "Falta o nome ou o utilizador.");
  await checkRoom("conversations", companyId, params.id, 1000);
  await query(
    `insert into nuvi.conversations (company_id, key, name, handle) values ($1, $2, $3, $4)
     on conflict (company_id, key) do update set brand_hidden_at = null where not $5`,
    [companyId, params.id, name, handle, ifAbsent]
  );
});

/** Tira-a da lista da marca. As mensagens ficam, porque também são do criador. */
export const DELETE = brandRoute<P>({}, async ({ companyId, params }) => {
  if (!isKey(params.id)) throw notFound();
  await query("update nuvi.conversations set brand_hidden_at = now() where company_id = $1 and key = $2", [companyId, params.id]);
});
