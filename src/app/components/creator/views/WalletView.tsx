"use client";

import ConfirmDialog from "@/app/components/campaigns/ConfirmDialog";
import { failedOf, LoadError, toast } from "@/app/components/feedback";
import Link from "next/link";
import { useRef, useState, type FormEvent, type ReactNode } from "react";
import { HugeiconsIcon } from "@hugeicons/react";
import { BankIcon, Clock01Icon, Invoice01Icon, MoneyReceive01Icon, PencilEdit02Icon } from "@hugeicons/core-free-icons";
import AppIcon, { type AppId } from "@/app/components/AppIcon";
import { fmtNum } from "@/app/components/campaigns/campaign-model";
import { useDialog } from "@/app/components/dashboard/useDialog";
import { levelOf } from "@/lib/creator-model";
import {
  cancelWithdrawal,
  requestWithdrawal,
  savePayoutMethod,
  useEarnings,
  usePortfolio,
  useWallet,
  type PayoutKind,
  type PayoutMethodView,
  type Withdrawal,
} from "../data";
import { LevelGem, Chevron, Panel, ProfileTabs, RowText, ui } from "../parts";

const card = ui.card;
const row = `${ui.card} flex items-center gap-3.5 p-4`;

const DAY = new Intl.DateTimeFormat("pt-PT", { day: "numeric", month: "long", year: "numeric" });
const MIN_WITHDRAW = 2000;

const KINDS: { id: PayoutKind; label: string; icon: AppId | null }[] = [
  { id: "express", label: "Multicaixa Express", icon: "multicaixa-express" },
  { id: "unitel", label: "Unitel Money", icon: "unitel-money" },
  { id: "afrimoney", label: "Afrimoney", icon: "afrimoney" },
  { id: "transferencia", label: "Transferência bancária", icon: null },
];
const kindLabel = (k: PayoutKind) => KINDS.find((x) => x.id === k)?.label ?? k;

const WD_STATUS: Record<Withdrawal["status"], { label: string; cls: string }> = {
  pedido: { label: "Pedido", cls: "bg-(--nv-accent-soft) text-(--nv-accent)" },
  processamento: { label: "Em processamento", cls: "bg-[#FF9500]/14 text-(--nv-warning)" },
  pago: { label: "Pago", cls: "bg-[#34C759]/15 text-(--nv-success)" },
  recusado: { label: "Recusado", cls: "bg-(--nv-fill) text-(--nv-text-2)" },
};

