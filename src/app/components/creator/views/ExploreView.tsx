"use client";

// Explorar: as campanhas abertas, com separadores (Para ti, Guardadas), pesquisa, filtros num
// painel próprio, destaques que deslizam e cartões com capa, valor e o coração para guardar.
import { useMemo, useRef, useState, type MouseEvent, type ReactNode } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { HugeiconsIcon } from "@hugeicons/react";
import {
  ArrowLeft01Icon,
  ArrowRight01Icon,
  Cancel01Icon,
  ChartIncreaseIcon,
  CheckmarkCircle02Icon,
  FavouriteIcon,
  FilterHorizontalIcon,
  Location01Icon,
  Mail01Icon,
  Megaphone01Icon,
  Money03Icon,
  Search01Icon,
  UserStar01Icon,
  Video01Icon,
  ViewIcon,
} from "@hugeicons/core-free-icons";
import AppIcon from "@/app/components/AppIcon";
import { PAY_MODELS, PLATFORMS, TYPES, labelOf, type PlatformId } from "@/app/components/campaigns/campaign-model";
import { useDialog } from "@/app/components/dashboard/useDialog";
import { LoadError, toast } from "@/app/components/feedback";
import { payOf, type OpenCampaign } from "@/lib/creator-model";
import CampaignSheet from "../CampaignSheet";
import { saveCampaign, useOpenCampaigns } from "../data";
import { NuviEmpty, Panel, Section } from "../parts";

type Tab = "para-ti" | "guardadas";
type TypeId = NonNullable<OpenCampaign["type"]>;
type PayId = OpenCampaign["payModel"];

const TYPE_ICON: Record<TypeId, typeof Video01Icon> = { ugc: Video01Icon, influencia: UserStar01Icon, anuncios: Megaphone01Icon, visita: Location01Icon };
const PAY_ICON: Record<PayId, typeof Video01Icon> = { video: Video01Icon, fixo: Money03Icon, views: ViewIcon, misto: ChartIncreaseIcon };
const PAY_SHORT: Record<PayId, string> = { video: "/vídeo", fixo: "/campanha", views: "/1000 views", misto: "/vídeo +" };

interface Filters {
  types: TypeId[];
  pays: PayId[];
  nets: PlatformId[];
  where: string;
  invited: boolean;
}
const NO_FILTERS: Filters = { types: [], pays: [], nets: [], where: "", invited: false };
const countFilters = (f: Filters) => f.types.length + f.pays.length + f.nets.length + (f.where ? 1 : 0) + (f.invited ? 1 : 0);

const strip = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
const payValue = (c: OpenCampaign) => Math.max(c.payPerVideo, c.payPerCreator, c.payPer1000 * 10);
const isNew = (c: OpenCampaign) => !!c.createdAt && Date.now() - Date.parse(c.createdAt) < 7 * 86_400_000;
const DAY = new Intl.DateTimeFormat("pt-PT", { day: "numeric", month: "short", timeZone: "UTC" });

function matches(c: OpenCampaign, f: Filters) {
  return (
    (!f.types.length || (c.type !== null && f.types.includes(c.type))) &&
    (!f.pays.length || f.pays.includes(c.payModel)) &&
    (!f.nets.length || f.nets.some((n) => c.platforms.includes(n))) &&
    (!f.where || c.where === "Todo o país" || c.where.split(", ").includes(f.where)) &&
    (!f.invited || c.invited)
  );
}

/** Abre a campanha na janela sem sair do Explorar: muda só o endereço (?c=id), e Voltar fecha. */
function openSheet(e: MouseEvent<HTMLAnchorElement>, id: string) {
  if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
  e.preventDefault();
  window.history.pushState({ nuviSheet: true }, "", `/criador/explorar?c=${encodeURIComponent(id)}`);
}

