"use client";

import { toast } from "@/app/components/feedback";
import { useMemo, useState, type ReactNode } from "react";
import Link from "next/link";
import { HugeiconsIcon } from "@hugeicons/react";
import {
  Activity01Icon,
  ArrowDown01Icon,
  ArrowUp01Icon,
  ArrowUpDownIcon,
  Cancel01Icon,
  Delete02Icon,
  FilterHorizontalIcon,
  Globe02Icon,
  LayoutThreeColumnIcon,
  Link01Icon,
  Megaphone01Icon,
  Robot01Icon,
  Unlink01Icon,
  Upload01Icon,
  UserAdd01Icon,
  UserMultipleIcon,
  ViewOffSlashIcon,
} from "@hugeicons/core-free-icons";
import SquircleTile from "@/app/components/squircle/SquircleTile";
import { useCampaigns } from "@/app/components/campaigns/campaigns";
import { useCampaign } from "@/app/components/onboarding/campaign";
import { creators, type CreatorProfile } from "@/app/components/onboarding/creators";
import { useDashboard } from "./dashboard-context";
import { useList } from "./inbox";
import { requirePlan } from "./plan-gate";
import GlassIcon from "./GlassIcon";
import InfoTip from "./InfoTip";
import AddCreatorDialog from "./AddCreatorDialog";
import MentionSearch from "./MentionSearch";
import { initialOf } from "./prefs";
import { removeFromRoster, useRoster } from "./roster";
import { FilterGroup, Popover, downloadCsv, norm, toolBtn } from "./toolbar";
import { Card } from "./ui";

type Icon = typeof Globe02Icon;
type Status = "ativo" | "pendente" | "inativo";
type Platform = CreatorProfile["platforms"][number];
type ViewsMode = "total" | "media";
type ColumnId = "contas" | "etiquetas" | "atividade" | "campanhas" | "views" | "cpm" | "pagamento";
type SortKey = "campanhas" | "views" | "cpm" | "pagamento";

/** Uma linha da tabela. As métricas ficam a zero até existir API de publicações e pagamentos. */
interface Row {
  creator: Pick<
    CreatorProfile,
    "id" | "name" | "handle" | "initials" | "avatarBg" | "location" | "regionKey" | "platforms" | "niches" | "cpmNum"
  >;
  /** Juntado a partir das mensagens: ainda não tem perfil na Nuvi. */
  contact?: boolean;
  status: Status;
  campaigns: number;
  posts: number;
  views: number;
  payout: number;
}

const STATUSES: { id: Status; label: string; many: string }[] = [
  { id: "ativo", label: "Ativos", many: "criadores ativos" },
  { id: "pendente", label: "Pendentes", many: "criadores pendentes" },
  { id: "inativo", label: "Inativos", many: "criadores inativos" },
];

const PLATFORMS: { id: Platform; label: string }[] = [
  { id: "tiktok", label: "TikTok" },
  { id: "instagram", label: "Instagram" },
  { id: "youtube", label: "YouTube" },
];

const COLUMNS: { id: ColumnId; label: string; sort?: SortKey; info?: string }[] = [
  { id: "contas", label: "Contas" },
  { id: "etiquetas", label: "Etiquetas" },
  { id: "atividade", label: "Publicações", info: "Vídeos publicados pelo criador nas tuas campanhas." },
  { id: "campanhas", label: "Campanhas", sort: "campanhas" },
  { id: "views", label: "Visualizações", sort: "views" },
  { id: "cpm", label: "CPM estimado", sort: "cpm" },
  { id: "pagamento", label: "Por pagar", sort: "pagamento" },
];

const HEALTH: { label: string; note: string; icon: Icon; info: string }[] = [
  { label: "A publicar", note: "Criadores · últimos 7 dias", icon: Activity01Icon, info: "Criadores que publicaram pelo menos um vídeo nos últimos 7 dias." },
  { label: "Visualizações falsas", note: "Criadores · suspeitas", icon: Robot01Icon, info: "Criadores com um crescimento de visualizações fora do normal." },
  { label: "Alcance limitado", note: "Criadores · suspeitas", icon: ViewOffSlashIcon, info: "Criadores cujas contas podem estar com o alcance reduzido pela plataforma." },
  { label: "Alertas de conta", note: "Criadores", icon: Unlink01Icon, info: "Contas desligadas ou que precisam de nova autorização." },
];

