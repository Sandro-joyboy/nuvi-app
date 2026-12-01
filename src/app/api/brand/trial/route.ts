import { brandRoute } from "@/lib/brand";
import { pastDate } from "@/lib/clean";
import { query } from "@/lib/db";

/**
 * Começa o teste de 1 dia, uma única vez por conta. Guarda sempre a data mais antiga:
 * limpar o browser ou enviar outra data nunca dá mais tempo.
 */
export const PUT = brandRoute({ body: true }, async ({ account, body }) => {
  const { rows } = await query<{ at: Date }>(
    `update nuvi.accounts set trial_started_at = least(trial_started_at, $2::timestamptz, now())
     where id = $1 returning trial_started_at as at`,
    [account.accountId, pastDate(body.startedAt)]
  );
  return { trialStartedAt: rows[0].at.getTime() };
});
