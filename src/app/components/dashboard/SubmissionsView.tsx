"use client";

import { useRef, useState, useSyncExternalStore } from "react";
import { HugeiconsIcon } from "@hugeicons/react";
import { BubbleChatIcon, Cancel01Icon, GridViewIcon, LeftToRightListBulletIcon, PlayIcon } from "@hugeicons/core-free-icons";
import { fmtShortDay, submissions, useList, type Submission, type SubmissionStatus } from "./inbox";
import { decideSubmissions } from "@/app/components/sync/live";
import { requirePlan } from "./plan-gate";
import { ALL, CampaignSelect, InboxEmpty, Page, PersonAvatar, Toolbar, searchText } from "./inbox-ui";
import SubmissionReview, { ReviewPlaceholder, StatusPill, SUBMISSION_STATUSES } from "./SubmissionReview";
import { SearchBox, SelectPill, SelectionBar, decisionBase, decisionBtn, norm, solidCard, useSelection } from "./toolbar";
import { useDialog } from "./useDialog";

/** Com largura para a lista e o vídeo lado a lado. */
const WIDE = "(min-width: 1280px)";
const subscribeWide = (cb: () => void) => {
  const mq = window.matchMedia(WIDE);
  mq.addEventListener("change", cb);
  return () => mq.removeEventListener("change", cb);
};
const useWide = () => useSyncExternalStore(subscribeWide, () => window.matchMedia(WIDE).matches, () => true);

/** Página /painel/entregas. */
export default function SubmissionsView() {
  const all = useList(submissions);
  const wide = useWide();
  const [campaign, setCampaign] = useState<string>(ALL);
  const [status, setStatus] = useState<SubmissionStatus | "todos">("todos");
  const [query, setQuery] = useState("");
  const [view, setView] = useState<"grelha" | "lista">("grelha");
  const [openId, setOpenId] = useState<string | null>(null);

  const q = norm(query.trim());
  const shown = all.filter(
    (s) =>
      (campaign === ALL || s.campaign.id === campaign) &&
      (status === "todos" || s.status === status) &&
      (!q || norm(searchText(s.creator, s.title, s.campaign.name)).includes(q))
  );
  // No computador há sempre um vídeo aberto. Depois de uma decisão, o vídeo continua
  // aberto mesmo que saia do filtro, para se poder voltar atrás.
  const open = all.find((s) => s.id === openId) ?? (wide ? shown[0] : undefined);

  const selection = useSelection(shown.filter((s) => s.status === "rever").map((s) => s.id));
  const { picked } = selection;
  const decidePicked = (next: SubmissionStatus) => {
    requirePlan(() => {
      decideSubmissions(picked, next);
      selection.clear();
    });
  };

  const creators = [...new Map(shown.map((s) => [s.creator.handle, s.creator])).values()];

  return (
    <Page>
      <Toolbar>
        <CampaignSelect value={campaign} onChange={setCampaign} />
        <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto">
          <SearchBox label="Pesquisar vídeos" value={query} onChange={setQuery} />
          <SelectPill
            label="Estado"
            value={status}
            onChange={setStatus}
            options={[{ id: "todos", label: "Todos os estados" }, ...SUBMISSION_STATUSES]}
          />
        </div>
      </Toolbar>

      <div className="grid flex-1 grid-cols-1 items-start gap-5 xl:grid-cols-[minmax(0,1fr)_340px] 2xl:grid-cols-[minmax(0,1fr)_600px]">
        <div className="flex min-w-0 flex-col gap-4 self-stretch">
          {shown.length > 0 ? (
            <>
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <span aria-hidden className="flex -space-x-2">
                    {creators.slice(0, 5).map((c) => (
                      <PersonAvatar key={c.handle} person={c} size={28} className="ring-2 ring-(--nv-panel)" />
                    ))}
                  </span>
                  <p className="text-[13.5px] text-(--nv-text-2) tabular-nums">
                    {creators.length} {creators.length === 1 ? "criador" : "criadores"}
                  </p>
                </div>
                <div role="group" aria-label="Como mostrar" className="flex rounded-full bg-(--nv-fill) p-[3px]">
                  {(
                    [
                      ["grelha", "Grelha", GridViewIcon],
                      ["lista", "Lista", LeftToRightListBulletIcon],
                    ] as const
                  ).map(([id, label, icon]) => (
                    <button
                      key={id}
                      type="button"
                      aria-pressed={view === id}
                      aria-label={label}
                      title={label}
                      onClick={() => setView(id)}
                      className={`flex h-9 w-10 cursor-pointer items-center justify-center rounded-full ${
                        view === id ? "bg-(--nv-solid) shadow-[0_2px_6px_-2px_var(--nv-shadow)]" : "text-(--nv-text-2)"
                      }`}
                    >
                      <HugeiconsIcon icon={icon} size={17} strokeWidth={2} />
                    </button>
                  ))}
                </div>
              </div>

              <SelectionBar count={picked.length} onClear={selection.clear}>
                <button type="button" onClick={() => decidePicked("recusada")} className={`${decisionBase} ${decisionBtn.reject}`}>
                  Recusar
                </button>
                <button type="button" onClick={() => decidePicked("aprovada")} className={`${decisionBase} ${decisionBtn.approve}`}>
                  Aprovar
                </button>
              </SelectionBar>

              <ul
                className={
                  view === "grelha"
                    ? "grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-3"
                    : "flex flex-col gap-2.5"
                }
              >
                {shown.map((s) => (
                  <SubmissionItem
                    key={s.id}
                    submission={s}
                    list={view === "lista"}
                    current={open?.id === s.id}
                    selected={picked.includes(s.id)}
                    onSelect={() => selection.toggle(s.id)}
                    onOpen={() => setOpenId(s.id)}
                  />
                ))}
              </ul>
            </>
          ) : (
            <section aria-label="Entregas" className="lg-surface sq flex min-h-[420px] flex-1 flex-col rounded-[28px]">
              <InboxEmpty
                icon="video"
                title="Sem entregas ainda"
                body="Os vídeos que os criadores enviarem aparecem aqui para aprovares."
                filtered={all.length > 0}
              />
            </section>
          )}
        </div>

        {wide && (
          <div
            className={
              open
                ? "sticky top-2 max-h-[calc(100dvh-32px)] overflow-y-auto rounded-[28px] [scrollbar-width:thin]"
                : "grid self-stretch"
            }
          >
            {open ? <SubmissionReview key={open.id} submission={open} /> : <ReviewPlaceholder />}
          </div>
        )}
      </div>

      {!wide && open && <ReviewDialog submission={open} onClose={() => setOpenId(null)} />}
    </Page>
  );
}

