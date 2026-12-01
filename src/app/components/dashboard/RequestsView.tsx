"use client";

import { useState } from "react";
import { HugeiconsIcon } from "@hugeicons/react";
import {
  ArrowDown01Icon,
  ArrowUp01Icon,
  ArrowUpDownIcon,
  FilterHorizontalIcon,
  PackageIcon,
  UserRemove01Icon,
} from "@hugeicons/core-free-icons";
import AppIcon from "@/app/components/AppIcon";
import { fmtDay, fmtHour, requests, useList, type CreatorRequest, type RequestStatus } from "./inbox";
import { decideRequests } from "@/app/components/sync/live";
import { requirePlan } from "./plan-gate";
import { InboxEmpty, Page, PersonAvatar, Toolbar, platformName, searchText } from "./inbox-ui";
import {
  FilterGroup,
  Popover,
  SearchBox,
  SelectionBar,
  Tabs,
  decisionBase,
  decisionBtn,
  norm,
  toolBtn,
  useSelection,
} from "./toolbar";

type Kind = CreatorRequest["item"]["kind"];
type SortKey = "criador" | "data" | "campanha" | "pedido";

const PAGE_SIZE = 20;

const STATUSES: { id: RequestStatus; label: string; one: string }[] = [
  { id: "pendente", label: "Pendentes", one: "Pendente" },
  { id: "criador", label: "À espera do criador", one: "À espera do criador" },
  { id: "aprovado", label: "Aprovados", one: "Aprovado" },
  { id: "recusado", label: "Recusados", one: "Recusado" },
];

const KINDS: { id: Kind; label: string }[] = [
  { id: "conta", label: "Contas" },
  { id: "amostra", label: "Amostras" },
];

const itemText = ({ item }: CreatorRequest) =>
  item.kind === "conta" ? `${platformName(item.platform)} @${item.handle}` : `${item.product} ${item.place}`;

const COLUMNS: { key: SortKey; label: string; value: (r: CreatorRequest) => string }[] = [
  { key: "criador", label: "Criador", value: (r) => r.creator.name },
  { key: "data", label: "Data", value: (r) => new Date(r.requestedAt).toISOString() },
  { key: "campanha", label: "Campanha", value: (r) => r.campaign.name },
  { key: "pedido", label: "Pedido", value: itemText },
];

/** Voltar atrás nunca pede plano. */
const decide = (ids: string[], status: RequestStatus) =>
  status === "pendente" ? decideRequests(ids, status) : requirePlan(() => decideRequests(ids, status));

