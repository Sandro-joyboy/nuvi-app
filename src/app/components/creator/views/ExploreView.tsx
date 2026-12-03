"use client";

import { useMemo, useState } from "react";
import { HugeiconsIcon } from "@hugeicons/react";
import { CheckmarkCircle02Icon, Clock01Icon, Location01Icon, Search01Icon } from "@hugeicons/core-free-icons";
import AppIcon from "@/app/components/AppIcon";
import { Notice } from "@/app/components/auth/ui";
import { PLATFORMS, labelOf, typeTitle } from "@/app/components/campaigns/campaign-model";
import type { OpenCampaign } from "@/lib/creator-model";
import { applyTo, useOpenCampaigns } from "../data";
import { CampaignThumb, Panel, Pay } from "../parts";

const strip = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

export default function ExploreView() {
  const { data, error, loading, reload } = useOpenCampaigns();
  const [q, setQ] = useState("");
  const items = useMemo(() => {
    const term = strip(q.trim());
    return (data?.items ?? []).filter((c) => !term || strip(`${c.name} ${c.brand}`).includes(term));
  }, [data, q]);

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-[28px] font-bold tracking-[-0.03em] sm:text-[32px]">Explorar</h1>
        <p className="mt-1 text-[14.5px] text-(--nv-text-2)">Campanhas abertas de marcas angolanas.</p>
      </div>

      <label className="lg-surface sq flex h-12 items-center gap-2.5 rounded-full px-4">
        <HugeiconsIcon icon={Search01Icon} size={18} strokeWidth={1.9} className="text-(--nv-text-3)" />
        <span className="sr-only">Pesquisar campanhas</span>
        <input
          type="search"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Pesquisar por marca ou campanha"
          className="h-full min-w-0 flex-1 bg-transparent text-[15px] outline-none placeholder:text-(--nv-text-3)"
        />
      </label>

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
        <Panel className="flex flex-col items-center py-12 text-center">
          <span className="flex h-14 w-14 items-center justify-center rounded-full bg-(--nv-accent-soft) text-[#0076E8] dark:text-[#60B5FF]">
            <HugeiconsIcon icon={Clock01Icon} size={26} strokeWidth={2} />
          </span>
          <p className="mt-4 text-[17px] font-bold">{q ? "Nenhuma campanha encontrada" : "As marcas ainda estão a preparar as campanhas"}</p>
          <p className="mt-1 max-w-[360px] text-[13.5px] text-(--nv-text-3)">
            {q ? "Experimenta outra palavra." : "Quando abrirem, aparecem aqui e no teu Início."}
          </p>
        </Panel>
      ) : (
        <ul className="flex flex-col gap-3">
          {items.map((c) => (
            <li key={c.id} id={c.id} className="scroll-mt-24">
              <CampaignCard campaign={c} onApplied={reload} />
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function CampaignCard({ campaign: c, onApplied }: { campaign: OpenCampaign; onApplied: () => void }) {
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
    <article className="lg-surface sq overflow-hidden rounded-[26px]">
      {c.cover && (
        // A capa vem da própria Nuvi, já reduzida pela marca.
        // eslint-disable-next-line @next/next/no-img-element
        <img src={c.cover} alt="" loading="lazy" className="aspect-[16/7] w-full object-cover" />
      )}
      <div className="p-4 sm:p-5">
        <div className="flex items-start gap-3.5">
          {!c.cover && <CampaignThumb campaign={c} size={56} />}
          <div className="min-w-0 flex-1">
            <p className="truncate text-[12.5px] font-semibold text-(--nv-text-3)">
              {c.brand}
              {c.type && ` · ${typeTitle(c.type)}`}
            </p>
            <h2 className="mt-0.5 text-[18px] leading-snug font-bold tracking-[-0.01em]">{c.name}</h2>
            <Pay campaign={c} className="mt-1" />
          </div>
        </div>

        <div className="mt-3 flex flex-wrap items-center gap-2">
          {c.platforms.map((p) => (
            <span key={p} className="flex items-center gap-1.5 rounded-full bg-(--nv-fill) py-1 pr-2.5 pl-1 text-[12px] font-semibold">
              <AppIcon id={p} size={18} />
              {labelOf(PLATFORMS, p)}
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
              <button type="button" onClick={() => setOpen((v) => !v)} className="mt-1 cursor-pointer text-[13px] font-semibold text-[#0076E8] dark:text-[#60B5FF]">
                {open ? "Ver menos" : "Ver briefing"}
              </button>
            )}
          </div>
        )}

        {error && (
          <div className="mt-3">
            <Notice>{error}</Notice>
          </div>
        )}

        <div className="mt-4 flex justify-end">
          {applied ? (
            <span className="inline-flex h-11 items-center gap-1.5 rounded-full bg-[#34C759]/12 px-4 text-[14px] font-bold text-[#1a7f37] dark:text-[#5fd17a]">
              <HugeiconsIcon icon={CheckmarkCircle02Icon} size={18} strokeWidth={2.2} />
              Candidatura enviada
            </span>
          ) : (
            <button type="button" onClick={apply} disabled={busy} className="nuvi-btn sq !h-11 !px-6 !text-[14.5px]">
              {busy ? "A enviar…" : "Candidatar-me"}
            </button>
          )}
        </div>
      </div>
    </article>
  );
}
