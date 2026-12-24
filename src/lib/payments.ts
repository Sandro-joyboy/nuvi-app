import "server-only";
import crypto from "crypto";
import { createCharge, paymentsEnabled, stateOf, verifyTransaction, type ChargeState, type Reference } from "./gpaygo";
import { ApiError, idsOf, isUuid, notFound } from "./brand";
import { asObj, text } from "./clean";
import { query, transaction } from "./db";
import { activity, appUrl, notifyCompany, notifyCreator } from "./notify";

// Dinheiro. Regras:
// - A carteira da marca só sobe com um carregamento confirmado pela GPayGo (webhook ou consulta).
// - Pagar um criador tira da carteira e marca o pagamento como pago. Ou tudo, ou nada.
// - O criador pede levantamentos do que recebeu; a Nuvi paga fora da plataforma e marca como pago.

/** "+244 923 456 789" → "923456789"; null se não for um telemóvel angolano. */
const parsePhone = (v: string): string | null => {
  const digits = v.replace(/\D/g, "").replace(/^(00)?244(?=\d{9}$)/, "");
  return /^9\d{8}$/.test(digits) ? digits : null;
};

const MIN_TOPUP = 1_000;
const MAX_TOPUP = 50_000_000;
const MIN_WITHDRAW = 2_000;

export interface Charge {
  id: string;
  amountKz: number;
  method: "express" | "referencia";
  status: ChargeState;
  reference: { entity: string; number: string; dueDate: string | null } | null;
  detail: string;
  createdAt: string;
  paidAt: string | null;
}

const toCharge = (r: {
  id: string;
  amount_kz: string;
  method: Charge["method"];
  status: ChargeState;
  reference: Reference | null;
  detail: string;
  created_at: Date;
  paid_at: Date | null;
}): Charge => ({
  id: r.id,
  amountKz: Number(r.amount_kz),
  method: r.method,
  status: r.status,
  reference:
    r.reference?.referenceNumber && r.reference.entity
      ? {
          entity: String(r.reference.entity),
          number: String(r.reference.referenceNumber),
          dueDate: r.reference.dueDate ? String(r.reference.dueDate) : null,
        }
      : null,
  detail: r.detail,
  createdAt: r.created_at.toISOString(),
  paidAt: r.paid_at?.toISOString() ?? null,
});

const CHARGE_COLS = "id, amount_kz, method, status, reference, detail, created_at, paid_at";

export async function listCharges(companyId: string): Promise<Charge[]> {
  const { rows } = await query<Parameters<typeof toCharge>[0]>(
    `select ${CHARGE_COLS} from nuvi.charges where company_id = $1 order by created_at desc limit 100`,
    [companyId],
  );
  return rows.map(toCharge);
}

/** 15 caracteres alfanuméricos (a GPayGo aceita letras e números, até 32). */
const merchantTx = () => `NV${crypto.randomBytes(7).toString("hex").toUpperCase().slice(0, 13)}`;

