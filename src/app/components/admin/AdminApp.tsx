"use client";

// A área da equipa da Nuvi: levantamentos, disputas, planos, NIF, contas, campanhas e entregas.
// Cada decisão pede um motivo, avisa quem é afetado e fica registada no servidor.
import { useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import { HugeiconsIcon } from "@hugeicons/react";
import {
  CheckmarkBadge01Icon,
  CrownIcon,
  JusticeScale01Icon,
  LinkSquare02Icon,
  Megaphone01Icon,
  MoneyReceive01Icon,
  PlayCircleIcon,
  Search01Icon,
  UserBlock01Icon,
  UserGroupIcon,
  Video01Icon,
  ViewIcon,
  ViewOffSlashIcon,
} from "@hugeicons/core-free-icons";
import { useCreatorApi } from "@/app/components/creator/data";
import { PageTitle, ui } from "@/app/components/creator/parts";
import { LoadError, Toaster, toast } from "@/app/components/feedback";
import { SessionExpiredDialog } from "@/app/components/session";
import { useDialog } from "@/app/components/dashboard/useDialog";
import { api } from "@/app/components/sync/api";
import type { AdminAccount, AdminCampaign, AdminDelivery, AdminDispute } from "@/lib/moderation";
import type { AdminNif } from "@/lib/nif";
import type { AdminPlanPayment } from "@/lib/plan-payments";
import AdminWithdrawals from "./AdminWithdrawals";

type View = "levantamentos" | "disputas" | "planos" | "nif" | "contas" | "campanhas" | "entregas";
const VIEWS: { id: View; label: string; icon: typeof UserGroupIcon }[] = [
  { id: "levantamentos", label: "Levantamentos", icon: MoneyReceive01Icon },
  { id: "disputas", label: "Disputas", icon: JusticeScale01Icon },
  { id: "planos", label: "Planos", icon: CrownIcon },
  { id: "nif", label: "NIF", icon: CheckmarkBadge01Icon },
  { id: "contas", label: "Contas", icon: UserGroupIcon },
  { id: "campanhas", label: "Campanhas", icon: Megaphone01Icon },
  { id: "entregas", label: "Entregas", icon: Video01Icon },
];

const DAY = new Intl.DateTimeFormat("pt-PT", { day: "numeric", month: "short", year: "numeric" });
const kz = (n: number) => `${n.toLocaleString("pt-PT")} Kz`;
const day = (iso: string) => DAY.format(new Date(iso));

export default function AdminApp() {
  const [view, setView] = useState<View>("levantamentos");
  const counts = useCreatorApi<{ withdrawals: number; disputes: number; blocked: number; hidden: number; plans: number; nifs: number }>(
    "/api/admin/counts",
    60_000,
  );

  // ?ver=disputas (vem dos e-mails). Lido depois de montar: o servidor não sabe o endereço.
  useEffect(() => {
    const v = new URLSearchParams(location.search).get("ver");
    const t = setTimeout(() => VIEWS.some((x) => x.id === v) && setView(v as View), 0);
    return () => clearTimeout(t);
  }, []);
  const go = (v: View) => {
    setView(v);
    history.replaceState(null, "", v === "levantamentos" ? "/admin" : `/admin?ver=${v}`);
  };
  const badge: Partial<Record<View, number>> = {
    levantamentos: counts.data?.withdrawals,
    disputas: counts.data?.disputes,
    planos: counts.data?.plans,
    nif: counts.data?.nifs,
  };

  return (
    <div className="nuvi-ui flex flex-col gap-6">
      <nav aria-label="Áreas da equipa" className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1 [scrollbar-width:none]">
        {VIEWS.map((v) => (
          <button
            key={v.id}
            type="button"
            aria-current={view === v.id ? "page" : undefined}
            onClick={() => go(v.id)}
            className={view === v.id ? ui.outlineBtnOn : ui.outlineBtn}
          >
            <HugeiconsIcon icon={v.icon} size={16} strokeWidth={2} />
            {v.label}
            {!!badge[v.id] && (
              <span
                className={`rounded-full px-1.5 text-[11.5px] font-bold tabular-nums ${view === v.id ? "bg-white/25" : "bg-[#FF3B30] text-white"}`}
              >
                {badge[v.id]}
              </span>
            )}
          </button>
        ))}
      </nav>

      {view === "levantamentos" && <AdminWithdrawals />}
      {view === "disputas" && <Disputes onChanged={counts.reload} />}
      {view === "planos" && <Plans onChanged={counts.reload} />}
      {view === "nif" && <Nifs onChanged={counts.reload} />}
      {view === "contas" && <Accounts />}
      {view === "campanhas" && <Campaigns />}
      {view === "entregas" && <Deliveries />}

      <Toaster />
      <SessionExpiredDialog />
    </div>
  );
}

/* ---------------- Peças comuns ---------------- */

/** Pesquisa com espera curta: só pede ao servidor quando se para de escrever. */
function useSearch() {
  const [typed, setTyped] = useState("");
  const [q, setQ] = useState("");
  useEffect(() => {
    const t = setTimeout(() => setQ(typed.trim()), 300);
    return () => clearTimeout(t);
  }, [typed]);
  return { typed, setTyped, q };
}

function Toolbar<T extends string>({
  search,
  placeholder,
  filters,
  filter,
  onFilter,
}: {
  search: ReturnType<typeof useSearch>;
  placeholder: string;
  filters: [T, string][];
  filter: T;
  onFilter: (f: T) => void;
}) {
  return (
    <div className="flex flex-col gap-3">
      <label className="relative block">
        <span className="sr-only">{placeholder}</span>
        <HugeiconsIcon
          icon={Search01Icon}
          size={18}
          strokeWidth={2}
          className="pointer-events-none absolute top-1/2 left-4 -translate-y-1/2 text-(--nv-text-2)"
        />
        <input
          type="search"
          value={search.typed}
          onChange={(e) => search.setTyped(e.target.value)}
          placeholder={placeholder}
          className={`${ui.field} !pl-11`}
        />
      </label>
      <div role="radiogroup" aria-label="Filtrar" className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1 [scrollbar-width:none]">
        {filters.map(([id, label]) => (
          <button
            key={id}
            type="button"
            role="radio"
            aria-checked={filter === id}
            onClick={() => onFilter(id)}
            className={filter === id ? ui.outlineBtnOn : ui.outlineBtn}
          >
            {label}
          </button>
        ))}
      </div>
    </div>
  );
}

function ListState({ loading, error, retry, empty, count }: { loading: boolean; error: string; retry: () => void; empty: string; count: number }) {
  if (error && count === 0) return <LoadError message={error} onRetry={retry} />;
  if (loading && count === 0)
    return (
      <div className="flex flex-col gap-3">
        {[0, 1, 2].map((i) => (
          <div key={i} className={`${ui.card} h-24 animate-pulse motion-reduce:animate-none`} />
        ))}
      </div>
    );
  if (count === 0) return <div className={`${ui.card} p-8 text-center text-[14px] text-(--nv-text-2)`}>{empty}</div>;
  return null;
}

function Pill({ tone, children }: { tone: "blue" | "green" | "orange" | "red" | "grey"; children: ReactNode }) {
  const cls = {
    blue: "bg-(--nv-accent-soft) text-(--nv-accent)",
    green: "bg-[#34C759]/15 text-(--nv-success)",
    orange: "bg-[#FF9500]/14 text-(--nv-warning)",
    red: "bg-[#FF3B30]/12 text-(--nv-danger)",
    grey: "bg-(--nv-fill) text-(--nv-text-2)",
  }[tone];
  return <span className={`shrink-0 rounded-full px-2.5 py-1 text-[12px] font-bold ${cls}`}>{children}</span>;
}

/** Pede o motivo de uma decisão e mostra o erro do servidor, sem duplo clique. */
function ReasonDialog({
  title,
  body,
  label,
  placeholder,
  confirm,
  danger = false,
  optional = false,
  min = 5,
  onSubmit,
  onClose,
}: {
  title: string;
  body: string;
  label: string;
  placeholder: string;
  confirm: string;
  danger?: boolean;
  optional?: boolean;
  /** Letras mínimas (quando não é opcional). */
  min?: number;
  /** Devolve o erro para mostrar, ou null se correu bem. */
  onSubmit: (note: string) => Promise<string | null>;
  onClose: () => void;
}) {
  const panel = useRef<HTMLFormElement>(null);
  const field = useRef<HTMLTextAreaElement>(null);
  const busyRef = useRef(false);
  useDialog(true, () => !busyRef.current && onClose(), panel, field);
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [fail, setFail] = useState("");
  const ready = optional || note.trim().length >= min;

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!ready || busy) return;
    busyRef.current = true;
    setBusy(true);
    setFail("");
    const err = await onSubmit(note.trim());
    busyRef.current = false;
    setBusy(false);
    if (err) setFail(err);
  };

  return (
    <div
      className="fixed inset-0 z-[60] flex items-end justify-center bg-(--nv-scrim) backdrop-blur-[3px] sm:items-center sm:p-4"
      onPointerDown={(e) => e.target === e.currentTarget && !busy && onClose()}
    >
      <form
        ref={panel}
        onSubmit={submit}
        role="dialog"
        aria-modal="true"
        aria-labelledby="reason-title"
        className="sq w-full max-w-[460px] rounded-t-[28px] bg-(--nv-panel) p-5 text-(--nv-text) shadow-[0_0_0_0.5px_var(--nv-line),0_30px_80px_-20px_var(--nv-shadow)] sm:rounded-[28px] sm:p-6"
      >
        <h2 id="reason-title" className="text-[20px] font-bold tracking-[-0.02em]">
          {title}
        </h2>
        <p className="mt-1 text-[14px] text-(--nv-text-2)">{body}</p>
        <label className="mt-4 block">
          <span className={ui.label}>{label}</span>
          <textarea
            ref={field}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            rows={3}
            maxLength={300}
            placeholder={placeholder}
            className={`${ui.field} !h-auto resize-none py-3`}
          />
        </label>
        {fail && (
          <p role="alert" className="mt-2 text-[13.5px] font-semibold text-(--nv-danger)">
            {fail}
          </p>
        )}
        <div className="mt-5 flex justify-end gap-2">
          <button type="button" onClick={onClose} disabled={busy} className={ui.secondaryBtn}>
            Cancelar
          </button>
          <button
            type="submit"
            disabled={!ready || busy}
            className={`sq inline-flex h-11 cursor-pointer items-center rounded-full px-5 text-[14.5px] font-semibold text-white disabled:cursor-not-allowed disabled:opacity-50 ${danger ? "bg-[#D70015]" : "nuvi-btn"}`}
          >
            {busy ? "A guardar…" : confirm}
          </button>
        </div>
      </form>
    </div>
  );
}

