import "server-only";
import { ApiError } from "./brand";
import { query } from "./db";

// O bloqueio do aviso "precisas de um plano", mas no servidor: sem isto, bastava chamar a API
// diretamente para criar campanhas, aceitar criadores ou aprovar vídeos sem teste nem plano.
// Passa quem tem o Nuvi Pro dentro do prazo, o acesso vitalício ou o teste grátis de 1 dia a decorrer.
// Numa empresa partilhada (equipa), conta o plano de quem a criou.

export const TRIAL_MS = 24 * 60 * 60_000;

export interface PlanState {
  plan: "pro" | "vitalicio" | null;
  planUntil: Date | null;
  trialStartedAt: Date | null;
}

export const planActive = (s: PlanState, now = Date.now()) =>
  s.plan === "vitalicio" || (s.plan === "pro" && !!s.planUntil && s.planUntil.getTime() > now);

export const trialActive = (s: PlanState, now = Date.now()) => !!s.trialStartedAt && now - s.trialStartedAt.getTime() < TRIAL_MS;

/** O teste conta pelo e-mail: uma conta nova com o mesmo e-mail já não tem outro dia. */
const STATE = `a.plan, a.plan_until as "planUntil",
  case when t.started_at is null then a.trial_started_at else least(a.trial_started_at, t.started_at) end as "trialStartedAt"
  from nuvi.accounts a left join nuvi.trial_emails t on t.email = a.email and a.role = 'marca'`;

export async function planOfAccount(accountId: string): Promise<PlanState> {
  const { rows } = await query<PlanState>(`select ${STATE} where a.id = $1`, [accountId]);
  return rows[0] ?? { plan: null, planUntil: null, trialStartedAt: null };
}

/** Lança 402 se a dona da empresa não tiver plano nem o teste ativo. */
export async function requirePlan(companyId: string) {
  const { rows } = await query<PlanState>(
    `select ${STATE} where a.id = (select account_id from nuvi.companies where id = $1)`,
    [companyId],
  );
  const s = rows[0] ?? { plan: null, planUntil: null, trialStartedAt: null };
  if (planActive(s) || trialActive(s)) return;
  throw new ApiError(
    402,
    s.plan === "pro"
      ? "O teu plano terminou. Renova o Nuvi Pro para continuar."
      : s.trialStartedAt
        ? "O teu teste terminou. Para continuar, precisas de um plano."
        : "Para fazer isto, começa o teste grátis de 1 dia (sem cartão).",
  );
}