/** Marca carrega a carteira: { amountKz, method: "express" | "referencia", phone? }. */
export async function topUp(companyId: string, body: Record<string, unknown>): Promise<Charge> {
  if (!paymentsEnabled()) throw new ApiError(503, "Os carregamentos ainda não estão ativos.");
  const amount = Number(body.amountKz);
  if (!Number.isInteger(amount) || amount < MIN_TOPUP || amount > MAX_TOPUP)
    throw new ApiError(400, `Escolhe um valor entre ${MIN_TOPUP} e ${MAX_TOPUP} Kz.`);
  const method = body.method === "express" || body.method === "referencia" ? body.method : null;
  if (!method) throw new ApiError(400, "Escolhe Multicaixa Express ou referência.");
  const phone = method === "express" ? parsePhone(text(body.phone, 30)) : null;
  if (method === "express" && !phone) throw new ApiError(400, "Escreve o telemóvel ligado ao Multicaixa Express (9 algarismos).");

  const pending = await query<{ n: number }>(
    "select count(*)::int as n from nuvi.charges where company_id = $1 and status = 'pendente' and created_at > now() - interval '10 minutes'",
    [companyId],
  );
  if (pending.rows[0].n >= 3) throw new ApiError(429, "Tens carregamentos à espera. Confirma-os antes de pedir outro.");

  const who = await query<{ name: string; email: string | null }>(
    "select c.name, a.email from nuvi.companies c left join nuvi.accounts a on a.id = c.account_id where c.id = $1",
    [companyId],
  );
  const tx = merchantTx();
  const { rows } = await query<{ id: string }>(
    "insert into nuvi.charges (company_id, amount_kz, method, phone, merchant_tx, provider) values ($1, $2, $3, $4, $5, 'gpaygo') returning id",
    [companyId, amount, method, phone, tx],
  );
  const id = rows[0].id;

  let result;
  try {
    result = await createCharge({
      amountKz: amount,
      transactionId: tx,
      description: `Nuvi carregamento ${tx}`,
      method,
      phone: phone ?? undefined,
      customer: { name: text(who.rows[0]?.name, 100) || "Marca Nuvi", email: who.rows[0]?.email ?? undefined },
      redirectUrl: `${appUrl()}/painel/pagamentos`,
    });
  } catch (error) {
    const message = error instanceof ApiError ? error.message : "A GPayGo não respondeu.";
    await query("update nuvi.charges set status = 'falhou', detail = $2, updated_at = now() where id = $1", [id, message]);
    throw error instanceof ApiError ? error : new ApiError(502, message);
  }

  await query("update nuvi.charges set provider_id = $2, reference = $3, status = $4, updated_at = now() where id = $1", [
    id,
    result.id,
    result.reference ? JSON.stringify(result.reference) : null,
    result.state === "pago" ? "pendente" : result.state,
  ]);
  if (result.state === "pago") await settleCharge(id);
  return (await getChargeRow(id))!;
}

async function getChargeRow(id: string): Promise<Charge | null> {
  const { rows } = await query<Parameters<typeof toCharge>[0]>(`select ${CHARGE_COLS} from nuvi.charges where id = $1`, [id]);
  return rows[0] ? toCharge(rows[0]) : null;
}

/** Um carregamento confirmado entra na carteira uma só vez. */
async function settleCharge(id: string) {
  const r = await transaction(async (q) => {
    const { rows } = await q<{ company_id: string; amount_kz: string }>(
      "update nuvi.charges set status = 'pago', paid_at = now(), updated_at = now() where id = $1 and status = 'pendente' returning company_id, amount_kz",
      [id],
    );
    if (!rows[0]) return null;
    await q("insert into nuvi.wallet_entries (company_id, bucket, amount_kz, reason, charge_id) values ($1, 'disponivel', $2, 'Carregamento', $3)", [
      rows[0].company_id,
      rows[0].amount_kz,
      id,
    ]);
    return rows[0];
  });
  if (!r) return;
  const kz = Number(r.amount_kz).toLocaleString("pt-PT");
  void activity(r.company_id, "pagamento", `Carregaste ${kz} Kz`, "Carteira");
  void notifyCompany(r.company_id, {
    title: "Carregamento confirmado",
    body: `${kz} Kz entraram na tua carteira.`,
    tag: "Pagamento",
    href: "/painel/pagamentos",
    facts: [{ label: "Valor", value: `${kz} Kz` }],
  });
}

/** Aplica um estado vindo da GPayGo a um carregamento ainda pendente. */
async function applyState(id: string, state: ChargeState, reference: Reference | null) {
  if (reference) await query("update nuvi.charges set reference = $2 where id = $1", [id, JSON.stringify(reference)]);
  if (state === "pago") await settleCharge(id);
  else if (state !== "pendente")
    await query("update nuvi.charges set status = $2, updated_at = now() where id = $1 and status = 'pendente'", [id, state]);
}

/**
 * Confirma um carregamento junto da GPayGo, pela consulta à API. Serve para o botão "Já paguei" e
 * a verificação periódica do browser; se a consulta não responder, o webhook confirma depois.
 */
