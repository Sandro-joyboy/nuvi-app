"use client";

import { LoadError, toast } from "@/app/components/feedback";
import { useRef, useState, type FormEvent, type ReactNode } from "react";
import { HugeiconsIcon } from "@hugeicons/react";
import { BankIcon, Copy01Icon, MoneySend01Icon, Tick02Icon } from "@hugeicons/core-free-icons";
import AppIcon, { type AppId } from "@/app/components/AppIcon";
import { useCreatorApi } from "@/app/components/creator/data";
import { PageTitle, ui } from "@/app/components/creator/parts";
import { useDialog } from "@/app/components/dashboard/useDialog";
import { api } from "@/app/components/sync/api";
import type { AdminWithdrawal } from "@/lib/payments";

// Levantamentos pedidos pelos criadores. A Nuvi paga fora da plataforma (Express, Unitel,
// Afrimoney ou transferência) e marca aqui como pago; o criador recebe o aviso.

type Status = AdminWithdrawal["status"];
type Tab = "abertos" | "historico";

const KIND: Record<AdminWithdrawal["method"]["kind"], { label: string; icon: AppId | null }> = {
  express: { label: "Multicaixa Express", icon: "multicaixa-express" },
  unitel: { label: "Unitel Money", icon: "unitel-money" },
  afrimoney: { label: "Afrimoney", icon: "afrimoney" },
  transferencia: { label: "Transferência bancária", icon: null },
};

const STATUS: Record<Status, { label: string; cls: string }> = {
  pedido: { label: "Pedido", cls: "bg-(--nv-accent-soft) text-(--nv-accent)" },
  processamento: { label: "Em processamento", cls: "bg-[#FF9500]/14 text-(--nv-warning)" },
  pago: { label: "Pago", cls: "bg-[#34C759]/15 text-(--nv-success)" },
  recusado: { label: "Recusado", cls: "bg-(--nv-fill) text-(--nv-text-2)" },
};

const DAY = new Intl.DateTimeFormat("pt-PT", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
const kz = (n: number) => `${n.toLocaleString("pt-PT")} Kz`;
const account = (m: AdminWithdrawal["method"]) => (m.kind === "transferencia" ? m.iban.replace(/(.{4})/g, "$1 ").trim() : m.phone);

export default function AdminWithdrawals() {
  const list = useCreatorApi<{ items: AdminWithdrawal[] }>("/api/admin/withdrawals", 60_000);
  const [tab, setTab] = useState<Tab>("abertos");
  const [deciding, setDeciding] = useState<{ w: AdminWithdrawal; status: Exclude<Status, "pedido"> } | null>(null);
  const items = list.data?.items ?? [];
  const open = items.filter((w) => w.status === "pedido" || w.status === "processamento");
  const shown = tab === "abertos" ? open : items.filter((w) => w.status === "pago" || w.status === "recusado");
  const total = open.reduce((n, w) => n + w.amountKz, 0);

  return (
    <div className="nuvi-ui flex flex-col gap-6">
      <PageTitle text="Pedidos dos criadores para receber o que ganharam. Paga fora da Nuvi e marca aqui.">Levantamentos</PageTitle>

      <div className="grid grid-cols-2 gap-3">
        <Stat label="Por pagar" value={kz(total)} />
        <Stat label="Pedidos abertos" value={String(open.length)} />
      </div>

      <div role="tablist" className="flex gap-2">
        {(
          [
            ["abertos", `Abertos${open.length ? ` · ${open.length}` : ""}`],
            ["historico", "Histórico"],
          ] as const
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={tab === id}
            onClick={() => setTab(id)}
            className={tab === id ? ui.outlineBtnOn : ui.outlineBtn}
          >
            {label}
          </button>
        ))}
      </div>

      {list.error && !list.data && <LoadError message={list.error} onRetry={list.reload} />}
      {list.error && list.data && <p className="text-[13.5px] font-semibold text-(--nv-danger)">{list.error}</p>}
      {!list.loading && !(list.error && !list.data) && shown.length === 0 && (
        <div className={`${ui.card} p-8 text-center text-[14px] text-(--nv-text-2)`}>
          {tab === "abertos" ? "Nenhum levantamento à espera. Está tudo pago." : "Ainda sem histórico."}
        </div>
      )}

      <ul className="flex flex-col gap-3">
        {shown.map((w) => (
          <Row key={w.id} w={w} onDecide={(status) => setDeciding({ w, status })} />
        ))}
      </ul>

      {deciding && (
        <DecideDialog
          w={deciding.w}
          status={deciding.status}
          onClose={() => setDeciding(null)}
          onDone={() => {
            setDeciding(null);
            list.reload();
          }}
        />
      )}
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className={`${ui.card} p-4`}>
      <p className="text-[12.5px] font-semibold text-(--nv-text-2)">{label}</p>
      <p className="mt-1 text-[22px] font-bold tracking-[-0.02em] tabular-nums">{value}</p>
    </div>
  );
}