const videoHref = (versionId: string) => `/api/videos/${versionId}`;

/* ---------------- Disputas ---------------- */

function Disputes({ onChanged }: { onChanged: () => void }) {
  const list = useCreatorApi<{ items: AdminDispute[] }>("/api/admin/disputes", 60_000);
  const [deciding, setDeciding] = useState<{ d: AdminDispute; favor: "criador" | "marca" } | null>(null);
  const items = list.data?.items ?? [];
  const open = items.filter((d) => d.status === "disputa");
  const done = items.filter((d) => d.status !== "disputa");

  return (
    <>
      <PageTitle text="Pagamentos que as marcas contestaram. Vê o vídeo, decide e os dois lados são avisados.">Disputas</PageTitle>
      <ListState
        loading={list.loading}
        error={list.error}
        retry={list.reload}
        count={items.length}
        empty="Nenhuma disputa. Quando uma marca contestar um pagamento, aparece aqui."
      />
      {open.length > 0 && <p className="text-[13.5px] font-bold text-(--nv-text-2)">Por decidir · {open.length}</p>}
      <ul className="flex flex-col gap-3">
        {open.map((d) => (
          <DisputeRow key={d.id} d={d} onDecide={(favor) => setDeciding({ d, favor })} />
        ))}
      </ul>
      {done.length > 0 && <p className="text-[13.5px] font-bold text-(--nv-text-2)">Decididas</p>}
      <ul className="flex flex-col gap-3">
        {done.map((d) => (
          <DisputeRow key={d.id} d={d} />
        ))}
      </ul>

      {deciding && (
        <ReasonDialog
          title={deciding.favor === "criador" ? "Decidir a favor do criador" : "Decidir a favor da marca"}
          body={
            deciding.favor === "criador"
              ? `O pagamento de ${kz(deciding.d.amountKz)} volta a estar por pagar e a ${deciding.d.brand.name} tem 3 dias para pagar.`
              : `O pagamento de ${kz(deciding.d.amountKz)} a ${deciding.d.creator.name} é cancelado.`
          }
          label="Explicação (vai para os dois)"
          placeholder="Ex.: o post continua publicado e cumpre o briefing."
          confirm="Decidir"
          onClose={() => setDeciding(null)}
          onSubmit={async (note) => {
            const r = await api("PATCH", `/api/admin/disputes/${deciding.d.id}`, { favor: deciding.favor, note });
            if (!r.ok) return r.error;
            setDeciding(null);
            toast("Disputa decidida. Avisámos a marca e o criador.");
            list.reload();
            onChanged();
            return null;
          }}
        />
      )}
    </>
  );
}

