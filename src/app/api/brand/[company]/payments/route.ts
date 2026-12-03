import { brandRoute } from "@/lib/brand";
import { query } from "@/lib/db";

/**
 * Saldo e pagamentos, só para ler. O saldo só sobe com um carregamento confirmado pela AppyPay
 * (payments/topup + webhook) e só baixa ao pagar criadores (payments/pay).
 */
export const GET = brandRoute<{ company: string }>({}, async ({ companyId }) => {
  const [wallet, totals, payouts] = await Promise.all([
    query(
      `select coalesce(sum(amount_kz) filter (where bucket = 'disponivel'), 0)::float8 as available,
         coalesce(sum(amount_kz) filter (where bucket = 'reservado'), 0)::float8 as reserved,
         coalesce(sum(amount_kz) filter (where bucket = 'processamento'), 0)::float8 as processing
       from nuvi.wallet_entries where company_id = $1`,
      [companyId]
    ),
    // Os totais contam tudo, e não só os 500 da lista.
    query(
      `select coalesce(sum(amount_kz) filter (where status = 'pendente'), 0)::float8 as owed,
         count(*) filter (where status = 'pendente')::int as "owedCount",
         coalesce(sum(amount_kz) filter (where paid), 0)::float8 as "paidThisMonth",
         count(*) filter (where paid)::int as "paidCount"
       from (select *, status = 'pago' and date_trunc('month', paid_at at time zone 'Africa/Luanda') =
               date_trunc('month', now() at time zone 'Africa/Luanda') as paid
             from nuvi.payouts where company_id = $1) p`,
      [companyId]
    ),
    query(
      `select p.id, json_build_object('name', cr.name, 'handle', cr.handle, 'avatar', cr.avatar) as creator,
         coalesce(s.title, '') as title, p.amount_kz::float8 as amount, p.bonus, p.status,
         p.due_at as "dueAt", p.created_at as "createdAt", p.paid_at as "paidAt",
         p.dispute_reason as "disputeReason", p.resolution
       from nuvi.payouts p join nuvi.creators cr on cr.id = p.creator_id
       left join nuvi.submissions s on s.id = p.submission_id
       where p.company_id = $1 order by (p.status = 'pendente') desc, p.created_at desc limit 500`,
      [companyId]
    ),
  ]);
  return { wallet: { ...wallet.rows[0], ...totals.rows[0] }, payouts: payouts.rows };
});
