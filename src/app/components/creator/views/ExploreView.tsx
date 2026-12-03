"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { HugeiconsIcon } from "@hugeicons/react";
import { CheckmarkCircle02Icon, Location01Icon, Mail01Icon, Search01Icon } from "@hugeicons/core-free-icons";
import AppIcon from "@/app/components/AppIcon";
import { Notice } from "@/app/components/auth/ui";
import { PLATFORMS, labelOf, typeTitle, type PlatformId } from "@/app/components/campaigns/campaign-model";
import type { OpenCampaign } from "@/lib/creator-model";
import { applyTo, useOpenCampaigns } from "../data";
import { CampaignThumb, NuviEmpty, PageTitle, Panel, Pay, Section, Segmented, ui } from "../parts";

const payValue = (c: OpenCampaign) => Math.max(c.payPerVideo, c.payPerCreator, c.payPer1000 * 10);

function Grid({ items, onApplied }: { items: OpenCampaign[]; onApplied: () => void }) {
  return (
    <ul className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,230px),1fr))] gap-3">
      {items.map((c) => (
        <li key={c.id} id={c.id} className="scroll-mt-24">
          <CampaignCard campaign={c} onApplied={onApplied} />
        </li>
      ))}
    </ul>
  );
}

const strip = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

export default function ExploreView() {
  const { data, error, loading, reload } = useOpenCampaigns();
  const [q, setQ] = useState("");
  const [type, setType] = useState("todas");
  const [nets, setNets] = useState<PlatformId[]>([]);

  // Filtros: só os tipos e redes que existem nas campanhas abertas.
  const all = useMemo(() => data?.items ?? [], [data]);
  const types = [...new Set(all.map((c) => c.type).filter((t): t is NonNullable<typeof t> => !!t))];
  const platforms = PLATFORMS.filter((p) => all.some((c) => c.platforms.includes(p.id)));
  const base = useMemo(
    () => all.filter((c) => (type === "todas" || c.type === type) && (!nets.length || nets.some((n) => c.platforms.includes(n)))),
    [all, type, nets],
  );
  const filtering = type !== "todas" || nets.length > 0;

  const items = useMemo(() => {
    const term = strip(q.trim());
    return base.filter((c) => !term || strip(`${c.name} ${c.brand}`).includes(term));
  }, [base, q]);

  // Em destaque: as que pagam mais e a que ainda não te candidataste. Com muitas campanhas, até 6 numa fila.
  const { featured, others } = useMemo(() => {
    const top = base
      .filter((c) => !c.applied)
      .sort((x, y) => Number(y.invited) - Number(x.invited) || payValue(y) - payValue(x))
      .slice(0, base.length > 6 ? 6 : base.length > 2 ? 2 : 0);
    return { featured: top, others: base.filter((c) => !top.includes(c)) };
  }, [base]);

  return (
    <div className="flex flex-col gap-6">
      <PageTitle text="Campanhas abertas de marcas angolanas.">Explorar</PageTitle>

      <label className="sq flex h-12 items-center gap-2.5 rounded-full bg-(--nv-solid) px-4 shadow-[0_0_0_1px_var(--nv-line-strong)] transition-shadow focus-within:shadow-[0_0_0_2px_#4EA7EB,0_0_0_6px_rgba(78,167,235,0.16)]">
        <HugeiconsIcon icon={Search01Icon} size={18} strokeWidth={1.9} className="text-(--nv-text-2)" />
        <span className="sr-only">Pesquisar campanhas</span>
        <input
          type="search"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Pesquisar por marca ou campanha"
          className="h-full min-w-0 flex-1 bg-transparent text-[15px] outline-none placeholder:text-(--nv-text-2)"
        />
      </label>

      {(types.length > 1 || platforms.length > 1) && (
        <div className="-mt-2 flex flex-wrap items-center gap-2">
          {types.length > 1 && (
            <Segmented
              label="Tipo de campanha"
              value={type}
              onChange={setType}
              items={[
                { id: "todas", label: "Todas", count: all.length },
                ...types.map((t) => ({ id: t as string, label: typeTitle(t), count: all.filter((c) => c.type === t).length })),
              ]}
            />
          )}
          {platforms.length > 1 && (
            <div role="group" aria-label="Filtrar por rede" className="flex flex-wrap gap-1.5">
              {platforms.map((p) => {
                const on = nets.includes(p.id);
                return (
                  <button
                    key={p.id}
                    type="button"
                    aria-pressed={on}
                    title={p.label}
                    aria-label={`Só ${p.label}`}
                    onClick={() => setNets(on ? nets.filter((n) => n !== p.id) : [...nets, p.id])}
                    className={`flex h-11 w-11 cursor-pointer items-center justify-center rounded-full transition-shadow ${
                      on
                        ? "bg-(--nv-accent-soft) shadow-[0_0_0_2px_#4EA7EB]"
                        : "bg-(--nv-solid) shadow-[0_0_0_1px_var(--nv-line-strong)] hover:shadow-[0_0_0_1px_#4EA7EB]"
                    }`}
                  >
                    <AppIcon id={p.id} size={20} />
                  </button>
                );
              })}
            </div>
          )}
          {filtering && (
            <button
              type="button"
              onClick={() => {
                setType("todas");
                setNets([]);
              }}
              className="h-9 cursor-pointer rounded-full px-3 text-[13.5px] font-semibold text-[#4EA7EB] hover:underline"
            >
              Limpar
            </button>
          )}
        </div>
      )}

      {error && !data && <Notice>{error}</Notice>}

      {loading && !data ? (
        <div className="flex flex-col gap-3">
          {[0, 1, 2].map((i) => (
            <Panel key={i} className="h-36 animate-pulse motion-reduce:animate-none">
              {null}
            </Panel>
          ))}
        </div>
      ) : items.length === 0 ? (
        <Panel>
          <NuviEmpty
            icon="discovery"
            title={q || filtering ? "Nenhuma campanha encontrada" : "As marcas ainda estão a preparar as campanhas"}
            text={q || filtering ? "Experimenta outra palavra ou outro filtro." : "Quando abrirem, aparecem aqui e no teu Início."}
          />
        </Panel>
      ) : q.trim() ? (
        <Grid items={items} onApplied={reload} />
      ) : (
        <>
          {featured.length > 0 && (
            <Section title="Em destaque">
              {featured.length > 2 ? (
                // Muitas em destaque: uma fila que desliza para o lado.
                <ul className="-mx-4 flex snap-x snap-mandatory gap-3 overflow-x-auto px-4 pb-2 [scrollbar-width:none] sm:-mx-1 sm:px-1">
                  {featured.map((c) => (
                    <li key={c.id} id={c.id} className="w-[85%] shrink-0 snap-start scroll-mt-24 sm:w-[calc(50%-6px)]">
                      <CampaignCard campaign={c} onApplied={reload} featured />
                    </li>
                  ))}
                </ul>
              ) : (
                <ul className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,300px),1fr))] gap-3">
                  {featured.map((c) => (
                    <li key={c.id} id={c.id} className="scroll-mt-24">
                      <CampaignCard campaign={c} onApplied={reload} featured />
                    </li>
                  ))}
                </ul>
              )}
            </Section>
          )}
          {others.length > 0 && (
            <Section title={featured.length ? "Outras campanhas" : "Campanhas abertas"}>
              <Grid items={others} onApplied={reload} />
            </Section>
          )}
        </>
      )}
    </div>
  );
}

