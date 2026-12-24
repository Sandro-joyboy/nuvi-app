"use client";

import { useId, useState, type ReactNode } from "react";
import { HugeiconsIcon } from "@hugeicons/react";
import {
  ArrowDown01Icon,
  Calendar03Icon,
  File01Icon,
  PencilEdit02Icon,
  UserGroupIcon,
  Video01Icon,
  Wallet02Icon,
} from "@hugeicons/core-free-icons";
import { Cover, IconTile, cardCls, type Icon } from "./fields";
import {
  DESTINATIONS,
  DURATIONS,
  PAY_CYCLES,
  PLATFORMS,
  PRODUCT_ACCESS,
  RIGHTS,
  creatorPublishes,
  fmtDate,
  fmtKz,
  fmtNum,
  labelOf,
  needsPlace,
  payHeadline,
  payTitle,
  plural,
  regionsText,
  stepValid,
  typeTitle,
  videosOf,
  wordCount,
  type CampaignForm,
} from "./campaigns";
import { Budget, followersText } from "./steps";

/** Quinto passo: o essencial à vista e os detalhes a um toque. */
export default function Review({ form: f, minDate, onEdit }: { form: CampaignForm; minDate: string; onEdit: (step: number) => void }) {
  const publishes = creatorPublishes(f.type);
  const pay = payHeadline(f);
  const dest = DESTINATIONS.find((d) => d.id === f.destination);
  const networks = f.platforms.filter((p) => f.posts[p] > 0);

  const facts: [Icon, string, string][] = [
    [Video01Icon, "Vídeos", `${videosOf(f)} por criador`],
    [UserGroupIcon, "Criadores", String(f.creators)],
    [Wallet02Icon, "Pagamento", payTitle(f.payModel)],
    [Calendar03Icon, "Datas", `${fmtDate(f.startsOn)} – ${f.ongoing ? "contínua" : fmtDate(f.endsOn)}`],
  ];

  const requirements: [string, string][] = [
    ["Vídeos", networks.map((p) => `${f.posts[p]} ${labelOf(PLATFORMS, p)}`).join(", ")],
    ["Língua", f.languages.join(", ")],
    ["Duração", labelOf(DURATIONS, f.duration)],
    ["Onde", f.nationwide ? "Todo o país" : f.provinces.join(", ")],
    ["Produto", f.access === "nenhum" ? "" : labelOf(PRODUCT_ACCESS, f.access)],
    ["Local", needsPlace(f) ? f.accessPlace : ""],
    ["Seguidores", publishes ? followersText(f.minFollowers) : ""],
    ["Aprovar antes de publicar", publishes && f.approveFirst ? "Sim" : ""],
    ["Identificar com #pub", publishes && f.adLabel ? "Sim" : ""],
    ["Uso em anúncios", f.rights === "redes" ? "" : labelOf(RIGHTS, f.rights)],
  ];

  const payment: [string, string][] = [
    ["Valor", `${pay.value} ${pay.unit}`],
    ["Limite por vídeo", f.payModel === "views" || f.payModel === "misto" ? fmtKz(f.viewsCap) : ""],
    ["Bónus", publishes && f.bonusOn ? `${fmtKz(f.bonusAmount)} às ${fmtNum(f.bonusViews)} views` : ""],
    ["Transporte e dados", f.allowanceOn ? `${fmtKz(f.allowance)} por criador` : ""],
    ["Quando pagas", labelOf(PAY_CYCLES, f.payCycle)],
  ];

  return (
    <>
      <section aria-label="Resumo" className={`overflow-hidden ${cardCls}`}>
        <Cover form={f} className="aspect-[5/2] w-full" />
        <div className="p-4 sm:p-5">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="truncate text-[13px] text-(--nv-text-3)">
                {f.brand.trim()} · {typeTitle(f.type)}
              </p>
              <h2 className="text-[22px] leading-tight font-bold tracking-[-0.025em] break-words">{f.name.trim()}</h2>
            </div>
            <EditButton label="campanha" onClick={() => onEdit(0)} />
          </div>
          {!stepValid(0, f, minDate) && <Missing />}
          <dl className="mt-4 grid grid-cols-1 gap-3.5 sm:grid-cols-2">
            {facts.map(([icon, k, v]) => (
              <div key={k} className="flex min-w-0 items-center gap-3">
                <IconTile icon={icon} />
                <div className="flex min-w-0 flex-col">
                  <dt className="text-[12.5px] text-(--nv-text-3)">{k}</dt>
                  <dd className="text-[14px] font-semibold">{v}</dd>
                </div>
              </div>
            ))}
          </dl>
        </div>
      </section>

      <div className={`divide-y divide-(--nv-line) px-4 sm:px-5 ${cardCls}`}>
        <Row
          icon={Video01Icon}
          title="Requisitos"
          summary={`${networks.map((p) => labelOf(PLATFORMS, p)).join(", ")} · ${regionsText(f)}`}
          valid={stepValid(1, f, minDate)}
          onEdit={() => onEdit(1)}
        >
          <Details rows={requirements} />
        </Row>
        <Row
          icon={Wallet02Icon}
          title="Pagamento"
          summary={`${pay.value} ${pay.unit}`}
          valid={stepValid(2, f, minDate)}
          onEdit={() => onEdit(2)}
        >
          <Details rows={payment} />
        </Row>
        <Row
          icon={File01Icon}
          title="Briefing"
          summary={plural(wordCount(f.message), "palavra", "palavras")}
          valid={stepValid(3, f, minDate)}
          onEdit={() => onEdit(3)}
        >
          <p className="text-[14px] leading-relaxed break-words whitespace-pre-line text-(--nv-text-2)">{f.message.trim()}</p>
          {dest?.field && (
            <div className="mt-3.5">
              <Details rows={[[`Levar para: ${dest.label}`, f.destinationValue]]} />
            </div>
          )}
          {f.examples.length > 0 && (
            <div className="mt-3.5">
              <Details rows={[["Vídeos de exemplo", f.examples.map((u) => u.replace(/^https:\/\//, "")).join("\n")]]} />
            </div>
          )}
        </Row>
      </div>

      <Budget form={f} />
    </>
  );
}

function EditButton({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={`Editar ${label.toLowerCase()}`}
      title="Editar"
      className="flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-full bg-(--nv-fill) text-(--nv-text-2) transition-colors hover:text-(--nv-text)"
    >
      <HugeiconsIcon icon={PencilEdit02Icon} size={16} strokeWidth={2} />
    </button>
  );
}

const Missing = () => <p className="text-[12.5px] font-semibold text-[#FF3B30]">Falta completar</p>;

function Row({
  icon,
  title,
  summary,
  valid,
  onEdit,
  children,
}: {
  icon: Icon;
  title: string;
  summary: string;
  valid: boolean;
  onEdit: () => void;
  children: ReactNode;
}) {
  const id = useId();
  const [open, setOpen] = useState(false);
  return (
    <section aria-label={title} className="py-3.5">
      <div className="flex items-center gap-2">
        <button
          type="button"
          aria-expanded={open}
          aria-controls={id}
          onClick={() => setOpen(!open)}
          className="flex min-w-0 flex-1 cursor-pointer items-center gap-3.5 rounded-[14px] text-left"
        >
          <IconTile icon={icon} />
          <span className="min-w-0 flex-1">
            <span className="block text-[14.5px] font-semibold">{title}</span>
            {valid ? <span className="block truncate text-[12.5px] text-(--nv-text-3)">{summary}</span> : <Missing />}
          </span>
          <HugeiconsIcon
            icon={ArrowDown01Icon}
            size={18}
            strokeWidth={2}
            className={`shrink-0 text-(--nv-text-3) transition-transform motion-reduce:transition-none ${open ? "rotate-180" : ""}`}
          />
        </button>
        <EditButton label={title} onClick={onEdit} />
      </div>
      {open && (
        <div id={id} className="nuvi-step pt-4 pb-1 sm:pl-[54px]">
          {children}
        </div>
      )}
    </section>
  );
}

function Details({ rows }: { rows: [string, string][] }) {
  return (
    <dl className="grid grid-cols-1 gap-x-6 gap-y-3 sm:grid-cols-2">
      {rows
        .filter(([, v]) => v.trim())
        .map(([k, v]) => (
          <div key={k} className="min-w-0">
            <dt className="text-[12.5px] text-(--nv-text-3)">{k}</dt>
            <dd className="text-[14px] font-medium break-words whitespace-pre-line">{v}</dd>
          </div>
        ))}
    </dl>
  );
}