export default function ExploreView() {
  const { data, error, loading, reload } = useOpenCampaigns();
  const openId = useSearchParams().get("c");
  const [tab, setTab] = useState<Tab>("para-ti");
  const [q, setQ] = useState("");
  const [filters, setFilters] = useState<Filters>(NO_FILTERS);
  const [filtersOpen, setFiltersOpen] = useState(false);
  // O coração muda logo; o servidor confirma depois.
  const [saved, setSaved] = useState<Record<string, boolean>>({});

  const all = useMemo(() => (data?.items ?? []).map((c) => (c.id in saved ? { ...c, saved: saved[c.id] } : c)), [data, saved]);
  const term = strip(q.trim());
  const searching = !!term || countFilters(filters) > 0;
  const pool = tab === "guardadas" ? all.filter((c) => c.saved) : all;
  const results = pool.filter((c) => matches(c, filters) && (!term || strip(`${c.name} ${c.brand}`).includes(term)));

  // Em destaque: convites primeiro, depois as que pagam mais e a que ainda não te candidataste.
  const featured = useMemo(
    () =>
      all
        .filter((c) => !c.applied)
        .sort((x, y) => Number(y.invited) - Number(x.invited) || payValue(y) - payValue(x))
        .slice(0, all.length > 3 ? 6 : 0),
    [all],
  );
  const rest = all.filter((c) => !featured.includes(c));

  const toggleSave = async (c: OpenCampaign) => {
    const next = !c.saved;
    setSaved((s) => ({ ...s, [c.id]: next }));
    const r = await saveCampaign(c.id, next);
    if (!r.ok) {
      setSaved((s) => ({ ...s, [c.id]: !next }));
      return toast(r.error, "erro");
    }
    toast(next ? "Guardada. Encontras em Guardadas." : "Tirada das guardadas");
  };

  const n = countFilters(filters);
  return (
    <div className="flex flex-col gap-5">
      <h1 className="sr-only">Explorar</h1>
      <nav aria-label="Campanhas" className="grid grid-cols-3 border-b border-(--nv-line-strong)/60">
        {(
          [
            ["para-ti", "Para ti"],
            ["guardadas", "Guardadas"],
          ] as const
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            aria-current={tab === id ? "page" : undefined}
            onClick={() => setTab(id)}
            className={`relative h-11 cursor-pointer text-[14.5px] font-semibold ${tab === id ? "text-(--nv-text)" : "text-(--nv-text-2) hover:text-(--nv-text)"}`}
          >
            {label}
            {id === "guardadas" && all.some((c) => c.saved) && (
              <span className="ml-1 text-[12px] text-(--nv-text-3) tabular-nums">{all.filter((c) => c.saved).length}</span>
            )}
            {tab === id && <span aria-hidden className="absolute inset-x-4 -bottom-px h-[2.5px] rounded-full bg-(--nv-text)" />}
          </button>
        ))}
        <Link href="/criador/campanhas" className="flex h-11 items-center justify-center text-[14.5px] font-semibold text-(--nv-text-2) hover:text-(--nv-text)">
          As minhas
          <span className="hidden sm:inline">&nbsp;campanhas</span>
        </Link>
      </nav>

      <label className="sq flex h-12 items-center gap-2.5 rounded-full bg-(--nv-solid) px-4 shadow-[0_0_0_1px_var(--nv-line),0_6px_18px_-12px_var(--nv-shadow)] transition-shadow focus-within:shadow-[0_0_0_2px_#4EA7EB,0_0_0_6px_rgba(78,167,235,0.16)]">
        <HugeiconsIcon icon={Search01Icon} size={19} strokeWidth={1.9} className="text-(--nv-text-2)" />
        <span className="sr-only">Pesquisar campanhas</span>
        <input
          type="search"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Pesquisar campanhas ou marcas"
          className="h-full min-w-0 flex-1 bg-transparent text-[15px] outline-none placeholder:text-(--nv-text-2)"
        />
      </label>
      <div className="-mt-1 flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => setFiltersOpen(true)}
          aria-haspopup="dialog"
          className={`sq inline-flex h-10 cursor-pointer items-center gap-2 rounded-full px-4 text-[14px] font-semibold transition-shadow ${
            n
              ? "bg-(--nv-accent-soft) text-[#0A84D6] shadow-[0_0_0_2px_#4EA7EB] dark:text-[#7CC4F5]"
              : "bg-(--nv-solid) shadow-[0_0_0_1px_var(--nv-line),0_3px_10px_-6px_var(--nv-shadow)]"
          }`}
        >
          <HugeiconsIcon icon={FilterHorizontalIcon} size={17} strokeWidth={2} />
          Filtros
          {n > 0 && <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-nuvi px-1 text-[11.5px] font-bold text-white">{n}</span>}
        </button>
        {n > 0 && (
          <button type="button" onClick={() => setFilters(NO_FILTERS)} className="h-10 cursor-pointer px-2 text-[13.5px] font-semibold text-[#0A84D6] hover:underline">
            Limpar
          </button>
        )}
      </div>

      {error && !data ? (
        <Panel>
          <LoadError message={error} onRetry={reload} />
        </Panel>
      ) : loading && !data ? (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {[0, 1, 2].map((i) => (
            <Panel key={i} className="h-64 animate-pulse motion-reduce:animate-none">
              {null}
            </Panel>
          ))}
        </div>
      ) : tab === "para-ti" && !searching ? (
        all.length === 0 ? (
          <Panel>
            <NuviEmpty icon="discovery" title="As marcas ainda estão a preparar as campanhas" text="Quando abrirem, aparecem aqui e no teu Início." />
          </Panel>
        ) : (
          <>
            {featured.length > 0 && (
              <Section title="Em destaque">
                <Carousel>
                  {featured.map((c) => (
                    <CampaignCard key={c.id} campaign={c} onSave={toggleSave} featured />
                  ))}
                </Carousel>
              </Section>
            )}
            {rest.length > 0 && (
              <Section title={featured.length ? "Para ti" : "Campanhas abertas"}>
                <Grid items={rest} onSave={toggleSave} />
              </Section>
            )}
          </>
        )
      ) : results.length === 0 ? (
        <Panel>
          <NuviEmpty
            icon={tab === "guardadas" && !searching ? "tick" : "discovery"}
            title={tab === "guardadas" && !searching ? "Ainda não guardaste campanhas" : "Nenhuma campanha encontrada"}
            text={
              tab === "guardadas" && !searching
                ? "Carrega no coração de uma campanha para a guardares aqui."
                : "Experimenta outra palavra ou tira alguns filtros."
            }
          />
        </Panel>
      ) : (
        <Section title={searching ? `${results.length} ${results.length === 1 ? "campanha" : "campanhas"}` : "Guardadas"}>
          <Grid items={results} onSave={toggleSave} />
        </Section>
      )}

      {openId && (
        <CampaignSheet
          key={openId}
          id={openId}
          preview={all.find((c) => c.id === openId)}
          onSavedChange={(id, v) => setSaved((s) => ({ ...s, [id]: v }))}
          onApplied={reload}
          onClose={() => {
            // Aberta daqui: Voltar tira o ?c=. Aberta por um link: tira-o sem criar outro passo.
            if (window.history.state?.nuviSheet) window.history.back();
            else window.history.replaceState(null, "", "/criador/explorar");
          }}
        />
      )}

      {filtersOpen && (
        <FiltersDialog
          all={all}
          value={filters}
          onClose={() => setFiltersOpen(false)}
          onApply={(f) => {
            setFilters(f);
            setFiltersOpen(false);
          }}
        />
      )}
    </div>
  );
}

