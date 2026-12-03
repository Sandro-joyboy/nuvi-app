"use client";

import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { HugeiconsIcon } from "@hugeicons/react";
import {
  Add01Icon,
  ArrowRight01Icon,
  Bookmark01Icon,
  Archive02Icon,
  Cancel01Icon,
  Delete02Icon,
  GridViewIcon,
  LayoutListIcon,
  Search01Icon,
  SparklesIcon,
} from "@hugeicons/core-free-icons";
import CampaignCreatedModal from "@/app/components/campaigns/CampaignCreatedModal";
import { Cover } from "@/app/components/campaigns/fields";
import ConfirmDialog from "@/app/components/campaigns/ConfirmDialog";
import { toast } from "@/app/components/feedback";
import {
  STEPS,
  TEMPLATES,
  budgetOf,
  clearDraft,
  deleteCampaign,
  fmtDate,
  fmtKz,
  plural,
  typeTitle,
  updateCampaign,
  useCampaigns,
  useDraft,
  videosOf,
  type CampaignForm,
  type SavedCampaign,
} from "@/app/components/campaigns/campaigns";
import GlassIcon from "./GlassIcon";
import { NAV_ITEMS, hrefOf } from "./Sidebar";
import { Card } from "./ui";

type StatusFilter = "ativas" | "arquivadas" | "rascunhos";
type ViewMode = "grid" | "list";

// Pela ordem do menu. Cada uma abre a sua página.
const SECTIONS = ["campanhas", "candidatos", "pedidos", "entregas"] as const;

/** Pesquisa sem acentos nem maiúsculas. */
const norm = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

const cardBtn =
  "lg-control sq inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-full px-3.5 text-[13px] font-semibold text-(--nv-text)";

/** Página /painel/campanhas. */
export default function CampaignsView() {
  // O Next guarda o estado das páginas visitadas. Sem isto, depois de criar uma campanha
  // a página podia reabrir em "Rascunhos" e a campanha nova não se via.
  const { bfcacheId } = useRouter();
  return (
    <>
      <CampaignsBody key={bfcacheId} />
      {/* Lê o URL, por isso fica no seu próprio Suspense: o resto da página continua pré-renderizado */}
      <Suspense fallback={null}>
        <CampaignCreatedModal />
      </Suspense>
    </>
  );
}

