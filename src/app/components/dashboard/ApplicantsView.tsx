"use client";

import { useState } from "react";
import { HugeiconsIcon } from "@hugeicons/react";
import {
  ArrowTurnBackwardIcon,
  BubbleChatIcon,
  CancelCircleIcon,
  Download04Icon,
  FilterHorizontalIcon,
  MoreHorizontalIcon,
  SparklesIcon,
  Tick02Icon,
  UserIcon,
} from "@hugeicons/core-free-icons";
import AppIcon from "@/app/components/AppIcon";
import { PLATFORMS, type PlatformId } from "@/app/components/campaigns/campaigns";
import CreatorProfileSheet from "./CreatorProfileSheet";
import { useDashboard } from "./dashboard-context";
import { applicants, fmtDay, fmtShortDay, useList, type Applicant, type ApplicantStatus, type Fit } from "./inbox";
import { decideApplicants } from "@/app/components/sync/live";
import { requirePlan } from "./plan-gate";
import { ALL, CampaignSelect, InboxEmpty, Page, PersonAvatar, Toolbar, platformName, searchText } from "./inbox-ui";
import { FilterGroup, Popover, SearchBox, SelectionBar, Tabs, downloadCsv, norm, solidCard, toolBtn, useSelection } from "./toolbar";

const FITS: { id: Fit; label: string }[] = [
  { id: "otimo", label: "Ótimos" },
  { id: "bom", label: "Bons" },
  { id: "razoavel", label: "Razoáveis" },
];

const STATUSES: { id: ApplicantStatus; label: string }[] = [
  { id: "pendente", label: "Por decidir" },
  { id: "aceite", label: "Aceites" },
  { id: "recusado", label: "Recusados" },
];

const STATUS_LABEL: Record<ApplicantStatus, string> = { pendente: "Por decidir", aceite: "Aceite", recusado: "Recusado" };
const FIT_LABEL: Record<Fit, string> = { otimo: "Ótimo", bom: "Bom", razoavel: "Razoável" };

/** Voltar atrás nunca pede plano. */
const decide = (ids: string[], status: ApplicantStatus) =>
  status === "pendente" ? decideApplicants(ids, status) : requirePlan(() => decideApplicants(ids, status));

/** Página /painel/candidatos. */
export default function ApplicantsView() {
  const all = useList(applicants);
  const [fit, setFit] = useState<Fit | "todos">("todos");
  const [query, setQuery] = useState("");
  const [campaign, setCampaign] = useState<string>(ALL);
  const [platform, setPlatform] = useState<PlatformId | null>(null);
  const [status, setStatus] = useState<ApplicantStatus | null>(null);
  const [profileId, setProfileId] = useState<string | null>(null);
  // Lido da lista: a decisão tomada na folha aparece logo nos botões dela.
  const profile = all.find((a) => a.id === profileId) ?? null;

  const q = norm(query.trim());
  // Os números dos separadores seguem a pesquisa e os filtros.
  const matching = all.filter(
    (a) =>
      (campaign === ALL || a.campaign.id === campaign) &&
      (!platform || a.platforms.includes(platform)) &&
      (!status || a.status === status) &&
      (!q || norm(searchText(a.creator, a.location)).includes(q)),
  );
  const shown = matching.filter((a) => fit === "todos" || a.fit === fit);
  const selection = useSelection(shown.map((a) => a.id));
  const { picked } = selection;
  // As decisões em grupo só mudam quem ainda está por decidir.
  const pending = shown.filter((a) => a.status === "pendente" && picked.includes(a.id)).map((a) => a.id);

  const decidePicked = (s: ApplicantStatus) => {
    requirePlan(() => {
      decideApplicants(pending, s);
      selection.clear();
    });
  };

  const exportCsv = () => {
    const rows = picked.length > 0 ? shown.filter((a) => picked.includes(a.id)) : shown;
    downloadCsv("nuvi-candidatos.csv", [
      ["Criador", "Utilizador", "Campanha", "Data", "Local", "Redes", "Compatibilidade", "Estado"],
      ...rows.map((a) => [
        a.creator.name,
        `@${a.creator.handle}`,
        a.campaign.name,
        fmtDay(a.appliedAt),
        a.location,
        a.platforms.map(platformName).join(" / "),
        FIT_LABEL[a.fit],
        STATUS_LABEL[a.status],
      ]),
    ]);
  };

  return (
    <Page>
      <Toolbar>
        <div className="flex max-w-full min-w-0 flex-wrap items-center gap-2">
          <Tabs
            label="Compatibilidade"
            value={fit}
            onChange={setFit}
            options={[{ id: "todos", label: "Todos" }, ...FITS.map((f) => ({ ...f, count: matching.filter((a) => a.fit === f.id).length }))]}
          />
          <button type="button" onClick={exportCsv} disabled={shown.length === 0} className={toolBtn}>
            <HugeiconsIcon icon={Download04Icon} size={16} strokeWidth={2} />
            {picked.length > 0 ? `Exportar (${picked.length})` : "Exportar CSV"}
          </button>
        </div>
        <div className="relative flex w-full flex-wrap items-center gap-2 sm:static sm:w-auto">
          <SearchBox label="Pesquisar candidatos" value={query} onChange={setQuery} />
          <CampaignSelect value={campaign} onChange={setCampaign} />
          <Popover label="Filtros" icon={FilterHorizontalIcon} count={Number(!!platform) + Number(!!status)}>
            <FilterGroup label="Rede social" options={PLATFORMS} value={platform} onChange={setPlatform} />
            <FilterGroup label="Estado" options={STATUSES} value={status} onChange={setStatus} />
          </Popover>
        </div>
      </Toolbar>

      <SelectionBar count={picked.length} onClear={selection.clear}>
        <button type="button" disabled={pending.length === 0} onClick={() => decidePicked("recusado")} className={`${toolBtn} !h-9`}>
          Recusar
        </button>
        <button
          type="button"
          disabled={pending.length === 0}
          onClick={() => decidePicked("aceite")}
          className="nuvi-btn-sm sq !h-9 !px-4 !text-[13px]"
        >
          Aceitar
        </button>
      </SelectionBar>

      {shown.length > 0 ? (
        <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
          {shown.map((a) => (
            <ApplicantCard
              key={a.id}
              applicant={a}
              selected={picked.includes(a.id)}
              onSelect={() => selection.toggle(a.id)}
              onOpen={() => setProfileId(a.id)}
            />
          ))}
        </ul>
      ) : (
        <section aria-label="Candidatos" className="lg-surface sq flex min-h-[420px] flex-col rounded-[28px]">
          <InboxEmpty
            icon="profile"
            title="Sem candidatos ainda"
            body="Os criadores que se candidatarem às tuas campanhas aparecem aqui."
            filtered={all.length > 0}
          />
        </section>
      )}

      {profile && (
        <CreatorProfileSheet
          handle={profile.creator.handle}
          onClose={() => setProfileId(null)}
          actions={() => <ProfileDecision applicant={profile} />}
        />
      )}
    </Page>
  );
}