function DisputeRow({ d, onDecide }: { d: AdminDispute; onDecide?: (favor: "criador" | "marca") => void }) {
  const st =
    d.status === "disputa" ? (
      <Pill tone="orange">Em análise</Pill>
    ) : d.status === "cancelado" ? (
      <Pill tone="grey">A favor da marca</Pill>
    ) : (
      <Pill tone="green">A favor do criador</Pill>
    );
  return (
    <li className={`${ui.card} p-4 sm:p-5`}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[16px] font-bold">
            {d.brand.name} <span className="font-medium text-(--nv-text-2)">→</span> {d.creator.name}{" "}
            <span className="font-medium text-(--nv-text-2)">@{d.creator.handle}</span>
          </p>
          <p className="text-[12.5px] text-(--nv-text-2)">
            {d.video ? `${d.video.title} · ${d.video.campaign}` : "Bónus"} · contestado {day(d.disputedAt)}
          </p>
        </div>
        <div className="flex items-center gap-2">
          {st}
          <span className="text-[20px] font-bold tracking-[-0.02em] tabular-nums">{kz(d.amountKz)}</span>
        </div>
      </div>
      <div className={`${ui.tile} mt-4 p-3`}>
        <p className="text-[12.5px] font-bold text-(--nv-text-2)">Motivo da marca</p>
        <p className="mt-0.5 text-[14px]">{d.reason}</p>
        {d.resolution && (
          <>
            <p className="mt-3 text-[12.5px] font-bold text-(--nv-text-2)">Decisão {d.resolvedAt && `· ${day(d.resolvedAt)}`}</p>
            <p className="mt-0.5 text-[14px]">{d.resolution}</p>
          </>
        )}
      </div>
      <div className="mt-4 flex flex-wrap gap-2">
        {d.video?.versionId && (
          <a href={videoHref(d.video.versionId)} target="_blank" rel="noopener" className={ui.secondaryBtn}>
            <HugeiconsIcon icon={PlayCircleIcon} size={18} strokeWidth={2} /> Ver vídeo
          </a>
        )}
        {d.video?.postUrl && (
          <a href={d.video.postUrl} target="_blank" rel="noopener noreferrer" className={ui.secondaryBtn}>
            <HugeiconsIcon icon={LinkSquare02Icon} size={18} strokeWidth={2} /> Ver post
          </a>
        )}
        {onDecide && (
          <>
            <button type="button" onClick={() => onDecide("criador")} className="nuvi-btn h-11 rounded-full px-5 text-[14.5px] font-semibold">
              A favor do criador
            </button>
            <button type="button" onClick={() => onDecide("marca")} className={ui.secondaryBtn}>
              A favor da marca
            </button>
          </>
        )}
      </div>
      <p className="mt-3 text-[12px] text-(--nv-text-3)">
        {d.brand.email} · {d.creator.email}
      </p>
    </li>
  );
}

