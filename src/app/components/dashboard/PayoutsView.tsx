"use client";

import { useState } from "react";
import Link from "next/link";
import { HugeiconsIcon } from "@hugeicons/react";
import {
  Add01Icon,
  Calculator01Icon,
  Cancel01Icon,
  CheckmarkBadge01Icon,
  Search01Icon,
  SmartPhone01Icon,
  Tick02Icon,
  Wallet02Icon,
} from "@hugeicons/core-free-icons";
import SquircleTile from "@/app/components/squircle/SquircleTile";
import GlassIcon from "./GlassIcon";
import { useDashboard } from "./dashboard-context";
import { requirePlan } from "./plan-gate";
import { useCompany } from "./companies";
import { payouts, useWallet, type Payout } from "./home-data";
import { fmtShortDay, useList } from "./inbox";
import { PersonAvatar, searchText } from "./inbox-ui";
import { norm } from "./toolbar";
import { Card, SectionHeader } from "./ui";

type PayoutTab = "pendentes" | "historico" | "disputas";
type StatusFilter = "todos" | "vencer" | "atrasados" | "bonus";

const TABS: { id: PayoutTab; label: string }[] = [
  { id: "pendentes", label: "Pendentes" },
  { id: "historico", label: "Histórico" },
  { id: "disputas", label: "Disputas" },
];

const FILTERS: { id: StatusFilter; label: string }[] = [
  { id: "todos", label: "Todos" },
  { id: "vencer", label: "A vencer" },
  { id: "atrasados", label: "Atrasados" },
  { id: "bonus", label: "Bónus" },
];

const RULES = [
  { title: "Aprovas e depois pagas", body: "Só pagas os vídeos que aprovares.", icon: CheckmarkBadge01Icon },
  { title: "Métodos de Angola", body: "Multicaixa Express, referência e mais.", icon: SmartPhone01Icon },
  { title: "Contas automáticas", body: "Valores e bónus já somados.", icon: Calculator01Icon },
];

/** Em que separador aparece cada estado. */
const TAB_OF: Record<Payout["status"], PayoutTab> = {
  pendente: "pendentes",
  processamento: "pendentes",
  pago: "historico",
  disputa: "disputas",
};
const STATUS_LABEL: Record<Payout["status"], string> = {
  pendente: "Por pagar",
  processamento: "Em processamento",
  pago: "Pago",
  disputa: "Em disputa",
};

/** `now` = 0 enquanto a página não está no browser. */
function matchesFilter(p: Payout, filter: StatusFilter, now: number): boolean {
  const late = p.status === "pendente" && p.dueAt !== null && now > 0 && Date.parse(p.dueAt) < now;
  if (filter === "bonus") return p.bonus;
  if (filter === "atrasados") return late;
  if (filter === "vencer") return p.status === "pendente" && !late;
  return true;
}

const fmtKz = (n: number) => `${n.toLocaleString("pt-PT")} Kz`;