function Grid({ items, onSave }: { items: OpenCampaign[]; onSave: (c: OpenCampaign) => void }) {
  return (
    <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
      {items.map((c) => (
        <li key={c.id} id={c.id} className="scroll-mt-24">
          <CampaignCard campaign={c} onSave={onSave} />
        </li>
      ))}
    </ul>
  );
}

/** Fila que desliza, com setas no computador e pontos por baixo. */
function Carousel({ children }: { children: ReactNode[] }) {
  const row = useRef<HTMLUListElement>(null);
  const [page, setPage] = useState(0);
  const pages = children.length;
  const move = (dir: number) => {
    const el = row.current;
    if (!el) return;
    el.scrollBy({ left: dir * (el.clientWidth * 0.9), behavior: "smooth" });
  };
  return (
    <div>
      <ul
        ref={row}
        onScroll={(e) => {
          const el = e.currentTarget;
          const card = el.firstElementChild as HTMLElement | null;
          if (card) setPage(Math.round(el.scrollLeft / (card.offsetWidth + 12)));
        }}
        className="-mx-4 flex snap-x snap-mandatory gap-3 overflow-x-auto px-4 pb-2 [scrollbar-width:none] sm:-mx-1 sm:px-1"
      >
        {children.map((child, i) => (
          <li key={i} className="w-[86%] shrink-0 snap-start sm:w-[calc(50%-6px)]">
            {child}
          </li>
        ))}
      </ul>
      {pages > 1 && (
        <div className="mt-2 flex items-center justify-center gap-3">
          <button type="button" aria-label="Anteriores" onClick={() => move(-1)} className="hidden h-8 w-8 cursor-pointer items-center justify-center rounded-full text-(--nv-text-2) hover:bg-(--nv-fill) sm:flex">
            <HugeiconsIcon icon={ArrowLeft01Icon} size={16} strokeWidth={2.2} />
          </button>
          <span className="flex items-center gap-1.5" aria-hidden>
            {children.map((_, i) => (
              <span key={i} className={`h-1.5 rounded-full transition-all ${i === Math.min(page, pages - 1) ? "w-5 bg-nuvi" : "w-1.5 bg-(--nv-line-strong)"}`} />
            ))}
          </span>
          <button type="button" aria-label="Seguintes" onClick={() => move(1)} className="hidden h-8 w-8 cursor-pointer items-center justify-center rounded-full text-(--nv-text-2) hover:bg-(--nv-fill) sm:flex">
            <HugeiconsIcon icon={ArrowRight01Icon} size={16} strokeWidth={2.2} />
          </button>
        </div>
      )}
    </div>
  );
}