/** Os botões de decisão dentro do perfil, para a candidatura de onde ele abriu. */
function ProfileDecision({ applicant: a }: { applicant: Applicant }) {
  if (a.status !== "pendente")
    return (
      <>
        <span className={`text-[13px] font-semibold ${a.status === "aceite" ? "text-[#1B7F3A] dark:text-[#34C759]" : "text-(--nv-text-2)"}`}>
          {STATUS_LABEL[a.status]} em {a.campaign.name}
        </span>
        <button
          type="button"
          onClick={() => decide([a.id], "pendente")}
          className="lg-control sq h-11 cursor-pointer rounded-full px-4 text-[14px] font-semibold"
        >
          Voltar a decidir
        </button>
      </>
    );
  return (
    <>
      <button
        type="button"
        onClick={() => decide([a.id], "recusado")}
        className={`lg-control sq h-11 cursor-pointer rounded-full px-4 text-[14px] font-semibold ${decisionText}`}
      >
        Recusar
      </button>
      <button type="button" onClick={() => decide([a.id], "aceite")} className="nuvi-btn-sm sq !h-11 !px-5 !text-[14px]">
        <HugeiconsIcon icon={Tick02Icon} size={16} strokeWidth={2.4} />
        Aceitar
      </button>
    </>
  );
}