export default function PayoutsView() {
  const { balance, openWallet } = useDashboard();
  const company = useCompany();

  const [tab, setTab] = useState<PayoutTab>("pendentes");
  const [filter, setFilter] = useState<StatusFilter>("todos");
  const [query, setQuery] = useState("");
  const [notice, setNotice] = useState<string | null>(null);
  const money = useWallet();
  const all = useList(payouts);
  const [now] = useState(() => (typeof window === "undefined" ? 0 : Date.now()));

  const q = norm(query.trim());
  const inTab = all.filter((p) => TAB_OF[p.status] === tab && (!q || norm(searchText(p.creator, p.title)).includes(q)));
  const shown = tab === "pendentes" ? inTab.filter((p) => matchesFilter(p, filter, now)) : inTab;
  // Há pagamentos neste separador, mas a pesquisa ou o filtro não encontrou nenhum.
  const noMatch = shown.length === 0 && all.some((p) => TAB_OF[p.status] === tab);

  return (
    <div className="mx-auto grid w-full max-w-[1360px] grid-cols-1 gap-5 xl:grid-cols-[minmax(0,1fr)_340px]">
      {/* Coluna principal */}
      <div className="flex min-w-0 flex-col gap-5">
        {/* Resumo limpo de 2 cartões */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Card className="flex items-center justify-between gap-4 !py-5">
            <div>
              <p className="text-[12.5px] font-medium text-(--nv-text-3)">A pagar agora</p>
              <p className="font-title mt-1.5 text-[30px] leading-none font-bold tracking-[-0.035em] text-(--nv-text) tabular-nums">
                {fmtKz(money.owed)}
              </p>
              {money.owedCount > 0 ? (
                <p className="mt-2 text-[12px] font-medium text-(--nv-text-3)">
                  {money.owedCount === 1 ? "1 pagamento por fazer" : `${money.owedCount} pagamentos por fazer`}
                </p>
              ) : (
                <p className="mt-2 inline-flex items-center gap-1.5 text-[12px] font-semibold text-[#1E9E47] dark:text-[#34C759]">
                  <span className="h-1.5 w-1.5 rounded-full bg-[#34C759]" />
                  Tudo em dia
                </p>
              )}
            </div>
            <button
              type="button"
              onClick={() => requirePlan(() => 
                  setNotice(
                    money.owedCount > 0
                      ? "Os pagamentos pela Nuvi ainda não estão ativos."
                      : "Não tens pagamentos pendentes para aprovar neste momento."
                  )
                )}
              className="lg-control sq h-10 shrink-0 cursor-pointer rounded-full px-4 text-[13px] font-semibold text-(--nv-text)"
            >
              Rever e pagar
            </button>
          </Card>

          <Card className="flex items-center justify-between gap-4 !py-5">
            <div>
              <p className="text-[12.5px] font-medium text-(--nv-text-3)">Pago este mês</p>
              <p className="font-title mt-1.5 text-[30px] leading-none font-bold tracking-[-0.035em] text-(--nv-text) tabular-nums">
                {fmtKz(money.paidThisMonth)}
              </p>
              <p className="mt-2 text-[12px] font-medium text-(--nv-text-3)">
                {money.paidCount === 1 ? "1 transferência concluída" : `${money.paidCount} transferências concluídas`}
              </p>
            </div>
            <SquircleTile size={48} colors={["var(--nv-accent-soft)", "var(--nv-accent-soft)"]} glass={false}>
              <HugeiconsIcon icon={Wallet02Icon} size={22} strokeWidth={1.8} className="text-[#4EA7EB]" />
            </SquircleTile>
          </Card>
        </div>

        {/* Aviso subtil */}
        {notice && (
          <div
            role="status"
            className="nuvi-step lg-surface sq flex items-center justify-between gap-3 rounded-[20px] px-4 py-3 text-[13.5px] text-(--nv-text)"
          >
            <span className="flex items-center gap-2">
              <HugeiconsIcon icon={Tick02Icon} size={16} strokeWidth={2.4} className="text-[#34C759]" />
              {notice}
            </span>
            <button
              type="button"
              onClick={() => setNotice(null)}
              aria-label="Fechar"
              className="flex h-7 w-7 shrink-0 cursor-pointer items-center justify-center rounded-full text-(--nv-text-3) hover:bg-(--nv-fill)"
            >
              <HugeiconsIcon icon={Cancel01Icon} size={13} strokeWidth={2.2} />
            </button>
          </div>
        )}

        {/* Cartão principal de movimentos */}
        <Card className="flex min-h-[440px] flex-1 flex-col">
          {/* Topo: controlo segmentado + pesquisa */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div
              role="tablist"
              aria-label="Secções de pagamentos"
              className="sq inline-flex rounded-full bg-(--nv-fill) p-[3px]"
            >
              {TABS.map((t) => {
                const sel = tab === t.id;
                return (
                  <button
                    key={t.id}
                    type="button"
                    role="tab"
                    aria-selected={sel}
                    onClick={() => setTab(t.id)}
                    className={`h-8 cursor-pointer rounded-full px-3.5 text-[13px] font-semibold transition-all duration-200 ${
                      sel ? "lg-control text-(--nv-text)" : "text-(--nv-text-3) hover:text-(--nv-text)"
                    }`}
                  >
                    {t.label}
                  </button>
                );
              })}
            </div>

            <label className="lg-control sq flex h-9 w-full items-center gap-2 rounded-full px-3.5 sm:w-56">
              <HugeiconsIcon icon={Search01Icon} size={15} strokeWidth={2} className="shrink-0 text-(--nv-text-3)" />
              <span className="sr-only">Pesquisar pagamentos</span>
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Pesquisar"
                className="w-full min-w-0 bg-transparent text-[13.5px] text-(--nv-text) outline-none placeholder:text-(--nv-text-3) [&::-webkit-search-cancel-button]:hidden"
              />
            </label>
          </div>

          {/* Filtros rápidos em pílulas leves (só em Pendentes) */}
          {tab === "pendentes" && (
            <div className="mt-4 flex flex-wrap items-center gap-1.5" role="radiogroup" aria-label="Filtrar pendentes">
              {FILTERS.map((f) => {
                const active = filter === f.id;
                return (
                  <button
                    key={f.id}
                    type="button"
                    role="radio"
                    aria-checked={active}
                    onClick={() => setFilter(f.id)}
                    className={`sq inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-full px-3 text-[12.5px] font-semibold transition-all ${
                      active
                        ? "bg-(--nv-accent-soft) text-[#0076E8] dark:text-[#60B5FF]"
                        : "text-(--nv-text-3) hover:bg-(--nv-fill) hover:text-(--nv-text)"
                    }`}
                  >
                    {f.label}
                    <span className="text-[11px] opacity-70 tabular-nums">
                      {inTab.filter((p) => matchesFilter(p, f.id, now)).length}
                    </span>
                  </button>
                );
              })}
            </div>
          )}

          {shown.length > 0 ? (
            <ul className="mt-4 flex flex-col divide-y divide-(--nv-line)">
              {shown.map((p) => (
                <li key={p.id} className="flex items-center gap-3 py-3">
                  <PersonAvatar person={p.creator} />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[14px] font-semibold text-(--nv-text)">{p.creator.name}</span>
                    <span className="block truncate text-[12.5px] text-(--nv-text-2)">
                      {[p.title || (p.bonus ? "Bónus" : "Pagamento"), fmtShortDay(p.paidAt ?? p.createdAt)].join(" · ")}
                    </span>
                  </span>
                  <span className="shrink-0 text-right">
                    <span className="block text-[14px] font-bold text-(--nv-text) tabular-nums">{fmtKz(p.amount)}</span>
                    <span className="block text-[12px] text-(--nv-text-2)">{STATUS_LABEL[p.status]}</span>
                  </span>
                </li>
              ))}
            </ul>
          ) : (
          <div className="flex flex-1 flex-col items-center justify-center px-4 py-14 text-center">
            <GlassIcon name={tab === "pendentes" ? "wallet" : tab === "historico" ? "tick" : "info"} />
            <h2 className="mt-5 text-[20px] font-bold tracking-[-0.025em] text-(--nv-text)">
              {noMatch
                ? "Nada encontrado"
                : tab === "pendentes"
                ? "Sem pagamentos pendentes"
                : tab === "historico"
                  ? "Sem movimentos ainda"
                  : "Sem disputas abertas"}
            </h2>
            <p className="mt-1.5 max-w-[360px] text-[13.5px] leading-relaxed text-(--nv-text-3)">
              {noMatch
                ? "Experimenta outra pesquisa ou filtro."
                : tab === "pendentes"
                ? "Os pagamentos aparecem aqui assim que aprovares conteúdos de criadores nas tuas campanhas."
                : tab === "historico"
                  ? "Todos os comprovativos e transferências em Kwanzas ficam guardados aqui."
                  : "Qualquer revisão de pagamento com um criador é tratada de forma simples por aqui."}
            </p>

            {tab === "pendentes" && !noMatch && (
              <div className="mt-6 flex flex-wrap items-center justify-center gap-2.5">
                <Link href="/campanhas/nova" className="nuvi-btn-sm sq !h-11 !px-6">
                  <HugeiconsIcon icon={Add01Icon} size={16} strokeWidth={2.4} />
                  Criar campanha
                </Link>
              </div>
            )}
          </div>
          )}
        </Card>
      </div>

      {/* Coluna direita — Carteira Nuvi + Como funciona */}
      <div className="flex flex-col gap-5 md:grid md:grid-cols-2 xl:flex">
        {/* Carteira — cartão vidro azul assinatura da Nuvi */}
        <section
          aria-labelledby="payouts-wallet-title"
          className="sq relative overflow-hidden rounded-[28px] bg-gradient-to-b from-[#4EA7EB] to-[#0076E8] p-5 text-white shadow-[inset_0_0_0_0.5px_rgba(255,255,255,0.2)] sm:p-6"
        >
          <div className="relative flex items-start justify-between">
            <div>
              <h2 id="payouts-wallet-title" className="text-[17px] font-bold tracking-[-0.022em]">
                Carteira
              </h2>
              <p className="text-[12.5px] font-medium text-white/75">
                {company.name} · AOA
              </p>
            </div>
            <span className="lg-tint rounded-full px-2.5 py-1 text-[11px] font-semibold">
              Kwanzas
            </span>
          </div>

          <p className="font-title relative mt-6 text-[38px] leading-none font-bold tracking-[-0.04em] tabular-nums">
            {fmtKz(balance)}
          </p>
          <p className="relative mt-1.5 text-[12.5px] font-medium text-white/75">
            Saldo disponível
          </p>

          <dl className="relative mt-5 divide-y divide-white/15 border-t border-white/15 text-[13px]">
            <div className="flex justify-between py-2.5">
              <dt className="text-white/75">Reservado em campanhas</dt>
              <dd className="font-semibold tabular-nums">{fmtKz(money.reserved)}</dd>
            </div>
            <div className="flex justify-between py-2.5">
              <dt className="text-white/75">Em processamento</dt>
              <dd className="font-semibold tabular-nums">{fmtKz(money.processing)}</dd>
            </div>
          </dl>

          <button
            type="button"
            onClick={openWallet}
            className="sq relative mt-3 flex h-11 w-full cursor-pointer items-center justify-center gap-1.5 rounded-full bg-white text-[14px] font-semibold text-[#0A0A0A] shadow-[inset_0_-1px_0_rgba(15,23,42,0.06),0_6px_16px_-6px_rgba(0,40,100,0.4)] transition-transform duration-300 hover:scale-[1.01] active:scale-[0.98]"
          >
            <HugeiconsIcon icon={Add01Icon} size={16} strokeWidth={2.4} className="text-[#0076E8]" />
            Carregar carteira
          </button>
        </section>

        {/* Como funciona — cartão calmo estilo Apple */}
        <Card className="xl:flex-1">
          <SectionHeader
            title="Pagamentos simples"
            subtitle="Feitos para marcas em Angola"
            actions={
              <span className="rounded-full bg-(--nv-accent-soft) px-2.5 py-1 text-[11.5px] font-semibold text-[#0062C4] dark:text-[#60B5FF]">
                Em breve
              </span>
            }
          />
          <ul className="mt-5 flex flex-col gap-4">
            {RULES.map((rule) => (
              <li key={rule.title} className="flex items-center gap-3.5">
                <SquircleTile size={48} colors={["var(--nv-accent-soft)", "var(--nv-accent-soft)"]} glass={false}>
                  <HugeiconsIcon icon={rule.icon} size={22} strokeWidth={1.8} className="text-[#4EA7EB]" />
                </SquircleTile>
                <div className="min-w-0">
                  <p className="text-[14px] font-semibold text-(--nv-text)">{rule.title}</p>
                  <p className="mt-0.5 text-[12.5px] leading-snug text-(--nv-text-2)">{rule.body}</p>
                </div>
              </li>
            ))}
          </ul>
        </Card>
      </div>
    </div>
  );
}