const fmtKz = (n: number) => `${n.toLocaleString("pt-PT")} Kz`;
const platformLabel = (id: Platform) => PLATFORMS.find((p) => p.id === id)?.label ?? id;
const statusLabel = (s: Status) => (s === "ativo" ? "Ativo" : s === "pendente" ? "Pendente" : "Inativo");
const viewsOf = (r: Row, mode: ViewsMode) => (mode === "total" ? r.views : r.posts ? Math.round(r.views / r.posts) : 0);

/** Página /painel/criadores. */
export default function CreatorsView() {
  const allCreators = useList(creators);
  const campaign = useCampaign();
  const campaigns = useCampaigns();
  const { openCompose } = useDashboard();

  const [query, setQuery] = useState("");
  const [cardStatus, setCardStatus] = useState<Status>("ativo");
  const [statusFilter, setStatusFilter] = useState<Status | null>(null);
  const [platformFilter, setPlatformFilter] = useState<Platform | null>(null);
  const [hidden, setHidden] = useState<ColumnId[]>([]);
  const [viewsMode, setViewsMode] = useState<ViewsMode>("total");
  const [sort, setSort] = useState<{ key: SortKey; desc: boolean } | null>(null);
  const [selected, setSelected] = useState<string[]>([]);
  const [summaryOpen, setSummaryOpen] = useState(true);
  const [notice, setNotice] = useState(false);
  const [adding, setAdding] = useState(false);
  const roster = useRoster();

  // Convidado na campanha = pendente: ainda não há API que diga quem aceitou.
  const rows = useMemo<Row[]>(() => {
    const ids = campaign?.invitedCreators ?? [];
    const none = { status: "pendente" as const, posts: 0, views: 0, payout: 0 };
    return [
      ...allCreators.filter((c) => ids.includes(c.id)).map((creator) => ({ ...none, creator, campaigns: 1 })),
      ...roster.map((c) => ({
        ...none,
        contact: true,
        campaigns: 0,
        creator: {
          ...c,
          initials: initialOf(c.name),
          avatarBg: "linear-gradient(180deg, #5DB6F5, #0076E8)",
          location: "",
          regionKey: "",
          platforms: [],
          niches: [],
          cpmNum: 0,
        },
      })),
    ];
  }, [campaign?.invitedCreators, roster, allCreators]);

  const shown = useMemo(() => {
    const q = norm(query.trim());
    const list = rows.filter(
      ({ creator: c, status, contact }) =>
        (!statusFilter || (!contact && status === statusFilter)) &&
        (!platformFilter || c.platforms.includes(platformFilter)) &&
        (!q || norm(`${c.name} @${c.handle.replace(/^@+/, "")} ${c.location} ${c.niches.map((n) => n.label).join(" ")}`).includes(q))
    );
    if (!sort) return list;
    const value = (r: Row) =>
      ({ campanhas: r.campaigns, views: viewsOf(r, viewsMode), cpm: r.creator.cpmNum, pagamento: r.payout })[sort.key];
    return [...list].sort((a, b) => (value(a) - value(b)) * (sort.desc ? -1 : 1));
  }, [rows, query, statusFilter, platformFilter, sort, viewsMode]);

  const regions = useMemo(() => {
    const count = new Map<string, number>();
    for (const r of rows) {
      if (r.status === "ativo") count.set(r.creator.regionKey, (count.get(r.creator.regionKey) ?? 0) + 1);
    }
    return [...count].sort((a, b) => b[1] - a[1]).slice(0, 5);
  }, [rows]);

  const columns = COLUMNS.filter((c) => !hidden.includes(c.id));
  const filterCount = Number(!!statusFilter) + Number(!!platformFilter);
  const statusCount = rows.filter((r) => !r.contact && r.status === cardStatus).length;
  // Só conta o que está visível: a exportação nunca inclui linhas escondidas pelos filtros.
  const picked = shown.filter((r) => selected.includes(r.creator.id));
  const allPicked = shown.length > 0 && picked.length === shown.length;

  const requestConnections = () => (rows.length > 0 ? openCompose() : setNotice(true));

  const toggleSort = (key: SortKey) =>
    setSort((s) => (s?.key !== key ? { key, desc: true } : s.desc ? { key, desc: false } : null));

  const exportCsv = () => {
    const data = picked.length > 0 ? picked : shown;
    const lines = [
      ["Criador", "Utilizador", "Estado", "Contas", "Etiquetas", "Publicações", "Campanhas", "Visualizações", "CPM estimado (AOA)", "Por pagar (AOA)"],
      ...data.map((r) => [
        r.creator.name,
        r.creator.handle,
        r.contact ? "Contacto" : statusLabel(r.status),
        r.creator.platforms.map(platformLabel).join(" / "),
        r.creator.niches.map((n) => n.label).join(" / "),
        r.posts,
        r.campaigns,
        r.views,
        r.contact ? "" : r.creator.cpmNum,
        r.payout,
      ]),
    ];
    downloadCsv("nuvi-criadores.csv", lines);
  };

  const cell = (id: ColumnId, r: Row): ReactNode => {
    switch (id) {
      case "contas":
        return r.creator.platforms.map(platformLabel).join(", ") || "—";
      case "etiquetas":
        return r.creator.niches.map((n) => n.label).join(", ") || "—";
      case "atividade":
        return r.posts;
      case "campanhas":
        return r.campaigns;
      case "views":
        return viewsOf(r, viewsMode).toLocaleString("pt-PT");
      case "cpm":
        return r.contact ? "—" : fmtKz(r.creator.cpmNum);
      case "pagamento":
        return fmtKz(r.payout);
    }
  };

  return (
    <div className="mx-auto flex w-full max-w-[1360px] flex-col gap-5">
      {/* Barra de ações (por cima dos cartões, para os menus não ficarem tapados) */}
      <div className="relative z-20 flex flex-wrap items-center justify-between gap-3 border-b border-(--nv-line) pb-5">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => requirePlan(() => setAdding(true))}
            aria-haspopup="dialog"
            className="nuvi-btn-sm sq !h-10 !px-4 !text-[13.5px]"
          >
            <HugeiconsIcon icon={UserAdd01Icon} size={16} strokeWidth={2} />
            Adicionar criador
          </button>
          <button type="button" onClick={exportCsv} disabled={shown.length === 0} className={toolBtn}>
            <HugeiconsIcon icon={Upload01Icon} size={16} strokeWidth={2} />
            {picked.length > 0 ? `Exportar (${picked.length})` : "Exportar dados"}
          </button>
          <button type="button" onClick={requestConnections} disabled={rows.length === 0} className={toolBtn}>
            <HugeiconsIcon icon={Link01Icon} size={16} strokeWidth={2} />
            Pedir ligações
          </button>
        </div>

        {/* No telemóvel os menus alinham-se a este grupo (largura toda); no computador, ao botão */}
        <div className="relative flex w-full flex-wrap items-center gap-2 sm:static sm:w-auto">
          <MentionSearch
            label="Pesquisar criadores"
            placeholder="Pesquisar ou @nome"
            value={query}
            onChange={setQuery}
            people={rows.map((r) => r.creator)}
            className="h-10 w-full sm:w-60"
          />

          <Popover label="Colunas" icon={LayoutThreeColumnIcon} count={columns.length} chevron>
            <p className="px-2.5 pt-1.5 pb-1 text-[12px] font-medium text-(--nv-text-3)">Mostrar na tabela</p>
            {COLUMNS.map((c) => (
              <label
                key={c.id}
                className="flex cursor-pointer items-center gap-2.5 rounded-[12px] px-2.5 py-2 text-[13.5px] font-medium hover:bg-(--nv-fill)"
              >
                <input
                  type="checkbox"
                  checked={!hidden.includes(c.id)}
                  onChange={() => {
                    setHidden((h) => (h.includes(c.id) ? h.filter((x) => x !== c.id) : [...h, c.id]));
                    // Não deixa a tabela ordenada por uma coluna que deixou de se ver.
                    if (sort?.key === c.sort) setSort(null);
                  }}
                  className="nuvi-check"
                />
                {c.label}
              </label>
            ))}
          </Popover>

          <Popover label="Filtros" icon={FilterHorizontalIcon} count={filterCount}>
            <FilterGroup label="Estado" options={STATUSES} value={statusFilter} onChange={setStatusFilter} />
            <FilterGroup label="Plataforma" options={PLATFORMS} value={platformFilter} onChange={setPlatformFilter} />
            <button
              type="button"
              disabled={filterCount === 0}
              onClick={() => {
                setStatusFilter(null);
                setPlatformFilter(null);
              }}
              className="mt-1 w-full cursor-pointer rounded-[12px] px-2.5 py-2 text-left text-[13px] font-semibold text-[#0076E8] hover:bg-(--nv-fill) disabled:cursor-default disabled:opacity-40 dark:text-[#60B5FF]"
            >
              Limpar filtros
            </button>
          </Popover>
        </div>
      </div>

      {notice && (
        <div role="status" className="nuvi-step lg-surface sq flex items-center gap-3 rounded-[20px] px-4 py-3 text-[13.5px]">
          <p className="flex-1">
            Ainda não tens criadores a quem pedir.{" "}
            <Link href="/painel/descobrir" className="font-semibold text-[#0076E8] hover:underline dark:text-[#60B5FF]">
              Descobrir criadores
            </Link>
          </p>
          <button
            type="button"
            onClick={() => setNotice(false)}
            aria-label="Fechar aviso"
            className="flex h-7 w-7 shrink-0 cursor-pointer items-center justify-center rounded-full text-(--nv-text-3) hover:bg-(--nv-fill)"
          >
            <HugeiconsIcon icon={Cancel01Icon} size={13} strokeWidth={2.2} />
          </button>
        </div>
      )}

      {/* Resumo */}
      <section aria-labelledby="resumo-criadores" className="flex flex-col gap-4">
        <div className="flex items-center justify-between gap-3">
          <h2 id="resumo-criadores" className="text-[22px] leading-7 font-bold tracking-[-0.022em]">
            Análise de criadores
          </h2>
          <p className="text-right text-[12.5px] text-(--nv-text-3)">Só desta empresa</p>
        </div>

        {summaryOpen && (
          <div id="resumo-cartoes" className="flex flex-col gap-4">
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
              <SummaryCard
                title="Criadores por campanha"
                info="Quantos criadores tens em cada campanha, por estado."
                value={statusCount}
                note={STATUSES.find((s) => s.id === cardStatus)!.many}
                controls={
                  <div role="radiogroup" aria-label="Estado dos criadores" className="inline-flex rounded-full bg-(--nv-fill) p-[3px]">
                    {STATUSES.map((s) => (
                      <button
                        key={s.id}
                        type="button"
                        role="radio"
                        aria-checked={cardStatus === s.id}
                        onClick={() => setCardStatus(s.id)}
                        className={`h-7 cursor-pointer rounded-full px-2.5 text-[12px] font-semibold transition-all ${
                          cardStatus === s.id ? "lg-control text-(--nv-text)" : "text-(--nv-text-3) hover:text-(--nv-text)"
                        }`}
                      >
                        {s.label}
                      </button>
                    ))}
                  </div>
                }
              >
                {statusCount > 0 ? (
                  <BarList items={[[campaign?.brandName || "A tua campanha", statusCount]]} />
                ) : (
                  <CardEmpty icon={Globe02Icon} title={campaign || campaigns.length > 0 ? "Sem criadores neste estado" : "Sem campanhas ainda"} />
                )}
              </SummaryCard>

              <SummaryCard
                title="Ligados a anúncios"
                info="Criadores que autorizaram a conta para promoveres os vídeos deles como anúncios."
                value={0}
                note={`de ${rows.length} ${rows.length === 1 ? "criador" : "criadores"}`}
              >
                <CardEmpty
                  icon={Megaphone01Icon}
                  title="Sem criadores ligados"
                  body="Pede aos criadores que autorizem as contas para promoveres os vídeos deles."
                >
                  <button type="button" onClick={requestConnections} className="nuvi-btn-sm sq mt-3 !h-10 !px-4 !text-[13.5px]">
                    Pedir aos criadores
                  </button>
                </CardEmpty>
              </SummaryCard>

              <SummaryCard
                title="Onde estão os teus criadores"
                info="Províncias dos teus criadores ativos."
                className="md:col-span-2 xl:col-span-1"
              >
                {regions.length > 0 ? (
                  <BarList items={regions} />
                ) : (
                  <CardEmpty icon={UserMultipleIcon} title="Sem criadores ativos" />
                )}
              </SummaryCard>
            </div>

            <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
              {HEALTH.map((h) => (
                <li
                  key={h.label}
                  className="lg-surface sq relative flex items-center gap-3.5 rounded-[22px] p-4 focus-within:z-10 hover:z-10"
                >
                  <SquircleTile size={44} colors={["var(--nv-accent-soft)", "var(--nv-accent-soft)"]} glass={false}>
                    <HugeiconsIcon icon={h.icon} size={20} strokeWidth={1.8} className="text-[#4EA7EB]" />
                  </SquircleTile>
                  <div className="min-w-0 flex-1 pr-5">
                    <p className="text-[12.5px] text-(--nv-text-3)">{h.label}</p>
                    <p className="font-title text-[20px] leading-6 font-bold tabular-nums">0</p>
                    <p className="text-[12px] text-(--nv-text-3)">{h.note}</p>
                  </div>
                  <span className="absolute top-3 right-3">
                    <InfoTip text={h.info} align="right" />
                  </span>
                </li>
              ))}
            </ul>
          </div>
        )}

        <button
          type="button"
          onClick={() => setSummaryOpen((v) => !v)}
          aria-expanded={summaryOpen}
          aria-controls="resumo-cartoes"
          aria-label={summaryOpen ? "Esconder análise" : "Mostrar análise"}
          title={summaryOpen ? "Esconder análise" : "Mostrar análise"}
          className="lg-control mx-auto flex h-9 w-9 cursor-pointer items-center justify-center rounded-full text-(--nv-text-2)"
        >
          <HugeiconsIcon icon={summaryOpen ? ArrowUp01Icon : ArrowDown01Icon} size={17} strokeWidth={2} />
        </button>
      </section>

      {/* Tabela */}
      <section aria-label="Lista de criadores" className="lg-surface sq overflow-hidden rounded-[24px]">
        <div className="overflow-x-auto [scrollbar-width:thin]">
          <table className="w-full text-left text-[13px]">
            <thead>
              <tr className="border-b border-(--nv-line) text-(--nv-text-2)">
                <th scope="col" className="w-12 py-3 pl-5">
                  <input
                    type="checkbox"
                    aria-label="Selecionar todos os criadores"
                    disabled={shown.length === 0}
                    checked={allPicked}
                    onChange={() => setSelected(allPicked ? [] : shown.map((r) => r.creator.id))}
                    className="nuvi-check"
                  />
                </th>
                <th scope="col" className="min-w-[180px] px-3 py-3 font-medium">
                  Criador
                </th>
                {columns.map((c) => {
                  const dir = c.sort && sort?.key === c.sort ? (sort.desc ? "descending" : "ascending") : undefined;
                  return (
                    <th key={c.id} scope="col" aria-sort={dir} className="px-3 py-3 font-medium whitespace-nowrap">
                      <span className="inline-flex items-center gap-1.5">
                        {c.sort ? (
                          <button
                            type="button"
                            onClick={() => toggleSort(c.sort!)}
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
                        ) : (
                          <span title={c.info}>{c.label}</span>
                        )}
                        {c.id === "views" && (
                          <span role="group" aria-label="Como mostrar as visualizações" className="inline-flex rounded-full bg-(--nv-fill) p-0.5">
                            {(["total", "media"] as const).map((m) => (
                              <button
                                key={m}
                                type="button"
                                aria-pressed={viewsMode === m}
                                onClick={() => setViewsMode(m)}
                                className={`h-5 cursor-pointer rounded-full px-2 text-[11px] font-semibold ${
                                  viewsMode === m ? "bg-(--nv-solid) text-(--nv-text) shadow-sm" : "text-(--nv-text-3)"
                                }`}
                              >
                                {m === "total" ? "Total" : "Média"}
                              </button>
                            ))}
                          </span>
                        )}
                      </span>
                    </th>
                  );
                })}
              </tr>
            </thead>
            <tbody>
              {shown.map((r) => {
                const { id, name, handle, initials, avatarBg } = r.creator;
                return (
                  <tr key={id} className="border-b border-(--nv-line) last:border-0 hover:bg-(--nv-fill-2)">
                    <td className="py-3 pl-5">
                      <input
                        type="checkbox"
                        aria-label={`Selecionar ${name}`}
                        checked={selected.includes(id)}
                        onChange={() => setSelected((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]))}
                        className="nuvi-check"
                      />
                    </td>
                    <th scope="row" className="px-3 py-3 font-normal">
                      <span className="flex items-center gap-2.5">
                        <span
                          aria-hidden
                          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-[12px] font-bold text-white"
                          style={{ background: avatarBg }}
                        >
                          {initials}
                        </span>
                        <span className="min-w-0">
                          <span className="block truncate text-[13.5px] font-semibold">{name}</span>
                          <span className="block truncate text-[12px] text-(--nv-text-3)">
                            {handle} · {r.contact ? "Contacto" : statusLabel(r.status)}
                          </span>
                        </span>
                        {r.contact && (
                          <button
                            type="button"
                            onClick={() => removeFromRoster(id) && toast(`${name} saiu da lista`)}
                            aria-label={`Remover ${name}`}
                            title="Remover da lista"
                            className="ml-auto flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-full text-(--nv-text-3) hover:bg-(--nv-fill) hover:text-[#D70015]"
                          >
                            <HugeiconsIcon icon={Delete02Icon} size={15} strokeWidth={2} />
                          </button>
                        )}
                      </span>
                    </th>
                    {columns.map((c) => (
                      <td key={c.id} className="px-3 py-3 whitespace-nowrap text-(--nv-text-2) tabular-nums">
                        {cell(c.id, r)}
                      </td>
                    ))}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {shown.length === 0 && (
          <div className="flex flex-col items-center px-6 py-14 text-center">
            <GlassIcon name="profile" />
            <h2 className="mt-5 text-[20px] font-bold tracking-[-0.025em]">Nenhum criador encontrado</h2>
            <p className="mt-1.5 max-w-[340px] text-[13.5px] leading-relaxed text-(--nv-text-3)">
              {rows.length === 0
                ? "Adiciona pessoas das tuas mensagens ou partilha um link de convite."
                : "Nenhum criador corresponde à pesquisa e aos filtros."}
            </p>
          </div>
        )}
      </section>

      <AddCreatorDialog open={adding} onClose={() => setAdding(false)} />
    </div>
  );
}

/* ---------------- Peças ---------------- */

function SummaryCard({
  title,
  info,
  value,
  note,
  controls,
  className = "",
  children,
}: {
  title: string;
  info: string;
  value?: number;
  note?: string;
  controls?: ReactNode;
  className?: string;
  children: ReactNode;
}) {
  return (
    <Card className={`relative flex min-h-[320px] flex-col focus-within:z-10 hover:z-10 ${className}`}>
      <div className="flex items-start justify-between gap-3">
        <h3 className="flex items-center gap-1.5 text-[13px] font-medium text-(--nv-text-2)">
          {title}
          <InfoTip text={info} />
        </h3>
        {value !== undefined && (
          <p className="shrink-0 text-right">
            <span className="font-title block text-[30px] leading-none font-bold tracking-[-0.035em] tabular-nums">{value}</span>
            <span className="mt-1 block text-[12px] text-(--nv-text-3)">{note}</span>
          </p>
        )}
      </div>
      {controls && <div className="mt-2">{controls}</div>}
      <div className="flex flex-1 flex-col justify-center pt-4">{children}</div>
    </Card>
  );
}

function CardEmpty({ icon, title, body, children }: { icon: Icon; title: string; body?: string; children?: ReactNode }) {
  return (
    <div className="flex flex-col items-center text-center">
      <SquircleTile size={48} colors={["var(--nv-accent-soft)", "var(--nv-accent-soft)"]} glass={false}>
        <HugeiconsIcon icon={icon} size={22} strokeWidth={1.8} className="text-[#4EA7EB]" />
      </SquircleTile>
      <p className="mt-3 text-[14px] font-semibold">{title}</p>
      {body && <p className="mt-1 max-w-[280px] text-[12.5px] leading-snug text-(--nv-text-3)">{body}</p>}
      {children}
    </div>
  );
}

function BarList({ items }: { items: [string, number][] }) {
  const max = Math.max(...items.map(([, n]) => n));
  return (
    <ul className="flex flex-col gap-3">
      {items.map(([label, n]) => (
        <li key={label} className="text-[13px]">
          <span className="flex justify-between gap-3">
            <span className="truncate font-medium">{label}</span>
            <span className="font-semibold tabular-nums">{n}</span>
          </span>
          <span aria-hidden className="mt-1.5 block h-1.5 overflow-hidden rounded-full bg-(--nv-fill)">
            <span className="block h-full rounded-full bg-[#4EA7EB]" style={{ width: `${(n / max) * 100}%` }} />
          </span>
        </li>
      ))}
    </ul>
  );
}
