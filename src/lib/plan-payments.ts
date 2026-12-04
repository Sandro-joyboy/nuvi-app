import "server-only";
import crypto from "crypto";
import { BANK, isPlanMonths, priceOf } from "./billing";
import { ApiError, isUuid, notFound } from "./brand";
import { text } from "./clean";
import { query, transaction } from "./db";
import { sendEventEmail } from "./email";
import { appUrl } from "./notify";
import { planOfAccount } from "./plan";

// Nuvi Pro por transferência bancária. A marca pede o plano e recebe uma referência; transfere para
// o IBAN com essa referência e envia o comprovativo por WhatsApp. A equipa confere o extrato em
// /admin e confirma: só então o plano fica ativo. Nada é dado como pago sem essa confirmação.

const kz = (n: number) => `${n.toLocaleString("pt-PT")} Kz`;
const ALPHABET = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ";
const newReference = () => "NV" + Array.from(crypto.randomBytes(6), (b) => ALPHABET[b % ALPHABET.length]).join("");
const iso = (col: string) => `to_char(${col} at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"')`;

export interface PlanPayment {
  id: string;
  reference: string;
  months: 1 | 12;
  amountKz: number;
  status: "pendente" | "confirmado" | "recusado" | "cancelado";
  note: string | null;
  createdAt: string;
  decidedAt: string | null;
}

const COLS = `id, reference, months, amount_kz as "amountKz", status, note, ${iso("created_at")} as "createdAt", ${iso("decided_at")} as "decidedAt"`;

/** O plano da conta, o pedido em aberto e os últimos pagamentos. */
export async function planSummary(accountId: string) {
  const [state, pays] = await Promise.all([
    planOfAccount(accountId),
    query<PlanPayment>(`select ${COLS} from nuvi.plan_payments where account_id = $1 order by created_at desc limit 12`, [accountId]),
  ]);
  return {
    plan: state.plan,
    planUntil: state.planUntil?.getTime() ?? null,
    trialStartedAt: state.trialStartedAt?.getTime() ?? null,
    pending: pays.rows.find((p) => p.status === "pendente") ?? null,
    history: pays.rows.filter((p) => p.status !== "pendente"),
  };
}

/** Pede o Nuvi Pro: { months: 1 | 12 }. Se já houver um pedido em aberto, troca a duração. */
export async function requestPlan(accountId: string, body: Record<string, unknown>): Promise<PlanPayment> {
  if (!isPlanMonths(body.months)) throw new ApiError(400, "Escolhe mensal ou anual.");
  const state = await planOfAccount(accountId);
  if (state.plan === "vitalicio") throw new ApiError(409, "Já tens acesso vitalício.");
  const amount = priceOf(body.months);
  const { rows } = await query<PlanPayment>(
    `with upd as (
       update nuvi.plan_payments set months = $2, amount_kz = $3 where account_id = $1 and status = 'pendente' returning ${COLS}
     ), ins as (
       insert into nuvi.plan_payments (account_id, reference, months, amount_kz)
       select $1, $4, $2, $3 where not exists (select 1 from upd) returning ${COLS}
     )
     select * from upd union all select * from ins`,
    [accountId, body.months, amount, newReference()],
  );
  return rows[0];
}

/** A marca desiste do pedido em aberto (ainda não transferiu). */
export async function cancelPlanRequest(accountId: string) {
  await query("update nuvi.plan_payments set status = 'cancelado', decided_at = now() where account_id = $1 and status = 'pendente'", [accountId]);
}

/* ---------------- Equipa da Nuvi ---------------- */

export interface AdminPlanPayment extends PlanPayment {
  email: string;
  company: string;
  plan: string | null;
  planUntil: string | null;
  decidedBy: string | null;
}

export async function listPlanPayments(): Promise<AdminPlanPayment[]> {
  const { rows } = await query<AdminPlanPayment>(
    `select p.id, p.reference, p.months, p.amount_kz as "amountKz", p.status, p.note, ${iso("p.created_at")} as "createdAt",
       ${iso("p.decided_at")} as "decidedAt", p.decided_by as "decidedBy", a.email, a.plan, ${iso("a.plan_until")} as "planUntil",
       coalesce((select coalesce(nullif(c.settings->>'companyName', ''), nullif(c.name, '')) from nuvi.companies c
                 where c.account_id = a.id and c.key = 'main'), a.email) as company
     from nuvi.plan_payments p join nuvi.accounts a on a.id = p.account_id
     where p.status <> 'cancelado'
     order by p.status <> 'pendente', p.created_at desc limit 200`,
  );
  return rows;
}

/** Confirma (o dinheiro entrou) ou recusa um pedido. Confirmar soma os meses ao fim do plano atual. */
export async function decidePlanPayment(admin: string, id: string, body: Record<string, unknown>) {
  if (!isUuid(id)) throw notFound();
  const confirm = body.decision === "confirmar";
  if (!confirm && body.decision !== "recusar") throw new ApiError(400, "Decisão inválida.");
  const note = text(body.note, 300);
  if (!confirm && note.length < 5) throw new ApiError(400, "Escreve o motivo (vai para a marca).");

  const done = await transaction(async (q) => {
    const { rows } = await q<{ account_id: string; months: number; amount_kz: number; reference: string; email: string }>(
      `update nuvi.plan_payments p set status = $2, note = nullif($3, ''), decided_at = now(), decided_by = $4
       from nuvi.accounts a where p.id = $1 and p.status = 'pendente' and a.id = p.account_id
       returning p.account_id, p.months, p.amount_kz, p.reference, a.email`,
      [id, confirm ? "confirmado" : "recusado", note, admin],
    );
    const p = rows[0];
    if (!p) throw new ApiError(409, "Este pedido já foi decidido.");
    let until: Date | null = null;
    if (confirm) {
      const r = await q<{ until: Date }>(
        `update nuvi.accounts set plan = case when plan = 'vitalicio' then plan else 'pro' end,
           plan_until = greatest(coalesce(plan_until, now()), now()) + make_interval(months => $2),
           plan_granted_at = coalesce(plan_granted_at, now())
         where id = $1 returning plan_until as until`,
        [p.account_id, p.months],
      );
      until = r.rows[0].until;
    }
    await q("insert into nuvi.admin_actions (admin_email, action, target_id, note) values ($1, $2, $3, $4)", [
      admin,
      confirm ? "plano_confirmado" : "plano_recusado",
      id,
      `${p.reference} · ${kz(p.amount_kz)}${note ? ` · ${note}` : ""}`,
    ]);
    return { ...p, until };
  });

  const date = done.until ? new Intl.DateTimeFormat("pt-PT", { day: "numeric", month: "long", year: "numeric" }).format(done.until) : "";
  await sendEventEmail({
    email: done.email,
    tag: "Plano",
    title: confirm ? "O teu Nuvi Pro está ativo" : "Não conseguimos confirmar o pagamento",
    lead: confirm
      ? `Recebemos a transferência de ${kz(done.amount_kz)}. Podes criar campanhas, aceitar criadores e aprovar vídeos até ${date}.`
      : `${note} Se já transferiste, responde com o comprovativo no WhatsApp e voltamos a ver.`,
    cta: confirm ? "Abrir o painel" : "Ver o plano",
    url: `${appUrl()}/painel/definicoes#plano`,
    facts: [
      { label: "Referência", value: done.reference },
      { label: "Valor", value: kz(done.amount_kz) },
      ...(confirm ? [{ label: "Válido até", value: date }] : [{ label: "IBAN", value: BANK.iban }]),
    ],
  }).catch(() => null);
  return { ok: true };
}