function ApplicantCard({
  applicant: a,
  selected,
  onSelect,
  onOpen,
}: {
  applicant: Applicant;
  selected: boolean;
  onSelect: () => void;
  onOpen: () => void;
}) {
  const { openCompose } = useDashboard();
  const { name } = a.creator;
  const item = "flex w-full cursor-pointer items-center gap-2.5 rounded-[12px] px-2.5 py-2 text-left text-[13.5px] font-medium hover:bg-(--nv-fill)";

  return (
    <li className={`relative p-2 pb-3 ${solidCard} ${selected ? "!shadow-[0_0_0_2px_#4EA7EB]" : ""}`}>
      <button
        type="button"
        tabIndex={-1}
        aria-hidden
        onClick={onOpen}
        className="grid h-[164px] w-full cursor-pointer grid-cols-3 gap-0.5 overflow-hidden rounded-[16px]"
      >
        {[0, 1, 2].map((i) => (
          <span key={i} className="overflow-hidden bg-(--nv-tile)">
            {a.samples[i] && (
              // eslint-disable-next-line @next/next/no-img-element -- a origem das imagens ainda não está definida
              <img src={a.samples[i]} alt="" loading="lazy" className="h-full w-full object-cover" />
            )}
          </span>
        ))}
      </button>
      <label className="absolute top-2 right-2 flex h-10 w-10 cursor-pointer items-center justify-center">
        <input type="checkbox" aria-label={`Selecionar ${name}`} checked={selected} onChange={onSelect} className="nuvi-check" />
      </label>

      <div className="relative -mt-6 flex items-end gap-2.5 px-1.5">
        <span className="relative z-10 shrink-0">
          <PersonAvatar person={a.creator} size={48} className="border-[2.5px] border-(--nv-solid)" />
          <span className="absolute -right-2 -bottom-0.5 flex gap-0.5">
            {a.platforms.slice(0, 2).map((p) => (
              <AppIcon key={p} id={p} size={16} className="ring-1 ring-(--nv-solid)" />
            ))}
          </span>
          <span className="sr-only">Redes: {a.platforms.map(platformName).join(", ")}</span>
        </span>
        {a.newSince && (
          <div className="sq min-w-0 flex-1 rounded-[13px] bg-[#F1EAFE] px-2.5 py-1.5 dark:bg-[#2A1D38]">
            <p className="flex items-center gap-1 text-[11.5px] leading-tight font-semibold text-[#6D28D9] dark:text-[#D8B4FE]">
              <HugeiconsIcon icon={SparklesIcon} size={12} strokeWidth={2.2} />
              Novo na Nuvi
            </p>
            <p className="mt-0.5 truncate text-[11px] text-(--nv-text-2)">Entrou a {fmtShortDay(a.newSince)}</p>
          </div>
        )}
      </div>

      <div className="mt-2.5 px-1.5">
        <div className="flex items-baseline justify-between gap-2">
          <h2 className="min-w-0 truncate text-[14.5px] font-bold tracking-[-0.015em]">
            <button type="button" onClick={onOpen} className="cursor-pointer truncate text-left hover:underline">
              {name}
            </button>
          </h2>
          <span className="shrink-0 text-[12px] text-(--nv-text-3)">{fmtShortDay(a.appliedAt)}</span>
        </div>
        <p className="truncate text-[12.5px] text-(--nv-text-3)">{a.location}</p>
      </div>

      <div className="relative mt-3 flex items-center gap-2 px-1.5">
        {a.status === "pendente" ? (
          <button
            type="button"
            onClick={() => decide([a.id], "aceite")}
            aria-label={`Aceitar ${name}`}
            className="nuvi-btn-sm sq !h-10 flex-1 !text-[13.5px]"
          >
            <HugeiconsIcon icon={Tick02Icon} size={16} strokeWidth={2.4} />
            Aceitar
          </button>
        ) : (
          <p
            className={`flex h-10 flex-1 items-center justify-center gap-1.5 rounded-full text-[13.5px] font-semibold ${
              a.status === "aceite" ? "bg-(--nv-success-soft) text-[#1B7F3A] dark:text-[#34C759]" : "bg-(--nv-fill) text-(--nv-text-2)"
            }`}
          >
            <HugeiconsIcon icon={a.status === "aceite" ? Tick02Icon : CancelCircleIcon} size={16} strokeWidth={2} />
            {STATUS_LABEL[a.status]}
          </p>
        )}
        <Popover label={`Mais opções para ${name}`} icon={MoreHorizontalIcon} iconOnly>
          {(close) => (
            <>
              <button
                type="button"
                className={item}
                onClick={() => {
                  close();
                  onOpen();
                }}
              >
                <HugeiconsIcon icon={UserIcon} size={17} strokeWidth={1.8} />
                Ver perfil e portfólio
              </button>
              <button
                type="button"
                className={item}
                onClick={() => {
                  close();
                  openCompose({ name, handle: a.creator.handle });
                }}
              >
                <HugeiconsIcon icon={BubbleChatIcon} size={17} strokeWidth={1.8} />
                Nova mensagem
              </button>
              <button
                type="button"
                className={`${item} ${a.status === "pendente" ? decisionText : ""}`}
                onClick={() => {
                  close();
                  decide([a.id], a.status === "pendente" ? "recusado" : "pendente");
                }}
              >
                <HugeiconsIcon icon={a.status === "pendente" ? CancelCircleIcon : ArrowTurnBackwardIcon} size={17} strokeWidth={1.8} />
                {a.status === "pendente" ? "Recusar" : "Voltar a decidir"}
              </button>
            </>
          )}
        </Popover>
      </div>
    </li>
  );
}

const decisionText = "text-[#D70015] dark:text-[#FF6961]";