/** Página /painel/pedidos. */
export default function RequestsView() {
  const all = useList(requests);
  const [status, setStatus] = useState<RequestStatus>("pendente");
  const [query, setQuery] = useState("");
  const [kind, setKind] = useState<Kind | null>(null);
  const [sort, setSort] = useState<{ key: SortKey; desc: boolean }>({ key: "data", desc: true });
  const [page, setPage] = useState(0);

  const q = norm(query.trim());
  const matching = all.filter(
    (r) =>
      (!kind || r.item.kind === kind) && (!q || norm(searchText(r.creator, r.campaign.name, r.brand, itemText(r))).includes(q))
  );
  const { value } = COLUMNS.find((c) => c.key === sort.key)!;
  const list = matching
    .filter((r) => r.status === status)
    .sort((a, b) => value(a).localeCompare(value(b), "pt") * (sort.desc ? -1 : 1));

  // Se a lista encolher (filtros ou decisões), fica na última página que existe.
  const pages = Math.max(1, Math.ceil(list.length / PAGE_SIZE));
  const current = Math.min(page, pages - 1);
  const shown = list.slice(current * PAGE_SIZE, (current + 1) * PAGE_SIZE);
  const selection = useSelection(shown.map((r) => r.id));
  const { picked } = selection;

  /** Muda a lista e volta à primeira página. */
  const reset = <T,>(set: (v: T) => void) => (v: T) => {
    set(v);
    setPage(0);
  };
  const decidePicked = (s: RequestStatus) => {
    requirePlan(() => {
      decideRequests(picked, s);
      selection.clear();
    });
  };

  return (
    <Page>
      <Toolbar>
        <Tabs
          label="Estado dos pedidos"
          value={status}
          onChange={reset(setStatus)}
          options={STATUSES.map(({ id, label }) => ({ id, label, count: matching.filter((r) => r.status === id).length }))}
        />
        <div className="relative flex w-full flex-wrap items-center gap-2 sm:static sm:w-auto">
          <SearchBox label="Pesquisar pedidos" value={query} onChange={reset(setQuery)} />
          <Popover label="Filtros" icon={FilterHorizontalIcon} count={Number(!!kind)}>
            <FilterGroup label="Tipo de pedido" options={KINDS} value={kind} onChange={reset(setKind)} />
          </Popover>
        </div>
      </Toolbar>

      {status === "pendente" && (
        <SelectionBar count={picked.length} onClear={selection.clear}>
          <button type="button" onClick={() => decidePicked("recusado")} className={`${decisionBase} ${decisionBtn.reject}`}>
            Recusar
          </button>
          <button type="button" onClick={() => decidePicked("aprovado")} className={`${decisionBase} ${decisionBtn.approve}`}>
            Aprovar
          </button>
        </SelectionBar>
      )}

      <section aria-label="Pedidos" className="lg-surface sq overflow-hidden rounded-[24px]">
        {/* No telemóvel cada pedido é um cartão, para os botões estarem sempre à vista. */}
        <table className="w-full text-left text-[13px] max-md:block">
          <thead className="max-md:hidden">
            <tr className="border-b border-(--nv-line) text-(--nv-text-2)">
              <th scope="col" className="w-12 py-3 pl-5">
                {status === "pendente" && (
                  <input
                    type="checkbox"
                    aria-label="Selecionar todos os pedidos desta página"
                    disabled={shown.length === 0}
                    checked={selection.all}
                    onChange={selection.toggleAll}
                    className="nuvi-check"
                  />
                )}
              </th>
              {COLUMNS.map((c) => {
                const dir = sort.key === c.key ? (sort.desc ? "descending" : "ascending") : undefined;
                return (
                  <th key={c.key} scope="col" aria-sort={dir} className="px-3 py-3 font-medium whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() => setSort({ key: c.key, desc: sort.key === c.key ? !sort.desc : c.key === "data" })}
                      className="inline-flex cursor-pointer items-center gap-1 hover:text-(--nv-text)"
                    >
                      {c.label}
                      <HugeiconsIcon
                        icon={dir === "descending" ? ArrowDown01Icon : dir ? ArrowUp01Icon : ArrowUpDownIcon}
                        size={13}
                        strokeWidth={2}
                        className={dir ? "text-[#4EA7EB]" : "text-(--nv-text-3)"}
                      />
                    </button>
                  </th>
                );
              })}
              <th scope="col" className="px-3 py-3 pr-5 font-medium">
                Estado
              </th>
            </tr>
          </thead>
          <tbody className="max-md:block">
            {shown.map((r) => (
              <tr
                key={r.id}
                className="border-b border-(--nv-line) last:border-0 hover:bg-(--nv-fill-2) max-md:flex max-md:flex-wrap max-md:items-center max-md:gap-x-3 max-md:gap-y-2.5 max-md:p-4"
              >
                <td className={`md:py-3 md:pl-5 ${status === "pendente" ? "" : "max-md:hidden"}`}>
                  {status === "pendente" && (
                    <input
                      type="checkbox"
                      aria-label={`Selecionar o pedido de ${r.creator.name}`}
                      checked={picked.includes(r.id)}
                      onChange={() => selection.toggle(r.id)}
                      className="nuvi-check"
                    />
                  )}
                </td>
                <th scope="row" className="min-w-0 font-normal max-md:flex-1 md:px-3 md:py-3">
                  <span className="flex items-center gap-2.5">
                    <PersonAvatar person={r.creator} />
                    <span className="min-w-0">
                      <span className="block truncate text-[13.5px] font-semibold">{r.creator.name}</span>
                      <span className="block truncate text-[12px] text-(--nv-text-3)">@{r.creator.handle}</span>
                    </span>
                  </span>
                </th>
                <td className="whitespace-nowrap max-md:text-right md:px-3 md:py-3">
                  <span className="block font-semibold">{fmtDay(r.requestedAt)}</span>
                  <span className="block text-[12px] text-(--nv-text-3)">{fmtHour(r.requestedAt)}</span>
                </td>
                <td className="max-md:w-full md:px-3 md:py-3">
                  <span className="block font-semibold">{r.campaign.name}</span>
                  <span className="block text-[12px] text-(--nv-text-3)">{r.brand}</span>
                </td>
                <td className="max-md:w-full md:px-3 md:py-3">
                  <RequestItem item={r.item} />
                </td>
                <td className="max-md:w-full md:px-3 md:py-3 md:pr-5">
                  {r.status === "pendente" ? (
                    <span className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => decide([r.id], "aprovado")}
                        aria-label={`Aprovar o pedido de ${r.creator.name}`}
                        className={`${decisionBase} ${decisionBtn.approve} max-md:flex-1`}
                      >
                        Aprovar
                      </button>
                      <button
                        type="button"
                        onClick={() => decide([r.id], "recusado")}
                        aria-label={`Recusar o pedido de ${r.creator.name}`}
                        className={`${decisionBase} ${decisionBtn.reject} max-md:flex-1`}
                      >
                        Recusar
                      </button>
                    </span>
                  ) : (
                    <span className="flex flex-wrap items-center gap-x-3 gap-y-1">
                      <span className="font-semibold text-(--nv-text-2)">{STATUSES.find((s) => s.id === r.status)!.one}</span>
                      {r.status !== "criador" && (
                        <button
                          type="button"
                          onClick={() => decide([r.id], "pendente")}
                          aria-label={`Voltar a decidir o pedido de ${r.creator.name}`}
                          className="cursor-pointer font-semibold text-[#0062C4] hover:underline dark:text-[#60B5FF]"
                        >
                          Voltar a decidir
                        </button>
                      )}
                    </span>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>

        {shown.length === 0 && (
          <InboxEmpty
            icon="tick"
            title="Sem pedidos ainda"
            body="Aqui aprovas as contas onde os criadores vão publicar e as amostras que te pedirem."
            filtered={all.length > 0}
          />
        )}
      </section>

      {list.length > 0 && (
        <nav aria-label="Páginas de pedidos" className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-[13.5px] text-(--nv-text-2) tabular-nums">
            {current * PAGE_SIZE + 1} a {current * PAGE_SIZE + shown.length} de {list.length}
          </p>
          <div className="flex items-center gap-2">
            <button type="button" disabled={current === 0} onClick={() => setPage(current - 1)} className={toolBtn}>
              Anterior
            </button>
            <span className="px-1 text-[13.5px] font-semibold tabular-nums">
              {current + 1}/{pages}
            </span>
            <button type="button" disabled={current === pages - 1} onClick={() => setPage(current + 1)} className={toolBtn}>
              Seguinte
            </button>
          </div>
        </nav>
      )}
    </Page>
  );
}

function RequestItem({ item }: { item: CreatorRequest["item"] }) {
  if (item.kind === "amostra") {
    return (
      <span className="flex items-center gap-2">
        <HugeiconsIcon icon={PackageIcon} size={18} strokeWidth={1.8} className="shrink-0 text-(--nv-text-2)" />
        <span className="min-w-0">
          <span className="block font-semibold">{item.product}</span>
          <span className="block text-[12px] text-(--nv-text-3)">{item.place}</span>
        </span>
      </span>
    );
  }
  return (
    <span className="flex flex-col items-start gap-1">
      <span className="flex items-center gap-2 font-semibold">
        <AppIcon id={item.platform} size={18} />
        <span className="sr-only">{platformName(item.platform)}</span>@{item.handle}
      </span>
      {item.notFound && (
        <span className="inline-flex items-center gap-1 rounded-full bg-[#FFE5E7] px-2 py-0.5 text-[12px] font-semibold text-[#B90012] dark:bg-[#FF3B30]/20 dark:text-[#FF8A80]">
          <HugeiconsIcon icon={UserRemove01Icon} size={13} strokeWidth={2} />
          Conta não encontrada
        </span>
      )}
    </span>
  );
}