export default function WalletView() {
  const earnings = useEarnings();
  const data = earnings.data;
  const paid = data?.paidKz ?? 0;
  const pending = data?.pendingKz ?? 0;
  const balance = data?.balanceKz ?? 0;
  const approved = data?.approvedVideos ?? 0;
  const { level } = levelOf(approved);
  const portfolio = usePortfolio();
  const payments = portfolio.data?.payments;
  const wallet = useWallet();
  const failed = failedOf([earnings, wallet, portfolio]);
  const method = wallet.data?.method ?? null;
  const withdrawals = wallet.data?.withdrawals ?? [];
  const openWithdrawal = withdrawals.find((w) => w.status === "pedido" || w.status === "processamento");
  const [editing, setEditing] = useState(false);
  const [withdrawing, setWithdrawing] = useState(false);
  // Cancelar um levantamento pede confirmação e não aceita duplo clique.
  const [undoing, setUndoing] = useState<{ id: string; amountKz: number } | null>(null);
  const [undoBusy, setUndoBusy] = useState(false);
  const [undoFail, setUndoFail] = useState("");
  const confirmUndo = async () => {
    if (!undoing || undoBusy) return;
    setUndoBusy(true);
    setUndoFail("");
    const r = await cancelWithdrawal(undoing.id);
    setUndoBusy(false);
    if (!r.ok) return setUndoFail(r.error);
    setUndoing(null);
    changed();
    toast("Levantamento cancelado. O dinheiro voltou ao saldo.");
  };

  const changed = () => {
    wallet.reload();
    earnings.reload();
  };

  if (failed)
    return (
      <div className="flex flex-col gap-6">
        <h1 className="sr-only">Dinheiro</h1>
        <ProfileTabs current="/criador/carteira" />
        <Panel>
          <LoadError message={failed.message} onRetry={failed.retry} />
        </Panel>
      </div>
    );

  return (
    <div className="flex flex-col gap-6">
      <h1 className="sr-only">Dinheiro</h1>
      <ProfileTabs current="/criador/carteira" />

      <div className="grid gap-3 md:grid-cols-[1.15fr_1fr]">
        {/* Saldo */}
        <section aria-label="Saldo" className={`${card} flex flex-col items-center justify-center px-6 py-9 text-center`}>
          <p className="text-[14px] font-semibold text-(--nv-text-2)">Disponível para levantar</p>
          <p className={`mt-3 leading-none font-bold tracking-[-0.04em] tabular-nums ${earnings.loading && !data ? "opacity-40" : ""}`}>
            <span className="text-[52px]">{fmtNum(balance)}</span>
            <span className="ml-1.5 text-[22px] text-(--nv-text-2)">Kz</span>
          </p>
          <p className="mt-3 text-[13.5px] font-medium text-(--nv-text-2)">
            Ganho com a Nuvi: <span className="font-bold text-(--nv-text) tabular-nums">{fmtNum(paid)} Kz</span>
            {pending > 0 && (
              <>
                {" · "}A receber: <span className="font-bold text-(--nv-text) tabular-nums">{fmtNum(pending)} Kz</span>
              </>
            )}
          </p>
          {openWithdrawal ? (
            <p className="mt-6 inline-flex items-center gap-1.5 rounded-full bg-(--nv-accent-soft) px-4 py-2 text-[13px] font-semibold text-(--nv-accent)">
              <HugeiconsIcon icon={Clock01Icon} size={15} strokeWidth={2} />
              Levantamento de {fmtNum(openWithdrawal.amountKz)} Kz em curso
            </p>
          ) : (
            <button
              type="button"
              onClick={() => (method ? setWithdrawing(true) : setEditing(true))}
              disabled={balance < MIN_WITHDRAW}
              className="nuvi-btn sq mt-6 w-full max-w-[300px] !h-12 disabled:!cursor-not-allowed disabled:!bg-none disabled:!bg-(--nv-fill) disabled:!text-(--nv-text-2) disabled:!shadow-none"
            >
              <HugeiconsIcon icon={MoneyReceive01Icon} size={18} strokeWidth={2} />
              Levantar
            </button>
          )}
          {!openWithdrawal && balance < MIN_WITHDRAW && (
            <p className="mt-2 text-[12.5px] font-semibold text-(--nv-text-2)">Levantamento mínimo: {fmtNum(MIN_WITHDRAW)} Kz</p>
          )}
        </section>

        {/* Ao lado */}
        <div className="flex min-w-0 flex-col gap-3">
          <button type="button" onClick={() => setEditing(true)} className={`${row} ${ui.cardHover} w-full min-w-0 cursor-pointer text-left`}>
            {method ? (
              <>
                <span className={ui.icon}>
                  {method.kind === "transferencia" ? (
                    <HugeiconsIcon icon={BankIcon} size={20} strokeWidth={1.9} />
                  ) : (
                    <AppIcon id={KINDS.find((k) => k.id === method.kind)!.icon!} size={24} />
                  )}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-[15px] font-bold">{kindLabel(method.kind)}</span>
                  <span className="block truncate text-[12.5px] text-(--nv-text-2)">
                    {method.name} · {method.account}
                  </span>
                </span>
                <HugeiconsIcon icon={PencilEdit02Icon} size={18} strokeWidth={2} className="shrink-0 text-(--nv-text-2)" />
              </>
            ) : (
              <>
                <RowText
                  icon={Invoice01Icon}
                  title="Como vais receber"
                  body={wallet.loading && !wallet.data ? "A carregar…" : "Multicaixa Express, Unitel Money, Afrimoney ou banco"}
                />
                <span className="flex shrink-0 -space-x-1.5">
                  <AppIcon id="multicaixa-express" size={24} />
                  <AppIcon id="unitel-money" size={24} />
                  <AppIcon id="afrimoney" size={24} />
                </span>
              </>
            )}
          </button>

          <Link href="/criador/nivel" className={`${row} ${ui.cardHover}`}>
            <span aria-hidden className={ui.icon} style={{ background: `${level.color}1f` }}>
              <LevelGem color={level.color} size={24} />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-[15px] font-bold">Nível {level.label}</span>
              <span className="block text-[12.5px] text-(--nv-text-2)">
                {approved} {approved === 1 ? "vídeo aprovado" : "vídeos aprovados"}
              </span>
            </span>
            <Chevron />
          </Link>

          <p className="px-1 text-[12.5px] leading-relaxed text-(--nv-text-2)">
            A marca paga à Nuvi quando aprova o vídeo. Assim que o pagamento entra, podes pedir o levantamento e a Nuvi envia-te o dinheiro em até 3
            dias úteis.
          </p>
        </div>
      </div>

      {/* Levantamentos */}
      {withdrawals.length > 0 && (
        <section className="flex flex-col gap-3">
          <h2 className="px-1 text-[17px] font-bold tracking-[-0.02em] text-(--nv-text)">Levantamentos</h2>
          <div className={`${card} !p-2`}>
            <ul>
              {withdrawals.map((w, i) => {
                const st = WD_STATUS[w.status];
                return (
                  <li key={w.id} className={`flex items-center gap-3 px-3 py-3 ${i > 0 ? "border-t border-(--nv-line)" : ""}`}>
                    <RowText
                      icon={MoneyReceive01Icon}
                      tone={w.status === "pago" ? "#34C759" : w.status === "recusado" ? "#8E8E93" : "#4EA7EB"}
                      title={`${kindLabel(w.method.kind)} · ${w.method.account}`}
                      body={`${DAY.format(new Date(w.createdAt))}${w.note ? ` · ${w.note}` : ""}`}
                    />
                    <span className="text-[15px] font-bold tabular-nums">−{fmtNum(w.amountKz)} Kz</span>
                    <span className={`shrink-0 rounded-full px-2.5 py-1 text-[11.5px] font-bold ${st.cls}`}>{st.label}</span>
                    {w.status === "pedido" && (
                      <button
                        type="button"
                        onClick={() => {
                          setUndoFail("");
                          setUndoing({ id: w.id, amountKz: w.amountKz });
                        }}
                        className="shrink-0 cursor-pointer text-[12.5px] font-semibold text-(--nv-text-2) hover:text-(--nv-danger)"
                      >
                        Cancelar
                      </button>
                    )}
                  </li>
                );
              })}
            </ul>
          </div>
        </section>
      )}

      {/* Histórico */}
      <section className="flex flex-col gap-3">
        <h2 className="px-1 text-[17px] font-bold tracking-[-0.02em] text-(--nv-text)">Pagamentos recebidos</h2>
        <div className={`${card} !p-2`}>
          {payments?.length ? (
            <ul>
              {payments.map((p, i) => (
                <li key={`${p.at}-${i}`} className={`flex items-center gap-3 px-3 py-3 ${i > 0 ? "border-t border-(--nv-line)" : ""}`}>
                  <RowText icon={Invoice01Icon} tone="#34C759" title="Pagamento recebido" body={DAY.format(new Date(p.at))} />
                  <span className="text-[15px] font-bold tabular-nums">+{fmtNum(p.amountKz)} Kz</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="px-3 py-6 text-center text-[14px] text-(--nv-text-2)">
              {payments ? "Ainda sem pagamentos. Aparecem aqui quando uma marca te pagar." : " "}
            </p>
          )}
        </div>
      </section>

      {editing && (
        <MethodDialog
          method={method}
          onClose={() => setEditing(false)}
          onSaved={(hadNone) => {
            setEditing(false);
            changed();
            toast("Método de pagamento guardado");
            if (hadNone && balance >= MIN_WITHDRAW) setWithdrawing(true);
          }}
        />
      )}
      {withdrawing && method && (
        <WithdrawDialog
          method={method}
          balance={balance}
          onClose={() => setWithdrawing(false)}
          onDone={() => {
            setWithdrawing(false);
            changed();
            toast("Levantamento pedido. Avisamos-te quando for pago.");
          }}
        />
      )}
      {undoing && (
        <ConfirmDialog
          title="Cancelar o levantamento?"
          body={`Os ${fmtNum(undoing.amountKz)} Kz voltam ao teu saldo. Podes pedir outra vez quando quiseres.`}
          error={undoFail || undefined}
          confirmLabel={undoBusy ? "A cancelar…" : "Cancelar pedido"}
          cancelLabel="Manter"
          busy={undoBusy}
          icon={MoneyReceive01Icon}
          onClose={() => !undoBusy && setUndoing(null)}
          onConfirm={confirmUndo}
        />
      )}
    </div>
  );
}

/* ---------------- Diálogos ---------------- */

function Sheet({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  const panel = useRef<HTMLDivElement>(null);
  useDialog(true, onClose, panel);
  return (
    <div
      className="fixed inset-0 z-[60] flex items-end justify-center bg-(--nv-scrim) p-0 backdrop-blur-[2px] sm:items-center sm:p-4"
      onPointerDown={(e) => e.target === e.currentTarget && onClose()}
    >
      <div
        ref={panel}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className="sq w-full max-w-[460px] rounded-t-[28px] bg-(--nv-panel) p-5 shadow-[0_0_0_0.5px_var(--nv-line)] sm:rounded-[28px] sm:p-6"
      >
        <h2 className="text-[20px] font-bold tracking-[-0.02em]">{title}</h2>
        {children}
      </div>
    </div>
  );
}

function MethodDialog({ method, onClose, onSaved }: { method: PayoutMethodView | null; onClose: () => void; onSaved: (hadNone: boolean) => void }) {
  const [kind, setKind] = useState<PayoutKind>(method?.kind ?? "express");
  const [name, setName] = useState(method?.name ?? "");
  const [phone, setPhone] = useState("");
  const [iban, setIban] = useState("");
  const [busy, setBusy] = useState(false);
  const [fail, setFail] = useState("");

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    setFail("");
    const r = await savePayoutMethod(kind === "transferencia" ? { kind, name, iban } : { kind, name, phone });
    setBusy(false);
    if (!r.ok) return setFail(r.error);
    onSaved(!method);
  };

  return (
    <Sheet title="Como queres receber" onClose={onClose}>
      <form onSubmit={submit} className="mt-4 flex flex-col gap-4">
        <div role="group" aria-label="Forma de pagamento" className="grid grid-cols-2 gap-2">
          {KINDS.map((k) => (
            <button
              key={k.id}
              type="button"
              onClick={() => setKind(k.id)}
              aria-pressed={kind === k.id}
              className={`flex h-12 items-center gap-2 rounded-[16px] px-3 text-left text-[13.5px] font-semibold ${kind === k.id ? "bg-(--nv-text) text-(--nv-panel)" : "bg-(--nv-fill)"}`}
            >
              {k.icon ? <AppIcon id={k.icon} size={22} /> : <HugeiconsIcon icon={BankIcon} size={20} strokeWidth={1.9} />}
              <span className="min-w-0 truncate">{k.label}</span>
            </button>
          ))}
        </div>
        <label className="flex flex-col gap-1.5">
          <span className={ui.label}>Nome de quem recebe</span>
          <input value={name} onChange={(e) => setName(e.target.value)} required maxLength={100} autoComplete="name" className={ui.field} />
        </label>
        {kind === "transferencia" ? (
          <label className="flex flex-col gap-1.5">
            <span className={ui.label}>IBAN</span>
            <input
              value={iban}
              onChange={(e) => setIban(e.target.value)}
              required
              placeholder="AO06 0000 0000 0000 0000 0000 0"
              className={ui.field}
            />
          </label>
        ) : (
          <label className="flex flex-col gap-1.5">
            <span className={ui.label}>Telemóvel associado</span>
            <input
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              required
              inputMode="numeric"
              placeholder="9XX XXX XXX"
              autoComplete="tel-national"
              className={ui.field}
            />
          </label>
        )}
        {method && (
          <p className="text-[12.5px] text-(--nv-text-2)">
            Guardado: {kindLabel(method.kind)} · {method.account}. Ao guardar, substitui.
          </p>
        )}
        {fail && (
          <p role="alert" className="text-[13px] font-medium text-(--nv-danger)">
            {fail}
          </p>
        )}
        <div className="flex gap-2">
          <button type="submit" disabled={busy} className="nuvi-btn sq flex-1 !h-12">
            {busy ? "A guardar…" : "Guardar"}
          </button>
          <button type="button" onClick={onClose} className={`${ui.secondaryBtn} !h-12`}>
            Cancelar
          </button>
        </div>
      </form>
    </Sheet>
  );
}

function WithdrawDialog({
  method,
  balance,
  onClose,
  onDone,
}: {
  method: PayoutMethodView;
  balance: number;
  onClose: () => void;
  onDone: () => void;
}) {
  const [amount, setAmount] = useState(String(balance));
  const [busy, setBusy] = useState(false);
  const [fail, setFail] = useState("");
  const value = Number(amount.replace(/\D/g, ""));

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    setFail("");
    const r = await requestWithdrawal(value);
    setBusy(false);
    if (!r.ok) return setFail(r.error);
    onDone();
  };

  return (
    <Sheet title="Levantar" onClose={onClose}>
      <form onSubmit={submit} className="mt-4 flex flex-col gap-4">
        <label className="flex flex-col gap-1.5">
          <span className={ui.label}>Quanto (Kz)</span>
          <input
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            inputMode="numeric"
            required
            className={`${ui.field} text-[20px] font-bold tabular-nums`}
          />
        </label>
        <div className="flex flex-wrap gap-1.5">
          {[0.5, 1].map((f) => (
            <button
              key={f}
              type="button"
              onClick={() => setAmount(String(Math.floor((balance * f) / 100) * 100))}
              className={`${ui.secondaryBtn} !h-9 !px-3 !text-[12.5px]`}
            >
              {f === 1 ? "Tudo" : "Metade"}
            </button>
          ))}
        </div>
        <p className="rounded-[14px] bg-(--nv-fill) px-3.5 py-3 text-[13.5px]">
          Vai para <span className="font-bold">{kindLabel(method.kind)}</span> · {method.name} · {method.account}
        </p>
        <p className="text-[12.5px] text-(--nv-text-2)">
          Disponível: {fmtNum(balance)} Kz · mínimo {fmtNum(MIN_WITHDRAW)} Kz. A Nuvi envia em até 3 dias úteis.
        </p>
        {fail && (
          <p role="alert" className="text-[13px] font-medium text-(--nv-danger)">
            {fail}
          </p>
        )}
        <div className="flex gap-2">
          <button type="submit" disabled={busy || value < MIN_WITHDRAW || value > balance} className="nuvi-btn sq flex-1 !h-12">
            {busy ? "A pedir…" : `Pedir ${value ? fmtNum(value) : ""} Kz`}
          </button>
          <button type="button" onClick={onClose} className={`${ui.secondaryBtn} !h-12`}>
            Cancelar
          </button>
        </div>
      </form>
    </Sheet>
  );
}