function Row({ w, onDecide }: { w: AdminWithdrawal; onDecide: (s: Exclude<Status, "pedido">) => void }) {
  const k = KIND[w.method.kind];
  const st = STATUS[w.status];
  const openStatus = w.status === "pedido" || w.status === "processamento";
  return (
    <li className={`${ui.card} p-4 sm:p-5`}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[16px] font-bold">
            {w.creator.name} <span className="font-medium text-(--nv-text-2)">@{w.creator.handle}</span>
          </p>
          <p className="text-[12.5px] text-(--nv-text-2)">
            {w.creator.email} · pedido {DAY.format(new Date(w.createdAt))}
            {w.decidedAt && ` · decidido ${DAY.format(new Date(w.decidedAt))}`}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <span className={`rounded-full px-2.5 py-1 text-[12px] font-bold ${st.cls}`}>{st.label}</span>
          <span className="text-[20px] font-bold tracking-[-0.02em] tabular-nums">{kz(w.amountKz)}</span>
        </div>
      </div>

      <div className={`${ui.tile} mt-4 flex flex-wrap items-center gap-3 p-3`}>
        <span className={ui.icon}>{k.icon ? <AppIcon id={k.icon} size={22} /> : <HugeiconsIcon icon={BankIcon} size={20} strokeWidth={1.9} />}</span>
        <span className="min-w-[180px] flex-1">
          <span className="block text-[14px] font-bold">
            {k.label} · {w.method.name}
          </span>
          <span className="block font-mono text-[14px] tabular-nums text-(--nv-text-2)">{account(w.method)}</span>
        </span>
        <Copy value={w.method.kind === "transferencia" ? w.method.iban : w.method.phone} label="Copiar conta" />
        <span className="w-full text-[12.5px] text-(--nv-text-2) sm:w-auto">Saldo depois: {kz(w.balanceKz)}</span>
      </div>

      {w.note && <p className="mt-3 text-[13px] text-(--nv-text-2)">Nota: {w.note}</p>}

      {openStatus && (
        <div className="mt-4 flex flex-wrap gap-2">
          {w.status === "pedido" && (
            <button type="button" onClick={() => onDecide("processamento")} className={ui.secondaryBtn}>
              Em processamento
            </button>
          )}
          <button type="button" onClick={() => onDecide("pago")} className="nuvi-btn h-11 rounded-full px-5 text-[14.5px] font-semibold">
            <HugeiconsIcon icon={MoneySend01Icon} size={18} strokeWidth={2} /> Marcar como pago
          </button>
          <button type="button" onClick={() => onDecide("recusado")} className={`${ui.secondaryBtn} text-(--nv-danger)`}>
            Recusar
          </button>
        </div>
      )}
    </li>
  );
}

function Copy({ value, label }: { value: string; label: string }) {
  const [done, setDone] = useState(false);
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      onClick={() => {
        void navigator.clipboard?.writeText(value).then(() => {
          setDone(true);
          setTimeout(() => setDone(false), 1500);
        });
      }}
      className={ui.iconBtn}
    >
      <HugeiconsIcon icon={done ? Tick02Icon : Copy01Icon} size={18} strokeWidth={2} />
    </button>
  );
}

const TITLE: Record<Exclude<Status, "pedido">, string> = {
  processamento: "Marcar em processamento",
  pago: "Marcar como pago",
  recusado: "Recusar levantamento",
};

function DecideDialog({
  w,
  status,
  onClose,
  onDone,
}: {
  w: AdminWithdrawal;
  status: Exclude<Status, "pedido">;
  onClose: () => void;
  onDone: () => void;
}) {
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [fail, setFail] = useState("");
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    setFail("");
    const r = await api("PATCH", `/api/admin/withdrawals/${w.id}`, { status, note });
    setBusy(false);
    if (!r.ok) return setFail(r.error);
    toast(status === "pago" ? "Marcado como pago. Avisámos o criador." : status === "recusado" ? "Levantamento recusado" : "Em processamento");
    onDone();
  };
  return (
    <Sheet title={TITLE[status]} onClose={onClose}>
      <form onSubmit={submit} className="mt-4 flex flex-col gap-4">
        <p className="text-[14px] text-(--nv-text-2)">
          {kz(w.amountKz)} para {w.creator.name} por {KIND[w.method.kind].label}.
          {status === "pago" && " O criador recebe um aviso de que o dinheiro saiu."}
          {status === "recusado" && " O criador vê o motivo e o valor volta ao saldo dele."}
        </p>
        <label className="block">
          <span className={ui.label}>{status === "recusado" ? "Motivo" : "Nota para o criador (opcional)"}</span>
          <input
            value={note}
            onChange={(e) => setNote(e.target.value)}
            maxLength={300}
            required={status === "recusado"}
            placeholder={status === "pago" ? "Ex.: referência da transferência" : status === "recusado" ? "Ex.: o número não existe" : ""}
            className={ui.field}
          />
        </label>
        {fail && <p className="text-[13.5px] font-semibold text-(--nv-danger)">{fail}</p>}
        <div className="flex justify-end gap-2">
          <button type="button" onClick={onClose} className={ui.secondaryBtn}>
            Cancelar
          </button>
          <button type="submit" disabled={busy} className="nuvi-btn h-11 rounded-full px-5 text-[14.5px] font-semibold disabled:opacity-60">
            {busy ? "A guardar…" : TITLE[status]}
          </button>
        </div>
      </form>
    </Sheet>
  );
}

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