/* ---------------- Planos (Nuvi Pro por transferência) ---------------- */

function Plans({ onChanged }: { onChanged: () => void }) {
  const list = useCreatorApi<{ items: AdminPlanPayment[] }>("/api/admin/plans", 60_000);
  const [deciding, setDeciding] = useState<{ p: AdminPlanPayment; confirm: boolean } | null>(null);
  const items = list.data?.items ?? [];
  const open = items.filter((p) => p.status === "pendente");
  const done = items.filter((p) => p.status !== "pendente");

  return (
    <>
      <PageTitle text="Marcas que pediram o Nuvi Pro. Confere a transferência no extrato (com a referência) e o comprovativo no WhatsApp antes de confirmar.">
        Planos
      </PageTitle>
      <ListState loading={list.loading} error={list.error} retry={list.reload} count={items.length} empty="Nenhum pedido de plano por agora." />
      {open.length > 0 && <p className="text-[13.5px] font-bold text-(--nv-text-2)">Por confirmar · {open.length}</p>}
      <ul className="flex flex-col gap-3">
        {open.map((p) => (
          <PlanRow key={p.id} p={p} onDecide={(confirm) => setDeciding({ p, confirm })} />
        ))}
      </ul>
      {done.length > 0 && <p className="text-[13.5px] font-bold text-(--nv-text-2)">Decididos</p>}
      <ul className="flex flex-col gap-3">
        {done.map((p) => (
          <PlanRow key={p.id} p={p} />
        ))}
      </ul>
      {deciding && (
        <ReasonDialog
          title={deciding.confirm ? "Confirmar o pagamento" : "Recusar o pedido"}
          body={
            deciding.confirm
              ? `Só confirma se ${kz(deciding.p.amountKz)} com a referência ${deciding.p.reference} já entrou na conta. O plano fica ativo por ${deciding.p.months === 12 ? "12 meses" : "1 mês"} e a marca recebe um e-mail.`
              : "A marca recebe o motivo por e-mail e pode voltar a pedir."
          }
          label={deciding.confirm ? "Nota (opcional, fica registada)" : "Motivo (vai para a marca)"}
          placeholder={deciding.confirm ? "Ex.: transferência de 04/12 no BAI." : "Ex.: não encontrámos a transferência com esta referência."}
          confirm={deciding.confirm ? "Confirmar e ativar" : "Recusar"}
          danger={!deciding.confirm}
          optional={deciding.confirm}
          onClose={() => setDeciding(null)}
          onSubmit={async (note) => {
            const r = await api("PATCH", `/api/admin/plans/${deciding.p.id}`, { decision: deciding.confirm ? "confirmar" : "recusar", note });
            if (!r.ok) return r.error;
            setDeciding(null);
            toast(deciding.confirm ? "Plano ativo. Avisámos a marca." : "Pedido recusado. Avisámos a marca.");
            list.reload();
            onChanged();
            return null;
          }}
        />
      )}
    </>
  );
}