function CampaignsBody() {
  const [pickedStatus, setStatus] = useState<StatusFilter | null>(null);
  const [viewMode, setViewMode] = useState<ViewMode>("grid");
  const [query, setQuery] = useState("");
  const [templatesOpen, setTemplatesOpen] = useState(false);
  const [deletingDraft, setDeletingDraft] = useState(false);
  const [deleting, setDeleting] = useState<SavedCampaign | null>(null);
  const [deleteFailed, setDeleteFailed] = useState(false);
  const campaigns = useCampaigns();
  const draft = useDraft();
  // Se só houver um rascunho (ex.: depois do primeiro acesso), mostra-o logo.
  const status = pickedStatus ?? (draft && campaigns.length === 0 ? "rascunhos" : "ativas");

  const q = norm(query.trim());
  const matches = (f: CampaignForm) => !q || norm(`${f.name} ${f.brand} ${f.message}`).includes(q);
  const saved = campaigns.filter((c) => c.archived === (status === "arquivadas"));
  const shown = status === "rascunhos" ? [] : saved.filter((c) => matches(c.form));
  const shownDraft = status === "rascunhos" && draft && matches(draft.form) ? draft : null;
  // Há campanhas neste separador, mas a pesquisa não encontrou nenhuma.
  const noMatch = !!q && (status === "rascunhos" ? !!draft && !shownDraft : saved.length > 0 && shown.length === 0);
  const counts = {
    ativas: campaigns.filter((c) => !c.archived).length,
    arquivadas: campaigns.filter((c) => c.archived).length,
    rascunhos: draft ? 1 : 0,
  };

  useEffect(() => {
    if (!templatesOpen) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setTemplatesOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [templatesOpen]);

  return (
    <div className="mx-auto flex w-full max-w-[1360px] flex-col gap-5">
      {/* Barra superior em vidro líquido */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <nav
          aria-label="Secções de campanhas"
          className="sq inline-flex max-w-full overflow-x-auto rounded-full bg-(--nv-fill) p-[3px] [scrollbar-width:none]"
        >
          {SECTIONS.map((key) => {
            const current = key === "campanhas";
            return (
              <Link
                key={key}
                href={hrefOf(key)}
                aria-current={current ? "page" : undefined}
                className={`flex h-9 shrink-0 items-center rounded-full px-4 text-[13.5px] font-semibold whitespace-nowrap transition-colors ${
                  current ? "lg-control text-(--nv-text)" : "text-(--nv-text-2) hover:text-(--nv-text)"
                }`}
              >
                {NAV_ITEMS.find((i) => i.key === key)?.label}
              </Link>
            );
          })}
        </nav>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setTemplatesOpen(true)}
            className="lg-control sq inline-flex h-10 cursor-pointer items-center gap-1.5 rounded-full px-4 text-[13.5px] font-semibold text-(--nv-text)"
          >
            <HugeiconsIcon icon={Bookmark01Icon} size={15} strokeWidth={2} className="text-[#4EA7EB]" />
            Modelos
          </button>
          <Link href="/campanhas/nova" className="nuvi-btn-sm sq !h-10 !px-5">
            <HugeiconsIcon icon={Add01Icon} size={16} strokeWidth={2.4} />
            Nova campanha
          </Link>
        </div>
      </div>

          {/* Filtros de estado + pesquisa + grelha/lista */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-1.5" role="radiogroup" aria-label="Estado das campanhas">
              {(
                [
                  { id: "ativas", label: "Ativas" },
                  { id: "arquivadas", label: "Arquivadas" },
                  { id: "rascunhos", label: "Rascunhos" },
                ] as const
              ).map((s) => {
                const sel = status === s.id;
                return (
                  <button
                    key={s.id}
                    type="button"
                    role="radio"
                    aria-checked={sel}
                    onClick={() => setStatus(s.id)}
                    className={`sq inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-full px-3.5 text-[13px] font-semibold transition-all ${
                      sel
                        ? "bg-(--nv-accent-soft) text-[#0076E8] dark:text-[#60B5FF]"
                        : "text-(--nv-text-3) hover:bg-(--nv-fill) hover:text-(--nv-text)"
                    }`}
                  >
                    {s.label}
                    {counts[s.id] > 0 && <span className="text-[12px] opacity-70 tabular-nums">{counts[s.id]}</span>}
                  </button>
                );
              })}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <label className="lg-control sq flex h-9 w-full items-center gap-2 rounded-full px-3.5 sm:w-56">
                <HugeiconsIcon icon={Search01Icon} size={15} strokeWidth={2} className="shrink-0 text-(--nv-text-3)" />
                <span className="sr-only">Pesquisar campanhas</span>
                <input
                  type="search"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Pesquisar"
                  className="w-full min-w-0 bg-transparent text-[13.5px] text-(--nv-text) outline-none placeholder:text-(--nv-text-3) [&::-webkit-search-cancel-button]:hidden"
                />
              </label>

              <div className="sq inline-flex rounded-full bg-(--nv-fill) p-[3px]">
                <button
                  type="button"
                  onClick={() => setViewMode("grid")}
                  aria-label="Vista em grelha"
                  aria-pressed={viewMode === "grid"}
                  className={`flex h-7 w-7 cursor-pointer items-center justify-center rounded-full transition-all ${
                    viewMode === "grid" ? "lg-control text-(--nv-text)" : "text-(--nv-text-3) hover:text-(--nv-text)"
                  }`}
                >
                  <HugeiconsIcon icon={GridViewIcon} size={14} strokeWidth={2} />
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode("list")}
                  aria-label="Vista em lista"
                  aria-pressed={viewMode === "list"}
                  className={`flex h-7 w-7 cursor-pointer items-center justify-center rounded-full transition-all ${
                    viewMode === "list" ? "lg-control text-(--nv-text)" : "text-(--nv-text-3) hover:text-(--nv-text)"
                  }`}
                >
                  <HugeiconsIcon icon={LayoutListIcon} size={14} strokeWidth={2} />
                </button>
              </div>
            </div>
          </div>

          {shown.length > 0 || shownDraft ? (
            <ul className={viewMode === "grid" ? "grid grid-cols-1 gap-4 md:grid-cols-2 2xl:grid-cols-3" : "flex flex-col gap-3"}>
              {shownDraft && (
                <CampaignItem
                  form={shownDraft.form}
                  list={viewMode === "list"}
                  note={`Parou em ${STEPS[shownDraft.step]}`}
                >
                  <Link href="/campanhas/nova" className="nuvi-btn-sm sq !h-9 !px-4 !text-[13px]">
                    Continuar
                  </Link>
                  <button type="button" onClick={() => setDeletingDraft(true)} className={cardBtn}>
                    <HugeiconsIcon icon={Delete02Icon} size={15} strokeWidth={2} />
                    Apagar
                  </button>
                </CampaignItem>
              )}
              {shown.map((c) => (
                <CampaignItem
                  key={c.id}
                  form={c.form}
                  list={viewMode === "list"}
                  note={c.form.ongoing ? "Contínua" : `Até ${fmtDate(c.form.endsOn)}`}
                >
                  <Link href={`/campanhas/nova?editar=${encodeURIComponent(c.id)}`} className={cardBtn}>
                    Ver e editar
                  </Link>
                  <button
                    type="button"
                    onClick={() => {
                      updateCampaign(c.id, { archived: !c.archived });
                      toast(c.archived ? "Campanha reativada" : "Campanha arquivada. Encontras em Arquivadas.");
                    }}
                    className={cardBtn}
                  >
                    <HugeiconsIcon icon={Archive02Icon} size={15} strokeWidth={2} />
                    {c.archived ? "Reativar" : "Arquivar"}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setDeleteFailed(false);
                      setDeleting(c);
                    }}
                    aria-haspopup="dialog"
                    aria-label={`Eliminar ${c.form.name.trim() || "campanha sem nome"}`}
                    title="Eliminar"
                    className={`${cardBtn} ml-auto w-9 justify-center !px-0 hover:!text-[#D70015] dark:hover:!text-[#FF6961]`}
                  >
                    <HugeiconsIcon icon={Delete02Icon} size={16} strokeWidth={2} />
                  </button>
                </CampaignItem>
              ))}
            </ul>
          ) : (
            <Card className="flex min-h-[420px] flex-col items-center justify-center text-center">
            <GlassIcon name={noMatch ? "discovery" : status === "ativas" ? "video" : status === "arquivadas" ? "bag" : "clock"} />
            <h2 className="mt-5 text-[20px] font-bold tracking-[-0.025em] text-(--nv-text)">
              {noMatch
                ? "Nenhuma campanha encontrada"
                : status === "ativas"
                ? "Sem campanhas ativas"
                : status === "arquivadas"
                  ? "Sem campanhas arquivadas"
                  : "Sem rascunhos guardados"}
            </h2>
            <p className="mt-1.5 max-w-[340px] text-[13.5px] leading-relaxed text-(--nv-text-3)">
              {noMatch
                ? "Tenta outro nome ou marca."
                : status === "ativas"
                ? "Lança a tua primeira campanha para começar a receber vídeos de criadores."
                : status === "arquivadas"
                  ? "Campanhas concluídas ou pausadas ficam guardadas aqui."
                  : "Se saíres a meio da criação de uma campanha, ela fica guardada aqui."}
            </p>
            {status === "ativas" && !noMatch && (
              <Link href="/campanhas/nova" className="nuvi-btn-sm sq mt-6 !h-11 !px-6">
                <HugeiconsIcon icon={Add01Icon} size={16} strokeWidth={2.4} />
                Criar campanha
              </Link>
            )}
          </Card>
          )}

      {deleting && (
        <ConfirmDialog
          title="Eliminar esta campanha?"
          body={`Tens a certeza de que queres eliminar “${deleting.form.name.trim() || "Campanha sem nome"}”? Não dá para recuperar.`}
          error={deleteFailed ? "O browser não deixou eliminar. Tenta de novo." : undefined}
          confirmLabel="Eliminar"
          onClose={() => setDeleting(null)}
          onConfirm={() => {
            if (deleteCampaign(deleting.id)) setDeleting(null);
            else setDeleteFailed(true);
          }}
        />
      )}

      {deletingDraft && (
        <ConfirmDialog
          title="Apagar o rascunho?"
          body="Tudo o que escreveste nesta campanha é apagado e não dá para recuperar."
          confirmLabel="Apagar"
          onClose={() => setDeletingDraft(false)}
          onConfirm={() => {
            clearDraft();
            setDeletingDraft(false);
          }}
        />
      )}

      {/* Modal de Modelos */}
      {templatesOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Modelos de campanha"
          onClick={() => setTemplatesOpen(false)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-(--nv-scrim) p-4 backdrop-blur-md"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="nuvi-pop nuvi-modal-card sq !max-w-[520px] !items-stretch !rounded-[32px] !p-7 !text-left"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="text-[20px] font-bold tracking-[-0.022em] text-(--nv-text)">Modelos prontos</h2>
                <p className="mt-0.5 text-[13px] text-(--nv-text-3)">Começa com uma estrutura já afinada.</p>
              </div>
              <button
                type="button"
                onClick={() => setTemplatesOpen(false)}
                aria-label="Fechar"
                className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full text-(--nv-text-3) hover:bg-(--nv-fill) hover:text-(--nv-text)"
              >
                <HugeiconsIcon icon={Cancel01Icon} size={17} strokeWidth={2} />
              </button>
            </div>

            <div className="mt-5 flex flex-col gap-2.5">
              {TEMPLATES.map((tpl) => (
                <Link
                  key={tpl.id}
                  href={`/campanhas/nova?modelo=${tpl.id}`}
                  onClick={() => setTemplatesOpen(false)}
                  className="sq group flex items-start justify-between gap-4 rounded-[20px] border border-(--nv-line) bg-(--nv-solid) p-4 transition-all hover:border-[#4EA7EB]"
                >
                  <div>
                    <span className="inline-flex items-center gap-1 text-[11.5px] font-semibold text-[#4EA7EB]">
                      <HugeiconsIcon icon={SparklesIcon} size={12} strokeWidth={2.2} />
                      {tpl.tag}
                    </span>
                    <p className="mt-1 text-[15px] font-bold text-(--nv-text)">{tpl.title}</p>
                    <p className="mt-0.5 text-[13px] leading-snug text-(--nv-text-3)">{tpl.desc}</p>
                  </div>
                  <HugeiconsIcon
                    icon={ArrowRight01Icon}
                    size={18}
                    strokeWidth={2}
                    className="mt-1 shrink-0 text-(--nv-text-3) transition-transform group-hover:translate-x-0.5 group-hover:text-[#4EA7EB]"
                  />
                </Link>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function CampaignItem({
  form: f,
  note,
  list,
  children,
}: {
  form: CampaignForm;
  note: string;
  list: boolean;
  children: React.ReactNode;
}) {
  const { total } = budgetOf(f);
  return (
    <li
      className={`lg-surface sq flex min-w-0 overflow-hidden rounded-[24px] ${
        list ? "flex-col sm:flex-row sm:items-center sm:pl-3" : "flex-col"
      }`}
    >
      <Cover
        form={f}
        className={list ? "aspect-[5/2] w-full shrink-0 sm:aspect-square sm:w-[76px] sm:rounded-[16px]" : "aspect-[5/2] w-full shrink-0"}
      />
      <div
        className={`flex min-w-0 flex-1 gap-4 p-5 ${
          list ? "flex-col md:flex-row md:items-center md:justify-between" : "flex-col"
        }`}
      >
        <div className="min-w-0 flex-1">
          <p className="truncate text-[12.5px] font-medium text-[#0076E8] dark:text-[#60B5FF]">
            {typeTitle(f.type) || "Tipo por escolher"}
          </p>
          <h2 className="mt-0.5 truncate text-[17px] font-bold tracking-[-0.02em]">{f.name.trim() || "Campanha sem nome"}</h2>
          <p className="mt-1 text-[13px] text-(--nv-text-3)">
            {plural(f.creators, "criador", "criadores")} · {plural(videosOf(f), "vídeo", "vídeos")} cada · {note}
          </p>
        </div>
        <p className={list ? "md:text-right" : ""}>
          <span className="block text-[12px] text-(--nv-text-3)">Custo máximo</span>
          <span className="font-title text-[19px] font-bold tabular-nums">{total > 0 ? fmtKz(total) : "Por definir"}</span>
        </p>
        <div className="flex flex-wrap gap-2">{children}</div>
      </div>
    </li>
  );
}