function SubmissionItem({
  submission: s,
  list,
  current,
  selected,
  onSelect,
  onOpen,
}: {
  submission: Submission;
  list: boolean;
  current: boolean;
  selected: boolean;
  onSelect: () => void;
  onOpen: () => void;
}) {
  const poster = s.versions[s.versions.length - 1].poster;
  const notes = s.comments.filter((c) => !c.resolved).length;

  const check = s.status === "rever" && (
    <label className={`z-10 flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center ${list ? "relative" : "absolute top-1.5 left-1.5"}`}>
      <input
        type="checkbox"
        aria-label={`Selecionar ${s.title}`}
        checked={selected}
        onChange={onSelect}
        className="nuvi-check"
      />
    </label>
  );
  const thumb = (
    <span
      className={`relative flex shrink-0 items-center justify-center overflow-hidden bg-(--nv-tile) text-(--nv-text-3) ${
        list ? "h-16 w-12 rounded-[12px]" : "aspect-[4/5] w-full rounded-[16px]"
      }`}
    >
      {poster ? (
        // eslint-disable-next-line @next/next/no-img-element -- a origem das imagens ainda não está definida
        <img src={poster} alt="" loading="lazy" className="h-full w-full object-cover" />
      ) : (
        <HugeiconsIcon icon={PlayIcon} size={list ? 18 : 26} strokeWidth={1.8} />
      )}
    </span>
  );
  const count = notes > 0 && (
    <span className="inline-flex items-center gap-1 text-[12px] font-semibold text-(--nv-text-2) tabular-nums">
      <HugeiconsIcon icon={BubbleChatIcon} size={14} strokeWidth={2} />
      {notes}
      <span className="sr-only">{notes === 1 ? "comentário" : "comentários"}</span>
    </span>
  );

  return (
    <li
      className={`relative ${solidCard} ${list ? "flex items-center p-1.5" : "p-1.5"} ${
        current ? "!shadow-[0_0_0_2px_#4EA7EB]" : ""
      }`}
    >
      {check}
      {/* Todo o cartão abre o vídeo; a caixa de seleção fica por cima. */}
      <button
        type="button"
        onClick={onOpen}
        aria-current={current ? "true" : undefined}
        className={`min-w-0 cursor-pointer rounded-[16px] text-left ${list ? "flex flex-1 items-center gap-3" : "block w-full"}`}
      >
        {thumb}
        {!list && <StatusPill status={s.status} className="absolute top-3.5 right-3.5 shadow-sm" />}
        <span className={`block min-w-0 ${list ? "flex-1" : "px-1.5 pt-2.5 pb-1"}`}>
          <span className="flex items-center justify-between gap-2">
            <span className="truncate text-[14px] font-semibold">{s.title}</span>
            {!list && count}
          </span>
          <span className="block truncate text-[12px] text-(--nv-text-3)">{s.campaign.name}</span>
          <span className="mt-1 flex items-center gap-1.5 text-[12px] text-(--nv-text-2)">
            <PersonAvatar person={s.creator} size={18} />
            <span className="min-w-0 flex-1 truncate">{s.creator.name}</span>
            <span className="shrink-0 text-(--nv-text-3)">{fmtShortDay(s.submittedAt)}</span>
          </span>
        </span>
        {list && (
          <span className="flex shrink-0 flex-col items-end gap-1.5 pr-2">
            <StatusPill status={s.status} />
            {count}
          </span>
        )}
      </button>
    </li>
  );
}

/** Em ecrãs mais pequenos, o vídeo abre por cima da página toda. */
function ReviewDialog({ submission, onClose }: { submission: Submission; onClose: () => void }) {
  const ref = useRef<HTMLDivElement>(null);
  const closeBtn = useRef<HTMLButtonElement>(null);
  useDialog(true, onClose, ref, closeBtn);
  return (
    <div ref={ref} role="dialog" aria-modal="true" aria-label={submission.title} className="fixed inset-0 z-[60] overflow-y-auto overscroll-contain bg-(--nv-panel)">
      <div className="sticky top-0 z-20 flex justify-end p-3">
        <button
          ref={closeBtn}
          type="button"
          onClick={onClose}
          aria-label="Fechar vídeo"
          title="Fechar vídeo"
          className="lg-control flex h-11 w-11 cursor-pointer items-center justify-center rounded-full"
        >
          <HugeiconsIcon icon={Cancel01Icon} size={17} strokeWidth={2} />
        </button>
      </div>
      <div className="mx-auto -mt-2 max-w-[560px] px-3 pb-8">
        <SubmissionReview key={submission.id} submission={submission} />
      </div>
    </div>
  );
}