function PlanRow({ p, onDecide }: { p: AdminPlanPayment; onDecide?: (confirm: boolean) => void }) {
  const st =
    p.status === "pendente" ? <Pill tone="orange">Por confirmar</Pill> : p.status === "confirmado" ? <Pill tone="green">Confirmado</Pill> : <Pill tone="grey">Recusado</Pill>;
  return (
    <li className={`${ui.card} p-4 sm:p-5`}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[16px] font-bold">{p.company}</p>
          <p className="text-[12.5px] text-(--nv-text-2)">
            {p.email} · pedido {day(p.createdAt)}
            {p.planUntil && ` · plano até ${day(p.planUntil)}`}
          </p>
        </div>
        <div className="flex items-center gap-2">
          {st}
          <span className="text-[20px] font-bold tracking-[-0.02em] tabular-nums">{kz(p.amountKz)}</span>
        </div>
      </div>
      <div className={`${ui.tile} mt-4 grid grid-cols-2 gap-3 p-3 sm:grid-cols-3`}>
        <p>
          <span className="block text-[12px] font-bold text-(--nv-text-2)">Referência</span>
          <span className="font-mono text-[15px] font-bold tracking-wider">{p.reference}</span>
        </p>
        <p>
          <span className="block text-[12px] font-bold text-(--nv-text-2)">Duração</span>
          <span className="text-[14px]">{p.months === 12 ? "12 meses" : "1 mês"}</span>
        </p>
        {p.decidedAt && (
          <p className="col-span-2 sm:col-span-1">
            <span className="block text-[12px] font-bold text-(--nv-text-2)">Decidido</span>
            <span className="text-[14px]">
              {day(p.decidedAt)}
              {p.note && ` · ${p.note}`}
            </span>
          </p>
        )}
      </div>
      {onDecide && (
        <div className="mt-4 flex flex-wrap gap-2">
          <button type="button" onClick={() => onDecide(true)} className="nuvi-btn h-11 rounded-full px-5 text-[14.5px] font-semibold">
            Confirmar pagamento
          </button>
          <button type="button" onClick={() => onDecide(false)} className={ui.secondaryBtn}>
            Recusar
          </button>
        </div>
      )}
    </li>
  );
}

/* ---------------- NIF (verificado no portal da AGT) ---------------- */

