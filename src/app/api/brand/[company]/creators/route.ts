import { brandRoute } from "@/lib/brand";
import { query } from "@/lib/db";

/** Criadores que publicaram o perfil, para Descobrir. Nunca devolve e-mails nem dados da conta. */
export const GET = brandRoute<{ company: string }>({}, async () => {
  const { rows } = await query(
    `select id, name, handle, avatar, location, region, platforms, card from nuvi.creators
     where listed order by created_at desc limit 200`
  );
  return { items: rows };
});