const chip = "rounded-full bg-(--nv-fill) px-2.5 py-1 text-[11.5px] font-semibold text-(--nv-text-2)";

function CampaignCard({ campaign: c, onSave, featured = false }: { campaign: OpenCampaign; onSave: (c: OpenCampaign) => void; featured?: boolean }) {
  const pay = payOf(c);
  const type = TYPES.find((t) => t.id === c.type);
  return (
    <article className="sq group relative flex h-full flex-col overflow-hidden rounded-[22px] bg-(--nv-solid) shadow-[0_0_0_1px_var(--nv-line),0_12px_30px_-20px_rgba(0,50,110,0.5)] transition-shadow hover:shadow-[0_0_0_1px_var(--nv-line-strong),0_16px_36px_-20px_rgba(0,50,110,0.55)]">
      <div className={`relative ${featured ? "aspect-[16/8]" : "aspect-[16/9]"} overflow-hidden`}>
        {c.cover ? (
          // A capa vem da própria Nuvi, já reduzida pela marca.
          // eslint-disable-next-line @next/next/no-img-element
          <img src={c.cover} alt="" loading="lazy" className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.03]" />
        ) : (
          <span aria-hidden className="flex h-full w-full items-end bg-[linear-gradient(150deg,#7CC4F5,#4EA7EB_45%,#0076E8)] p-3.5">
            <span className="text-[40px] leading-none font-bold text-white/90">{c.brand.trim().charAt(0).toUpperCase() || "N"}</span>
          </span>
        )}
        <span className="absolute top-2.5 right-2.5 flex flex-col items-end gap-1.5">
          <span
            className={`inline-flex items-center gap-1 rounded-full bg-white/95 px-2.5 py-1 text-[11px] font-bold shadow-[0_2px_8px_-2px_rgba(0,0,0,0.25)] ${c.applied ? "text-[#15803D]" : "text-[#1C1C1E]"}`}
          >
            {c.applied && <HugeiconsIcon icon={CheckmarkCircle02Icon} size={12} strokeWidth={2.4} />}
            {c.applied ? "Candidatura enviada" : c.invited ? "Foste convidado" : "Campanha aberta"}
          </span>
          {pay.value !== "A combinar" && (
            <span className="rounded-full bg-white/95 px-3 py-1.5 text-[14px] font-bold text-[#1C1C1E] tabular-nums shadow-[0_2px_8px_-2px_rgba(0,0,0,0.25)]">
              {pay.value}
              <span className="text-[12px] font-semibold">{PAY_SHORT[c.payModel]}</span>
            </span>
          )}
        </span>
      </div>
      <button
        type="button"
        onClick={() => onSave(c)}
        aria-pressed={c.saved}
        aria-label={c.saved ? `Tirar ${c.name} das guardadas` : `Guardar ${c.name}`}
        className="absolute top-2.5 left-2.5 z-10 flex h-9 w-9 cursor-pointer items-center justify-center rounded-full bg-white/95 shadow-[0_2px_8px_-2px_rgba(0,0,0,0.25)] transition-transform active:scale-90"
      >
        <HugeiconsIcon
          icon={FavouriteIcon}
          size={18}
          strokeWidth={2}
          className={c.saved ? "fill-[#FF3B5C] text-[#FF3B5C]" : "text-[#3A3A3C]"}
        />
      </button>
      <Link href={`/criador/explorar?c=${c.id}`} scroll={false} onClick={(e) => openSheet(e, c.id)} className="flex flex-1 flex-col gap-2 p-4 after:absolute after:inset-0 after:content-['']" aria-label={`${c.name}, ${c.brand}`}>
        <h2 className={`truncate font-bold tracking-[-0.01em] ${featured ? "text-[17px]" : "text-[16px]"}`}>{c.name}</h2>
        <span className="flex flex-wrap gap-1.5">
          {c.invited && !c.applied && (
            <span className="inline-flex items-center gap-1 rounded-full bg-(--nv-accent-soft) px-2.5 py-1 text-[11.5px] font-bold text-[#0A84D6] dark:text-[#7CC4F5]">
              <HugeiconsIcon icon={Mail01Icon} size={12} strokeWidth={2.2} /> Convite
            </span>
          )}
          {type && <span className={chip}>{type.title}</span>}
          {pay.value === "A combinar" && <span className={chip}>Valor a combinar</span>}
          {isNew(c) && <span className={chip}>Nova</span>}
        </span>
        <span className="flex min-w-0 items-center gap-2 text-[13px] text-(--nv-text-2)">
          <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-nuvi text-[10px] font-bold text-white">
            {c.brand.trim().charAt(0).toUpperCase() || "N"}
          </span>
          <span className="truncate font-semibold">{c.brand}</span>
          <span className="ml-auto flex shrink-0 items-center gap-1">
            {c.platforms.slice(0, 4).map((p) => (
              <span key={p} title={labelOf(PLATFORMS, p)}>
                <AppIcon id={p} size={16} />
              </span>
            ))}
          </span>
        </span>
        <span className="mt-auto pt-1 text-[12.5px] font-semibold text-[#0A84D6] dark:text-[#7CC4F5]">
          {c.where || "Todo o país"}
          {c.endsOn && ` · até ${DAY.format(new Date(`${c.endsOn}T12:00:00Z`))}`}
        </span>
      </Link>
    </article>
  );
}