function Nifs({ onChanged }: { onChanged: () => void }) {
  const list = useCreatorApi<{ items: AdminNif[] }>("/api/admin/nifs", 60_000);
  const [deciding, setDeciding] = useState<{ n: AdminNif; ok: boolean } | null>(null);
  const items = list.data?.items ?? [];

  return (
    <>
      <PageTitle text="Abre o NIF no portal da AGT, confirma que existe e que o nome bate com a marca, e regista o resultado.">NIF</PageTitle>
      <ListState loading={list.loading} error={list.error} retry={list.reload} count={items.length} empty="Nenhum NIF enviado por agora." />
      <ul className="flex flex-col gap-3">
        {items.map((n) => (
          <li key={n.id} className={`${ui.card} p-4 sm:p-5`}>
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="text-[16px] font-bold">{n.company}</p>
                <p className="text-[12.5px] text-(--nv-text-2)">
                  {n.email} · enviado {day(n.sentAt)}
                </p>
              </div>
              {n.status === "pendente" ? (
                <Pill tone="orange">Por verificar</Pill>
              ) : n.status === "verificado" ? (
                <Pill tone="green">Verificado</Pill>
              ) : (
                <Pill tone="red">Recusado</Pill>
              )}
            </div>
            <div className={`${ui.tile} mt-4 p-3`}>
              <p className="text-[12px] font-bold text-(--nv-text-2)">NIF</p>
              <p className="font-mono text-[16px] font-bold tracking-wider">{n.nif}</p>
              {(n.name || n.note) && <p className="mt-2 text-[14px]">{n.name ?? n.note}</p>}
            </div>
            <div className="mt-4 flex flex-wrap gap-2">
              <a href={n.agt} target="_blank" rel="noopener noreferrer" className={ui.secondaryBtn}>
                <HugeiconsIcon icon={LinkSquare02Icon} size={18} strokeWidth={2} /> Abrir na AGT
              </a>
              {n.status === "pendente" && (
                <>
                  <button type="button" onClick={() => setDeciding({ n, ok: true })} className="nuvi-btn h-11 rounded-full px-5 text-[14.5px] font-semibold">
                    Verificado
                  </button>
                  <button type="button" onClick={() => setDeciding({ n, ok: false })} className={ui.secondaryBtn}>
                    Recusar
                  </button>
                </>
              )}
            </div>
          </li>
        ))}
      </ul>
      {deciding && (
        <ReasonDialog
          title={deciding.ok ? `Verificar o NIF ${deciding.n.nif}` : "Recusar o NIF"}
          body={deciding.ok ? "Escreve o nome do contribuinte como aparece no portal da AGT. A marca vê-o em Definições." : "A marca recebe o motivo e pode corrigir o NIF."}
          label={deciding.ok ? "Nome na AGT" : "Motivo (vai para a marca)"}
          placeholder={deciding.ok ? "Ex.: MOCO, LDA" : "Ex.: este NIF não existe na AGT."}
          confirm={deciding.ok ? "Marcar como verificado" : "Recusar"}
          danger={!deciding.ok}
          min={deciding.ok ? 2 : 5}
          onClose={() => setDeciding(null)}
          onSubmit={async (text) => {
            const r = await api("PATCH", `/api/admin/nifs/${deciding.n.id}`, deciding.ok ? { decision: "verificar", name: text } : { decision: "recusar", note: text });
            if (!r.ok) return r.error;
            setDeciding(null);
            toast(deciding.ok ? "NIF verificado. Avisámos a marca." : "NIF recusado. Avisámos a marca.");
            list.reload();
            onChanged();
            return null;
          }}
        />
      )}
    </>
  );
}

/* ---------------- Contas ---------------- */

type AccountFilter = "todas" | "marca" | "criador" | "bloqueadas";

