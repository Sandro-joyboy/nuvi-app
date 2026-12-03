import { brandRoute } from "@/lib/brand";
import { query } from "@/lib/db";

/** Conversas da marca, com as 200 mensagens mais recentes de cada uma. Devolve até 200 conversas. */
export const GET = brandRoute<{ company: string }>({}, async ({ companyId }) => {
  const { rows } = await query(
    `select c.key as id, c.name, c.handle, c.creator_id is not null as linked, m.messages,
       (extract(epoch from coalesce(m.last, c.created_at)) * 1000)::float8 as "updatedAt",
       (select count(*)::int from nuvi.messages u
         where u.conversation_id = c.id and u.sender = 'criador' and u.created_at > c.brand_read_at) as unread
     from nuvi.conversations c
     cross join lateral (
       select max(x.created_at) as last, coalesce(json_agg(json_build_object(
           'id', x.key, 'body', x.body, 'mine', x.sender = 'marca',
           'at', floor(extract(epoch from x.created_at) * 1000)::bigint) order by x.created_at, x.key), '[]') as messages
       from (select * from nuvi.messages where conversation_id = c.id order by created_at desc, key desc limit 200) x
     ) m
     where c.company_id = $1 and c.brand_hidden_at is null
     order by coalesce(m.last, c.created_at) desc limit 200`,
    [companyId],
  );
  return { items: rows };
});
