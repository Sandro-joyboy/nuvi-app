import { ApiError, brandRoute } from "@/lib/brand";
import { text } from "@/lib/clean";
import { query } from "@/lib/db";

const MAX_COMPANIES = 20;

/** Definições, respostas do primeiro acesso e rascunho da empresa. */
export const GET = brandRoute<{ company: string }>({}, async ({ companyId }) => {
  const { rows } = await query("select name, settings, onboarding, draft from nuvi.companies where id = $1", [companyId]);
  return rows[0];
});

/** Cria a empresa. Se já existir, só muda o nome (e não muda na primeira cópia). */
export const PUT = brandRoute<{ company: string }>({ body: true, noCompany: true }, async ({ account, params, body, ifAbsent }) => {
  const { rows } = await query<{ full: boolean }>(
    "select count(*) >= $3 as full from nuvi.companies where account_id = $1 and key <> $2",
    [account.accountId, params.company, MAX_COMPANIES]
  );
  if (rows[0].full) throw new ApiError(409, `Podes ter até ${MAX_COMPANIES} empresas.`);
  await query(
    `insert into nuvi.companies as c (account_id, key, name) values ($1, $2, $3)
     on conflict (account_id, key) do update set name = case when $4 or excluded.name = '' then c.name else excluded.name end`,
    [account.accountId, params.company, text(body.name, 120), ifAbsent]
  );
});