function Accounts() {
  const search = useSearch();
  const [filter, setFilter] = useState<AccountFilter>("todas");
  const list = useCreatorApi<{ items: AdminAccount[] }>(`/api/admin/accounts?q=${encodeURIComponent(search.q)}&filtro=${filter}`);
  const [acting, setActing] = useState<AdminAccount | null>(null);
  const items = list.data?.items ?? [];

  return (
    <>
      <PageTitle text="Procura marcas e criadores. Suspender fecha as sessões e esconde a conta de todos.">Contas</PageTitle>
      <Toolbar
        search={search}
        placeholder="E-mail, nome ou @"
        filters={[
          ["todas", "Todas"],
          ["marca", "Marcas"],
          ["criador", "Criadores"],
          ["bloqueadas", "Suspensas"],
        ]}
        filter={filter}
        onFilter={setFilter}
      />
      <ListState loading={list.loading} error={list.error} retry={list.reload} count={items.length} empty="Nenhuma conta encontrada." />
      <ul className="flex flex-col gap-3">
        {items.map((a) => (
          <li key={a.id} className={`${ui.card} flex flex-wrap items-center gap-3 p-4`}>
            <div className="min-w-0 flex-1">
              <p className="flex flex-wrap items-center gap-2 text-[15px] font-bold">
                <span className="truncate">{a.name || "Sem nome"}</span>
                {a.handle && !a.deleted && <span className="font-medium text-(--nv-text-2)">@{a.handle}</span>}
                <Pill tone="blue">{a.role === "marca" ? "Marca" : "Criador"}</Pill>
                {a.blockedAt && <Pill tone="red">Suspensa</Pill>}
                {a.deleted && <Pill tone="grey">Apagada</Pill>}
              </p>
              <p className="truncate text-[12.5px] text-(--nv-text-2)">
                {a.email} · desde {day(a.createdAt)} · última entrada {day(a.lastLoginAt)}
              </p>
              <p className="text-[12.5px] text-(--nv-text-2)">
                {a.role === "marca" ? `${a.activity} campanhas publicadas` : `${a.activity} candidaturas`} · {a.approved} vídeos aprovados
              </p>
              {a.blockedReason && <p className="mt-1 text-[12.5px] font-medium text-(--nv-danger)">Motivo: {a.blockedReason}</p>}
            </div>
            {!a.deleted && (
              <button
                type="button"
                onClick={() => setActing(a)}
                className={a.blockedAt ? ui.secondaryBtn : `${ui.secondaryBtn} text-(--nv-danger)`}
              >
                <HugeiconsIcon icon={a.blockedAt ? ViewIcon : UserBlock01Icon} size={17} strokeWidth={2} />
                {a.blockedAt ? "Reabrir" : "Suspender"}
              </button>
            )}
          </li>
        ))}
      </ul>

      {acting && (
        <ReasonDialog
          title={acting.blockedAt ? `Reabrir a conta de ${acting.name || acting.email}?` : `Suspender ${acting.name || acting.email}?`}
          body={
            acting.blockedAt
              ? "Volta a poder entrar e a aparecer às outras contas. Recebe um e-mail."
              : "As sessões fecham já, não volta a entrar e deixa de aparecer em Explorar e Descobrir. Recebe um e-mail com o motivo."
          }
          label={acting.blockedAt ? "Nota (opcional)" : "Motivo (vai no e-mail)"}
          placeholder={acting.blockedAt ? "" : "Ex.: perfil falso, spam a marcas."}
          confirm={acting.blockedAt ? "Reabrir" : "Suspender"}
          danger={!acting.blockedAt}
          optional={!!acting.blockedAt}
          onClose={() => setActing(null)}
          onSubmit={async (reason) => {
            const blocked = !acting.blockedAt;
            const r = await api("PATCH", `/api/admin/accounts/${acting.id}`, { blocked, reason });
            if (!r.ok) return r.error;
            setActing(null);
            toast(blocked ? "Conta suspensa" : "Conta reaberta");
            list.reload();
            return null;
          }}
        />
      )}
    </>
  );
}

/* ---------------- Campanhas ---------------- */

type CampaignFilter = "todas" | "publicadas" | "escondidas";

function Campaigns() {
  const search = useSearch();
  const [filter, setFilter] = useState<CampaignFilter>("todas");
  const list = useCreatorApi<{ items: AdminCampaign[] }>(`/api/admin/campaigns?q=${encodeURIComponent(search.q)}&filtro=${filter}`);
  const [acting, setActing] = useState<AdminCampaign | null>(null);
  const items = list.data?.items ?? [];

  return (
    <>
      <PageTitle text="Campanhas publicadas pelas marcas. Esconder tira-a de Explorar e avisa a marca.">Campanhas</PageTitle>
      <Toolbar
        search={search}
        placeholder="Campanha, marca ou e-mail"
        filters={[
          ["todas", "Todas"],
          ["publicadas", "Em Explorar"],
          ["escondidas", "Escondidas"],
        ]}
        filter={filter}
        onFilter={setFilter}
      />
      <ListState loading={list.loading} error={list.error} retry={list.reload} count={items.length} empty="Nenhuma campanha encontrada." />
      <ul className="flex flex-col gap-3">
        {items.map((c) => (
          <li key={c.id} className={`${ui.card} flex flex-wrap items-center gap-3 p-4`}>
            <div className="min-w-0 flex-1">
              <p className="flex flex-wrap items-center gap-2 text-[15px] font-bold">
                <span className="truncate">{c.name}</span>
                {c.hiddenAt ? <Pill tone="red">Escondida</Pill> : c.archived ? <Pill tone="grey">Arquivada</Pill> : <Pill tone="green">Em Explorar</Pill>}
              </p>
              <p className="truncate text-[12.5px] text-(--nv-text-2)">
                {c.brand} · {c.brandEmail} · atualizada {day(c.updatedAt)}
              </p>
              <p className="text-[12.5px] text-(--nv-text-2)">
                {c.applicants} candidaturas · {c.videos} vídeos entregues
              </p>
              {c.hiddenReason && <p className="mt-1 text-[12.5px] font-medium text-(--nv-danger)">Motivo: {c.hiddenReason}</p>}
            </div>
            <button
              type="button"
              onClick={() => setActing(c)}
              className={c.hiddenAt ? ui.secondaryBtn : `${ui.secondaryBtn} text-(--nv-danger)`}
            >
              <HugeiconsIcon icon={c.hiddenAt ? ViewIcon : ViewOffSlashIcon} size={17} strokeWidth={2} />
              {c.hiddenAt ? "Mostrar" : "Esconder"}
            </button>
          </li>
        ))}
      </ul>

      {acting && (
        <ReasonDialog
          title={acting.hiddenAt ? `Voltar a mostrar “${acting.name}”?` : `Esconder “${acting.name}”?`}
          body={
            acting.hiddenAt
              ? "Volta a aparecer em Explorar. A marca é avisada."
              : "Sai de Explorar e ninguém se pode candidatar. Quem já foi aceite continua a entregar. A marca recebe o motivo."
          }
          label={acting.hiddenAt ? "Nota (opcional)" : "Motivo (vai para a marca)"}
          placeholder={acting.hiddenAt ? "" : "Ex.: pede conteúdo proibido pelos Termos."}
          confirm={acting.hiddenAt ? "Mostrar" : "Esconder"}
          danger={!acting.hiddenAt}
          optional={!!acting.hiddenAt}
          onClose={() => setActing(null)}
          onSubmit={async (reason) => {
            const hidden = !acting.hiddenAt;
            const r = await api("PATCH", `/api/admin/campaigns/${acting.id}`, { hidden, reason });
            if (!r.ok) return r.error;
            setActing(null);
            toast(hidden ? "Campanha escondida" : "Campanha de volta a Explorar");
            list.reload();
            return null;
          }}
        />
      )}
    </>
  );
}