function CampaignCard({ campaign: c, onApplied, featured = false }: { campaign: OpenCampaign; onApplied: () => void; featured?: boolean }) {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [applied, setApplied] = useState(c.applied);

  const apply = async () => {
    setBusy(true);
    setError("");
    const r = await applyTo([c.id]);
    setBusy(false);
    if (!r.ok) return setError(r.error);
    setApplied(true);
    onApplied();
  };

  return (
    <article className={`${ui.card} flex h-full flex-col overflow-hidden`}>
      {c.cover && (
        // A capa vem da própria Nuvi, já reduzida pela marca.
        // eslint-disable-next-line @next/next/no-img-element
        <img src={c.cover} alt="" loading="lazy" className={`w-full object-cover ${featured ? "aspect-[16/8]" : "aspect-[16/9]"}`} />
      )}
      <div className="flex flex-1 flex-col p-4">
        <div className="flex items-start gap-3">
          {!c.cover && <CampaignThumb campaign={c} size={featured ? 52 : 44} />}
          <div className="min-w-0 flex-1">
            {c.invited && !applied && (
              <p className="mb-1 inline-flex items-center gap-1 rounded-full bg-(--nv-accent-soft) px-2.5 py-0.5 text-[12px] font-bold text-(--nv-accent)">
                <HugeiconsIcon icon={Mail01Icon} size={13} strokeWidth={2.2} />
                Foste convidado
              </p>
            )}
            <p className="truncate text-[12.5px] font-semibold text-(--nv-text-2)">
              {c.brand}
              {c.type && ` · ${typeTitle(c.type)}`}
            </p>
            <h2 className={`mt-0.5 leading-snug font-bold tracking-[-0.01em] ${featured ? "text-[18px]" : "line-clamp-2 text-[16px]"}`}>{c.name}</h2>
            <Pay campaign={c} className="mt-1" />
          </div>
        </div>

        <div className="mt-3 flex flex-wrap items-center gap-2">
          {c.platforms.map((p) => (
            <span
              key={p}
              title={labelOf(PLATFORMS, p)}
              className={`flex items-center gap-1.5 rounded-full bg-(--nv-fill) py-1 pl-1 text-[12px] font-semibold ${featured ? "pr-2.5" : "pr-1"}`}
            >
              <AppIcon id={p} size={18} />
              {featured && labelOf(PLATFORMS, p)}
            </span>
          ))}
          {c.where && (
            <span className="flex items-center gap-1 rounded-full bg-(--nv-fill) px-2.5 py-1 text-[12px] font-semibold">
              <HugeiconsIcon icon={Location01Icon} size={13} strokeWidth={2} />
              {c.where}
            </span>
          )}
        </div>

        {c.message && (
          <div className="mt-3">
            <p className={`text-[14px] leading-relaxed whitespace-pre-line text-(--nv-text-2) ${open ? "" : "line-clamp-2"}`}>{c.message}</p>
            {c.message.length > 140 && (
              <button type="button" onClick={() => setOpen((v) => !v)} className={`${ui.link} mt-1 cursor-pointer`}>
                {open ? "Ver menos" : "Ver mais"}
              </button>
            )}
          </div>
        )}

        {error && (
          <div className="mt-3">
            <Notice>{error}</Notice>
          </div>
        )}

        <div className={`mt-auto flex items-center gap-2 pt-4 ${featured ? "justify-end" : ""}`}>
          <Link href={`/criador/explorar/${c.id}`} className={`${ui.secondaryBtn} ${featured ? "" : "flex-1 !px-3"}`} aria-label={`Ver ${c.name}`}>
            Ver campanha
          </Link>
          {applied ? (
            <span
              className={`inline-flex h-11 items-center justify-center gap-1.5 rounded-full bg-[#34C759]/12 px-4 whitespace-nowrap ${featured ? "" : "flex-1"} text-[14px] font-bold text-(--nv-success)`}
            >
              <HugeiconsIcon icon={CheckmarkCircle02Icon} size={18} strokeWidth={2.2} />
              Candidatura enviada
            </span>
          ) : (
            <button type="button" onClick={apply} disabled={busy} className={`nuvi-btn sq !h-11 !px-6 !text-[14.5px] ${featured ? "" : "flex-1"}`}>
              {busy ? "A enviar…" : "Candidatar-me"}
            </button>
          )}
        </div>
      </div>
    </article>
  );
}
