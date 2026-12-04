import { brandRoute, checkRoom, isKey, notFound } from "@/lib/brand";
import { cleanCampaign, pastDate } from "@/lib/clean";
import { query } from "@/lib/db";
import { requirePlan } from "@/lib/plan";

type P = { company: string; id: string };

/** Cria ou atualiza. Repetir o mesmo pedido não cria outra campanha. */
export const PUT = brandRoute<P>({ body: true }, async ({ companyId, params, body, ifAbsent }) => {
  if (!isKey(params.id)) throw notFound();
  // Criar uma campanha precisa de teste ou plano; editar uma que já existe, não.
  const exists = await query("select 1 from nuvi.campaigns where company_id = $1 and key = $2", [companyId, params.id]);
  if (!exists.rows.length) await requirePlan(companyId);
  await checkRoom("campaigns", companyId, params.id, 500);
  const { form, ready } = cleanCampaign(body.form);
  await query(
    `insert into nuvi.campaigns as c (company_id, key, archived, ready, form, created_at)
     values ($1, $2, $3, $4, $5::jsonb, coalesce($6::timestamptz, now()))
     on conflict (company_id, key) do update
       set archived = excluded.archived, ready = excluded.ready, form = excluded.form, updated_at = now()
       where not $7`,
    [companyId, params.id, body.archived === true, ready, JSON.stringify(form), pastDate(body.createdAt), ifAbsent]
  );
});

/** Apaga. Se já tiver candidaturas, pedidos ou entregas, responde 409: nesse caso, arquiva-se. */
export const DELETE = brandRoute<P>({}, async ({ companyId, params }) => {
  if (!isKey(params.id)) throw notFound();
  await query("delete from nuvi.campaigns where company_id = $1 and key = $2", [companyId, params.id]);
});