/* ---------------- Entregas ---------------- */

type DeliveryFilter = "todas" | AdminDelivery["status"];
const DELIVERY: Record<AdminDelivery["status"], { label: string; tone: "blue" | "orange" | "green" | "grey" }> = {
  rever: { label: "Por rever", tone: "blue" },
  criador: { label: "Alterações pedidas", tone: "orange" },
  aprovada: { label: "Aprovada", tone: "green" },
  recusada: { label: "Recusada", tone: "grey" },
};

function Deliveries() {
  const search = useSearch();
  const [filter, setFilter] = useState<DeliveryFilter>("todas");
  const list = useCreatorApi<{ items: AdminDelivery[] }>(`/api/admin/deliveries?q=${encodeURIComponent(search.q)}&filtro=${filter}`);
  const items = list.data?.items ?? [];

  return (
    <>
      <PageTitle text="Os vídeos que os criadores entregaram, do mais recente para o mais antigo.">Entregas</PageTitle>
      <Toolbar
        search={search}
        placeholder="Vídeo, campanha, marca ou criador"
        filters={[
          ["todas", "Todas"],
          ["rever", "Por rever"],
          ["criador", "Alterações"],
          ["aprovada", "Aprovadas"],
          ["recusada", "Recusadas"],
        ]}
        filter={filter}
        onFilter={setFilter}
      />
      <ListState loading={list.loading} error={list.error} retry={list.reload} count={items.length} empty="Nenhuma entrega encontrada." />
      <ul className="flex flex-col gap-3">
        {items.map((d) => (
          <li key={d.id} className={`${ui.card} flex flex-wrap items-center gap-3 p-4`}>
            <div className="min-w-0 flex-1">
              <p className="flex flex-wrap items-center gap-2 text-[15px] font-bold">
                <span className="truncate">{d.title}</span>
                <Pill tone={DELIVERY[d.status].tone}>{DELIVERY[d.status].label}</Pill>
              </p>
              <p className="truncate text-[12.5px] text-(--nv-text-2)">
                {d.creator.name} @{d.creator.handle} → {d.brand} · {d.campaign}
              </p>
              <p className="text-[12.5px] text-(--nv-text-2)">
                {d.versions} {d.versions === 1 ? "versão" : "versões"} · {day(d.createdAt)}
              </p>
            </div>
            <div className="flex gap-2">
              {d.versionId && (
                <a href={videoHref(d.versionId)} target="_blank" rel="noopener" className={ui.secondaryBtn}>
                  <HugeiconsIcon icon={PlayCircleIcon} size={18} strokeWidth={2} /> Vídeo
                </a>
              )}
              {d.postUrl && (
                <a href={d.postUrl} target="_blank" rel="noopener noreferrer" className={ui.secondaryBtn}>
                  <HugeiconsIcon icon={LinkSquare02Icon} size={18} strokeWidth={2} /> Post
                </a>
              )}
            </div>
          </li>
        ))}
      </ul>
    </>
  );
}
