import { ApiError, brandRoute, checkRoom, isKey, notFound } from "@/lib/brand";
import { text } from "@/lib/clean";
import { query } from "@/lib/db";
import { requirePlan } from "@/lib/plan";

type P = { company: string; id: string };

/** Abre a conversa. Uma conversa apagada antes volta à lista (menos na primeira cópia). */
export const PUT = brandRoute<P>({ body: true }, async ({ companyId, params, body, ifAbsent }) => {
  if (!isKey(params.id)) throw notFound();
  // Começar uma conversa precisa de teste ou plano; voltar a abrir uma que já existe, não.
  const exists = await query("select 1 from nuvi.conversations where company_id = $1 and key = $2", [companyId, params.id]);
  if (!exists.rows.length) await requirePlan(companyId);
  const name = text(body.name, 120);
  const handle = text(body.handle, 80);
  if (!name || !handle) throw new ApiError(400, "Falta o nome ou o utilizador.");
  await checkRoom("conversations", companyId, params.id, 1000);
  // Se o @ for de um criador da Nuvi, a conversa fica ligada a ele e ele passa a vê-la.
  const creator = await query<{ id: string }>("select id from nuvi.creators where handle = $1", [handle.replace(/^@+/, "").toLowerCase()]);
  const creatorId = creator.rows[0]?.id ?? null;
  if (creatorId) {
    const pair = await query<{ key: string }>("select key from nuvi.conversations where company_id = $1 and creator_id = $2", [companyId, creatorId]);
    if (pair.rows[0] && pair.rows[0].key !== params.id) throw new ApiError(409, "Já tens uma conversa com este criador.");
  }
  await query(
    `insert into nuvi.conversations (company_id, key, name, handle, creator_id) values ($1, $2, $3, $4, $6)
     on conflict (company_id, key) do update set brand_hidden_at = null, creator_id = coalesce(nuvi.conversations.creator_id, $6) where not $5`,
    [companyId, params.id, name, handle, ifAbsent, creatorId],
  );
});

/** Tira-a da lista da marca. As mensagens ficam, porque também são do criador. */
export const DELETE = brandRoute<P>({}, async ({ companyId, params }) => {
  if (!isKey(params.id)) throw notFound();
  await query("update nuvi.conversations set brand_hidden_at = now() where company_id = $1 and key = $2", [companyId, params.id]);
});
