import { brandRoute } from "@/lib/brand";
import { pastDate } from "@/lib/clean";
import { query } from "@/lib/db";

/**
 * Começa o teste de 1 dia, uma única vez por e-mail. Guarda sempre a data mais antiga:
 * limpar o browser, enviar outra data ou apagar a conta e criar outra nunca dá mais tempo.
 */
export const PUT = brandRoute({ body: true }, async ({ account, body }) => {
  const { rows } = await query<{ at: Date }>(
    `with first as (
       insert into nuvi.trial_emails as t (email, started_at)
       select email, least(coalesce(trial_started_at, now()), $2::timestamptz, now()) from nuvi.accounts where id = $1
       on conflict (email) do update set started_at = least(t.started_at, excluded.started_at)
       returning started_at
     )
     update nuvi.accounts set trial_started_at = (select started_at from first)
     where id = $1 returning trial_started_at as at`,
    [account.accountId, pastDate(body.startedAt)]
  );
  return { trialStartedAt: rows[0].at.getTime() };
});