export async function refreshCharge(where: { id: string; companyId: string }): Promise<Charge | null> {
  const { rows } = await query<{ id: string; merchant_tx: string; status: ChargeState }>(
    "select id, merchant_tx, status from nuvi.charges where id = $1 and company_id = $2",
    [where.id, where.companyId],
  );
  const c = rows[0];
  if (!c) return null;
  if (c.status === "pendente") {
    const live = await verifyTransaction(c.merchant_tx);
    if (live) await applyState(c.id, live.state, live.reference);
  }
  return getChargeRow(c.id);
}

/**
 * Webhook da GPayGo (evento transaction.updated), já autenticado pela secret key. O estado vem da
 * consulta à API quando ela responde; senão, do próprio aviso. Confirmar duas vezes não duplica nada.
 */
export async function handleWebhook(payload: Record<string, unknown>): Promise<"ok" | "ignored"> {
  if (payload.event !== "transaction.updated") return "ignored";
  const data = asObj(payload.data);
  const tx = text(data.transaction_id, 40);
  if (!/^[A-Za-z0-9]{1,32}$/.test(tx)) return "ignored";
  const eventId = `gpaygo:${tx}:${text(data.status, 40) || "evento"}:${crypto.createHash("sha256").update(JSON.stringify(payload)).digest("hex").slice(0, 16)}`;
  await query("insert into nuvi.provider_events (id, provider, payload) values ($1, 'gpaygo', $2) on conflict do nothing", [
    eventId,
    JSON.stringify(payload).slice(0, 20_000),
  ]);
  const { rows } = await query<{ id: string; amount_kz: string; status: ChargeState }>(
    "select id, amount_kz, status from nuvi.charges where merchant_tx = $1 and provider = 'gpaygo'",
    [tx],
  );
  const c = rows[0];
  if (!c) return "ignored";
  if (c.status !== "pendente") return "ok";

  const live = await verifyTransaction(tx);
  const state = live?.state ?? stateOf(data.status);
  if (!state) return "ignored";
  // O valor creditado é sempre o que a marca pediu; um aviso de pagamento abaixo disso não conta.
  const paidKz = Number(data.net_amount ?? data.amount);
  if (state === "pago" && Number.isFinite(paidKz) && paidKz < Number(c.amount_kz)) {
    console.error(`[Nuvi] GPayGo: ${tx} pago com ${paidKz} Kz, esperava ${c.amount_kz} Kz. Não creditado.`);
    return "ignored";
  }
  const ref = asObj(data.reference) as Reference;
  await applyState(c.id, state, live?.reference ?? (ref.referenceNumber && ref.entity ? ref : null));
  return "ok";
}

/* ---------------- Pagar criadores ---------------- */