function Group({ title, children }: { title: string; children: ReactNode }) {
  return (
    <fieldset className="mt-5">
      <legend className="mb-2.5 text-[13.5px] font-semibold text-(--nv-text-2)">{title}</legend>
      <div className="flex flex-wrap gap-2">{children}</div>
    </fieldset>
  );
}

/** Painel de filtros: tipo de trabalho, pagamento, rede, onde e convites. Só mostra o que existe. */
function FiltersDialog({
  all,
  value,
  onClose,
  onApply,
}: {
  all: OpenCampaign[];
  value: Filters;
  onClose: () => void;
  onApply: (f: Filters) => void;
}) {
  const panel = useRef<HTMLDivElement>(null);
  const close = useRef<HTMLButtonElement>(null);
  useDialog(true, onClose, panel, close);
  const [f, setF] = useState<Filters>(value);
  const toggle = <K extends "types" | "pays" | "nets">(k: K, id: Filters[K][number]) =>
    setF((x) => ({ ...x, [k]: (x[k] as string[]).includes(id) ? (x[k] as string[]).filter((v) => v !== id) : [...(x[k] as string[]), id] }));

  const types = TYPES.filter((t) => all.some((c) => c.type === t.id));
  const pays = PAY_MODELS.filter((p) => all.some((c) => c.payModel === p.id));
  const nets = PLATFORMS.filter((p) => all.some((c) => c.platforms.includes(p.id)));
  const places = [...new Set(all.flatMap((c) => (c.where && c.where !== "Todo o país" ? c.where.split(", ") : [])))].sort();
  const count = all.filter((c) => matches(c, f)).length;
  const n = countFilters(f);

  const pillCls = (on: boolean) =>
    `sq inline-flex h-10 cursor-pointer items-center gap-2 rounded-full px-3.5 text-[14px] font-semibold transition-shadow ${
      on
        ? "bg-(--nv-accent-soft) text-[#0A84D6] shadow-[0_0_0_2px_#4EA7EB] dark:text-[#7CC4F5]"
        : "bg-(--nv-solid) text-(--nv-text) shadow-[0_0_0_1px_var(--nv-line-strong)] hover:shadow-[0_0_0_1px_var(--nv-text-3)]"
    }`;

  return (
    <div
      className="fixed inset-0 z-[70] flex items-end justify-center bg-(--nv-scrim) backdrop-blur-[3px] sm:items-center sm:p-4"
      onPointerDown={(e) => e.target === e.currentTarget && onClose()}
    >
      <div
        ref={panel}
        role="dialog"
        aria-modal="true"
        aria-labelledby="filtros-titulo"
        className="nuvi-step sq flex max-h-[92dvh] w-full max-w-[560px] flex-col rounded-t-[28px] bg-(--nv-panel) shadow-[0_0_0_0.5px_var(--nv-line),0_30px_80px_-20px_var(--nv-shadow)] sm:rounded-[28px]"
      >
        <div className="flex items-center gap-3 px-5 pt-5 sm:px-6">
          <h2 id="filtros-titulo" className="flex-1 text-[20px] font-bold tracking-[-0.02em]">
            Filtros
          </h2>
          <button
            type="button"
            onClick={() => setF(NO_FILTERS)}
            disabled={!n}
            className="cursor-pointer text-[14px] font-semibold text-[#0A84D6] disabled:cursor-default disabled:opacity-40 dark:text-[#7CC4F5]"
          >
            Redefinir
          </button>
          <button
            ref={close}
            type="button"
            onClick={onClose}
            aria-label="Fechar"
            className="flex h-10 w-10 cursor-pointer items-center justify-center rounded-full bg-(--nv-solid) shadow-[0_0_0_1px_var(--nv-line),0_4px_12px_-6px_var(--nv-shadow)]"
          >
            <HugeiconsIcon icon={Cancel01Icon} size={17} strokeWidth={2.2} />
          </button>
        </div>
        <div className="nuvi-scroll min-h-0 flex-1 overflow-y-auto px-5 pb-4 sm:px-6">
          {types.length > 0 && (
            <Group title="Tipo de trabalho">
              {types.map((t) => (
                <button key={t.id} type="button" aria-pressed={f.types.includes(t.id)} onClick={() => toggle("types", t.id)} className={pillCls(f.types.includes(t.id))}>
                  <HugeiconsIcon icon={TYPE_ICON[t.id]} size={17} strokeWidth={1.9} />
                  {t.title}
                </button>
              ))}
            </Group>
          )}
          {pays.length > 0 && (
            <Group title="Pagamento">
              {pays.map((p) => (
                <button key={p.id} type="button" aria-pressed={f.pays.includes(p.id)} onClick={() => toggle("pays", p.id)} className={pillCls(f.pays.includes(p.id))}>
                  <HugeiconsIcon icon={PAY_ICON[p.id]} size={17} strokeWidth={1.9} />
                  {p.title}
                </button>
              ))}
            </Group>
          )}
          {nets.length > 0 && (
            <Group title="Rede">
              {nets.map((p) => (
                <button key={p.id} type="button" aria-pressed={f.nets.includes(p.id)} onClick={() => toggle("nets", p.id)} className={pillCls(f.nets.includes(p.id))}>
                  <AppIcon id={p.id} size={18} />
                  {p.label}
                </button>
              ))}
            </Group>
          )}
          {places.length > 0 && (
            <Group title="Onde">
              {places.map((p) => (
                <button key={p} type="button" aria-pressed={f.where === p} onClick={() => setF((x) => ({ ...x, where: x.where === p ? "" : p }))} className={pillCls(f.where === p)}>
                  <HugeiconsIcon icon={Location01Icon} size={16} strokeWidth={1.9} />
                  {p}
                </button>
              ))}
            </Group>
          )}
          {all.some((c) => c.invited) && (
            <Group title="Mais">
              <button type="button" aria-pressed={f.invited} onClick={() => setF((x) => ({ ...x, invited: !x.invited }))} className={pillCls(f.invited)}>
                <HugeiconsIcon icon={Mail01Icon} size={16} strokeWidth={1.9} />
                Só convites
              </button>
            </Group>
          )}
        </div>
        <div className="border-t border-(--nv-line) px-5 pt-3 pb-[max(16px,env(safe-area-inset-bottom))] sm:px-6">
          <button type="button" onClick={() => onApply(f)} disabled={count === 0} className="nuvi-btn sq !h-12 w-full justify-center disabled:opacity-50">
            {count === 0 ? "Nenhuma campanha com estes filtros" : n === 0 ? `Ver as ${count} campanhas` : `Ver ${count} ${count === 1 ? "campanha" : "campanhas"}`}
          </button>
        </div>
      </div>
    </div>
  );
}
