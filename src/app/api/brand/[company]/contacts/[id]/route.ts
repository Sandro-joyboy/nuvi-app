import { ApiError, brandRoute, checkRoom, isKey, notFound } from "@/lib/brand";
import { text } from "@/lib/clean";
import { query } from "@/lib/db";

type P = { company: string; id: string };

export const PUT = brandRoute<P>({ body: true }, async ({ companyId, params, body, ifAbsent }) => {
  if (!isKey(params.id)) throw notFound();
  const name = text(body.name, 120);
  const handle = text(body.handle, 80);
  if (!name || !handle) throw new ApiError(400, "Falta o nome ou o utilizador.");
  await checkRoom("contacts", companyId, params.id, 2000);
  await query(
    `insert into nuvi.contacts (company_id, key, name, handle) values ($1, $2, $3, $4)
     on conflict (company_id, key) do update set name = excluded.name, handle = excluded.handle where not $5`,
    [companyId, params.id, name, handle, ifAbsent]
  );
});

export const DELETE = brandRoute<P>({}, async ({ companyId, params }) => {
  if (!isKey(params.id)) throw notFound();
  await query("delete from nuvi.contacts where company_id = $1 and key = $2", [companyId, params.id]);
});