/** Paga pagamentos pendentes com o saldo da carteira: { ids }. Ou todos, ou nenhum. */
export async function payPayouts(companyId: string, body: Record<string, unknown>) {
  const ids = idsOf(body.ids);
  const paid = await transaction(async (q) => {
    await q("select pg_advisory_xact_lock(hashtext($1))", [companyId]);
    const { rows } = await q<{ id: string; creator_id: string; amount_kz: string; title: string | null; campaign: string | null }>(
      `select p.id, p.creator_id, p.amount_kz, s.title, ca.form ->> 'name' as campaign
       from nuvi.payouts p left join nuvi.submissions s on s.id = p.submission_id left join nuvi.campaigns ca on ca.id = s.campaign_id
       where p.company_id = $1 and p.id = any($2::uuid[]) and p.status = 'pendente' for update of p`,
      [companyId, ids],
    );
    if (rows.length !== ids.length) throw new ApiError(409, "Alguns pagamentos já não estão por pagar. Recarrega a página.");
    const total = rows.reduce((n, r) => n + Number(r.amount_kz), 0);
    const bal = await q<{ available: string }>(
      "select coalesce(sum(amount_kz) filter (where bucket = 'disponivel'), 0) as available from nuvi.wallet_entries where company_id = $1",
      [companyId],
    );
    if (Number(bal.rows[0].available) < total) {
      throw new ApiError(409, `Saldo insuficiente: precisas de ${total.toLocaleString("pt-PT")} Kz. Carrega a carteira primeiro.`);
    }
    for (const r of rows) {
      await q("update nuvi.payouts set status = 'pago', paid_at = now() where id = $1", [r.id]);
      await q("insert into nuvi.wallet_entries (company_id, bucket, amount_kz, reason, payout_id) values ($1, 'disponivel', $2, $3, $4)", [
        companyId,
        -Number(r.amount_kz),
        `Pagamento: ${text(r.title, 80) || "vídeo"}`,
        r.id,
      ]);
    }
    return rows;
  });
  for (const r of paid) {
    const kz = Number(r.amount_kz).toLocaleString("pt-PT");
    void notifyCreator(r.creator_id, {
      title: "Recebeste um pagamento",
      body: `${kz} Kz por ${text(r.title, 80) || "um vídeo"}${r.campaign ? ` em ${text(r.campaign, 120)}` : ""}. Já podes pedir o levantamento.`,
      tag: "Pagamento",
      href: "/criador/carteira",
      facts: [
        { label: "Valor", value: `${kz} Kz` },
        { label: "Vídeo", value: text(r.title, 80) || "Vídeo" },
        { label: "Campanha", value: text(r.campaign, 120) },
      ],
    });
  }
  void activity(
    companyId,
    "pagamento",
    `Pagaste ${paid.length} ${paid.length === 1 ? "vídeo" : "vídeos"}`,
    `${paid.reduce((n, r) => n + Number(r.amount_kz), 0).toLocaleString("pt-PT")} Kz`,
  );
  return { paid: paid.length };
}

/* ---------------- Levantamentos do criador ---------------- */

export type PayoutMethod =
  { kind: "express" | "unitel" | "afrimoney"; phone: string; name: string } | { kind: "transferencia"; iban: string; name: string };

export function cleanPayoutMethod(v: unknown): PayoutMethod {
  const o = asObj(v);
  const name = text(o.name, 100);
  if (!name) throw new ApiError(400, "Escreve o nome de quem recebe.");
  if (o.kind === "transferencia") {
    const iban = text(o.iban, 40)
      .replace(/[\s.-]/g, "")
      .toUpperCase();
    if (!/^AO\d{23}$/.test(iban)) throw new ApiError(400, "Confirma o IBAN: AO seguido de 23 algarismos.");
    return { kind: "transferencia", iban, name };
  }
  if (o.kind === "express" || o.kind === "unitel" || o.kind === "afrimoney") {
    const phone = parsePhone(text(o.phone, 30));
    if (!phone) throw new ApiError(400, "Escreve os 9 algarismos do telemóvel, a começar por 9.");
    return { kind: o.kind, phone, name };
  }
  throw new ApiError(400, "Escolhe como queres receber.");
}

/** Só os últimos algarismos saem do servidor. */
export const maskMethod = (m: PayoutMethod) => ({
  kind: m.kind,
  name: m.name,
  account: m.kind === "transferencia" ? `•••• ${m.iban.slice(-4)}` : `•••• ${m.phone.slice(-3)}`,
});

export interface Withdrawal {
  id: string;
  amountKz: number;
  status: "pedido" | "processamento" | "pago" | "recusado";
  method: ReturnType<typeof maskMethod>;
  note: string;
  createdAt: string;
  decidedAt: string | null;
}

export async function listWithdrawals(accountId: string): Promise<Withdrawal[]> {
  const { rows } = await query<{
    id: string;
    amount_kz: string;
    status: Withdrawal["status"];
    method: PayoutMethod;
    note: string;
    created_at: Date;
    decided_at: Date | null;
  }>(
    "select id, amount_kz, status, method, note, created_at, decided_at from nuvi.withdrawals where creator_id = $1 order by created_at desc limit 100",
    [accountId],
  );
  return rows.map((r) => ({
    id: r.id,
    amountKz: Number(r.amount_kz),
    status: r.status,
    method: maskMethod(r.method),
    note: r.note,
    createdAt: r.created_at.toISOString(),
    decidedAt: r.decided_at?.toISOString() ?? null,
  }));
}

