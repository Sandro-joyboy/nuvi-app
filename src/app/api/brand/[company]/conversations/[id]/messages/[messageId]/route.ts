import { ApiError, brandRoute, isKey, notFound } from "@/lib/brand";
import { pastDate, text } from "@/lib/clean";
import { query } from "@/lib/db";

type P = { company: string; id: string; messageId: string };

/**
 * Envia uma mensagem da marca. O autor é sempre a marca, e repetir o pedido não a duplica.
 * A hora do browser só conta enquanto não há criador na conversa (mensagens antigas);
 * depois, é sempre a do servidor.
 */
export const PUT = brandRoute<P>({ body: true }, async ({ companyId, params, body }) => {
  if (!isKey(params.id) || !isKey(params.messageId)) throw notFound();
  const message = text(body.body, 5000);
  if (!message) throw new ApiError(400, "Escreve a mensagem.");
  const { rows } = await query<{ found: boolean }>(
    `with target as (
       select id, creator_id from nuvi.conversations where company_id = $1 and key = $2 and brand_hidden_at is null
     ), added as (
       insert into nuvi.messages (conversation_id, key, sender, body, created_at)
       select id, $3, 'marca', $4, case when creator_id is null then coalesce($5::timestamptz, now()) else now() end from target
       on conflict (conversation_id, key) do nothing
     )
     select exists (select 1 from target) as found`,
    [companyId, params.id, params.messageId, message, pastDate(body.at)]
  );
  if (!rows[0].found) throw notFound();
});