/** Guarda como o criador quer receber. Devolve a versão mascarada. */
export async function savePayoutMethod(accountId: string, body: Record<string, unknown>) {
  const m = body.method === null ? null : cleanPayoutMethod(body.method);
  await query("update nuvi.creators set payout_method = $2, updated_at = now() where id = $1", [accountId, m ? JSON.stringify(m) : null]);
  return { method: m ? maskMethod(m) : null };
}

export async function getPayoutMethod(accountId: string) {
  const { rows } = await query<{ payout_method: PayoutMethod | null }>("select payout_method from nuvi.creators where id = $1", [accountId]);
  return rows[0]?.payout_method ? maskMethod(rows[0].payout_method) : null;
}

/** O criador pede um levantamento do que já recebeu: { amountKz }. */
export async function requestWithdrawal(accountId: string, body: Record<string, unknown>): Promise<Withdrawal> {
  const amount = Number(body.amountKz);
  if (!Number.isInteger(amount) || amount < MIN_WITHDRAW)
    throw new ApiError(400, `O levantamento mínimo é ${MIN_WITHDRAW.toLocaleString("pt-PT")} Kz.`);
  return transaction(async (q) => {
    await q("select pg_advisory_xact_lock(hashtext($1))", [accountId]);
    const { rows } = await q<{ payout_method: PayoutMethod | null; name: string; paid: string; withdrawn: string; open: number }>(
      `select c.payout_method, c.name,
         (select coalesce(sum(amount_kz), 0) from nuvi.payouts where creator_id = $1 and status = 'pago') as paid,
         (select coalesce(sum(amount_kz), 0) from nuvi.withdrawals where creator_id = $1 and status <> 'recusado') as withdrawn,
         (select count(*)::int from nuvi.withdrawals where creator_id = $1 and status in ('pedido', 'processamento')) as open
       from nuvi.creators c where c.id = $1`,
      [accountId],
    );
    const c = rows[0];
    if (!c) throw notFound();
    if (!c.payout_method) throw new ApiError(409, "Diz primeiro como queres receber.");
    if (c.open > 0) throw new ApiError(409, "Já tens um levantamento em curso. Espera que seja pago.");
    const balance = Number(c.paid) - Number(c.withdrawn);
    if (amount > balance) throw new ApiError(409, `Só tens ${balance.toLocaleString("pt-PT")} Kz para levantar.`);
    const made = await q<{ id: string; created_at: Date }>(
      "insert into nuvi.withdrawals (creator_id, amount_kz, method) values ($1, $2, $3) returning id, created_at",
      [accountId, amount, JSON.stringify(c.payout_method)],
    );
    void notifyCreator(
      accountId,
      {
        title: "Levantamento pedido",
        body: `Pediste ${amount.toLocaleString("pt-PT")} Kz. A Nuvi paga em até 3 dias úteis.`,
        tag: "Pagamento",
        href: "/criador/carteira",
      },
      true,
    );
    return {
      id: made.rows[0].id,
      amountKz: amount,
      status: "pedido",
      method: maskMethod(c.payout_method),
      note: "",
      createdAt: made.rows[0].created_at.toISOString(),
      decidedAt: null,
    };
  });
}

export async function cancelWithdrawal(accountId: string, id: string) {
  if (!isUuid(id)) throw notFound();
  const own = await query("select 1 from nuvi.withdrawals where id = $1 and creator_id = $2", [id, accountId]);
  if (!own.rows[0]) throw notFound();
  const { rowCount } = await query("delete from nuvi.withdrawals where id = $1 and creator_id = $2 and status = 'pedido'", [id, accountId]);
  if (rowCount !== 1) throw new ApiError(409, "Este levantamento já está a ser processado.");
}

/* ---------------- Equipa da Nuvi: pagar os levantamentos ---------------- */

export interface AdminWithdrawal extends Omit<Withdrawal, "method"> {
  /** Completo, sem máscara: a equipa precisa do número para pagar. */
  method: PayoutMethod;
  creator: { id: string; name: string; handle: string; email: string };
  /** Quanto o criador ainda tem por levantar depois deste pedido. */
  balanceKz: number;
}

export async function listAllWithdrawals(): Promise<AdminWithdrawal[]> {
  const { rows } = await query<{
    id: string;
    amount_kz: string;
    status: Withdrawal["status"];
    method: PayoutMethod;
    note: string;
    created_at: Date;
    decided_at: Date | null;
    creator_id: string;
    name: string;
    handle: string;
    email: string;
    balance: string;
  }>(
    `select w.id, w.amount_kz, w.status, w.method, w.note, w.created_at, w.decided_at, c.id as creator_id, c.name, c.handle, a.email,
       (select coalesce(sum(amount_kz), 0) from nuvi.payouts where creator_id = c.id and status = 'pago')
       - (select coalesce(sum(amount_kz), 0) from nuvi.withdrawals where creator_id = c.id and status <> 'recusado') as balance
     from nuvi.withdrawals w join nuvi.creators c on c.id = w.creator_id join nuvi.accounts a on a.id = c.id
     order by (w.status in ('pedido', 'processamento')) desc, w.created_at desc limit 500`,
  );
  return rows.map((r) => ({
    id: r.id,
    amountKz: Number(r.amount_kz),
    status: r.status,
    method: r.method,
    note: r.note,
    createdAt: r.created_at.toISOString(),
    decidedAt: r.decided_at?.toISOString() ?? null,
    creator: { id: r.creator_id, name: r.name, handle: r.handle, email: r.email },
    balanceKz: Number(r.balance),
  }));
}

const KIND_LABEL: Record<PayoutMethod["kind"], string> = {
  express: "Multicaixa Express",
  unitel: "Unitel Money",
  afrimoney: "Afrimoney",
  transferencia: "Transferência bancária",
};

const NEXT_STATUS: Record<Withdrawal["status"], Withdrawal["status"][]> = {
  pedido: ["processamento", "pago", "recusado"],
  processamento: ["pago", "recusado"],
  pago: [],
  recusado: [],
};

/** A equipa marca um levantamento como em processamento, pago ou recusado: { status, note? }. */
export async function decideWithdrawal(id: string, body: Record<string, unknown>) {
  if (!isUuid(id)) throw notFound();
  const status = (["processamento", "pago", "recusado"] as const).find((s) => s === body.status);
  if (!status) throw new ApiError(400, "Escolhe um estado válido.");
  const note = text(body.note, 300);
  if (status === "recusado" && !note) throw new ApiError(400, "Diz ao criador porque foi recusado.");
  const r = await transaction(async (q) => {
    const cur = await q<{ status: Withdrawal["status"]; creator_id: string; amount_kz: string; method: PayoutMethod }>(
      "select status, creator_id, amount_kz, method from nuvi.withdrawals where id = $1 for update",
      [id],
    );
    const w = cur.rows[0];
    if (!w) throw notFound();
    if (!NEXT_STATUS[w.status].includes(status)) throw new ApiError(409, `Este levantamento já está ${w.status}.`);
    await q(
      "update nuvi.withdrawals set status = $2, note = $3, decided_at = case when $2 = 'processamento' then null else now() end where id = $1",
      [id, status, note],
    );
    return w;
  });
  const kz = Number(r.amount_kz).toLocaleString("pt-PT");
  if (status === "pago")
    void notifyCreator(r.creator_id, {
      title: "Levantamento pago",
      body: `A Nuvi enviou-te ${kz} Kz${note ? `. ${note}` : "."}`,
      tag: "Pagamento",
      href: "/criador/carteira",
      facts: [
        { label: "Valor", value: `${kz} Kz` },
        { label: "Para", value: `${KIND_LABEL[r.method.kind]} · ${r.method.name}` },
      ],
    });
  if (status === "recusado")
    void notifyCreator(r.creator_id, {
      title: "Levantamento recusado",
      body: `O levantamento de ${kz} Kz não foi feito: ${note}`,
      tag: "Pagamento",
      href: "/criador/carteira",
    });
  return { id, status, note };
}
