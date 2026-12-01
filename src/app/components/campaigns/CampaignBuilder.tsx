"use client";

import { useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { HugeiconsIcon } from "@hugeicons/react";
import { AlertCircleIcon, Cancel01Icon, RefreshIcon, Tick02Icon } from "@hugeicons/core-free-icons";
import { AuthShell, Notice, PageTitle, secondaryBtn } from "@/app/components/auth/ui";
import GlassIcon from "@/app/components/dashboard/GlassIcon";
import { useWorkspaceSettings } from "@/app/components/dashboard/settings";
import { useCampaign, useHydrated } from "@/app/components/onboarding/campaign";
import ConfirmDialog from "./ConfirmDialog";
import Review from "./Review";
import { BriefStep, CampaignStep, PaymentStep, RequirementsStep, type StepProps } from "./steps";
import {
  PROVINCES,
  REVIEW_STEP,
  STEPS,
  TEMPLATES,
  addCampaign,
  budgetOf,
  clearDraft,
  emptyForm,
  errorsFor,
  findCampaign,
  firstInvalidStep,
  fmtKz,
  isoDay,
  readDraft,
  saveDraft,
  stepValid,
  updateCampaign,
  useDraft,
  useDraftFailed,
  withType,
  type CampaignForm,
} from "./campaigns";

const HEADINGS = ["Cria a tua campanha", "O que precisas", "Quanto vais pagar", "Explica a ideia", "Tudo certo?"];

const STEP_VIEWS: ((p: StepProps) => ReactNode)[] = [CampaignStep, RequirementsStep, PaymentStep, BriefStep];

/** Página /campanhas/nova (aceita ?modelo=… e ?editar=…). */
export default function CampaignBuilder() {
  const hydrated = useHydrated();
  const params = useSearchParams();
  // O Next guarda o estado das páginas visitadas: com esta chave, abrir "Criar" começa
  // de novo (ou do rascunho), mas o botão Voltar do browser mantém o que estava escrito.
  const { bfcacheId } = useRouter();
  const editId = params.get("editar");
  const templateId = params.get("modelo");
  if (!hydrated) return <div className="nuvi-ui min-h-dvh bg-(--nv-panel)" />;
  return <Start key={`${bfcacheId}|${editId}|${templateId}`} editId={editId} templateId={templateId} />;
}

/** Decide por onde começar: campanha a editar, rascunho, modelo ou formulário novo. */
function Start({ editId, templateId }: { editId: string | null; templateId: string | null }) {
  const onboarding = useCampaign();
  const settings = useWorkspaceSettings();
  const [saved] = useState(() => (editId ? findCampaign(editId) : null));
  const [draft] = useState(() => (editId ? null : readDraft()));
  const template = TEMPLATES.find((t) => t.id === templateId);
  const [choice, setChoice] = useState<"draft" | "template" | null>(draft && template ? null : draft ? "draft" : "template");

  // Aproveita o que a marca já disse no primeiro acesso e nas Definições.
  const [fresh] = useState(() => (): CampaignForm => {
    const base = emptyForm();
    const regions = onboarding?.regions ?? [];
    const known = regions.filter((r) => PROVINCES.includes(r));
    return {
      ...base,
      brand: settings.companyName || onboarding?.brandName || "",
      nationwide: known.length === 0 || regions.includes("Todo o país"),
      provinces: known.length > 0 ? known : base.provinces,
    };
  });

  if (editId && !saved) {
    return (
      <AuthShell back={{ href: "/painel/campanhas" }} logo={false}>
        <PageTitle title="Campanha não encontrada" subtitle="Pode ter sido criada noutro browser ou dispositivo." />
        <Link href="/painel/campanhas" className={`${secondaryBtn} mt-6`}>
          Ver campanhas
        </Link>
      </AuthShell>
    );
  }

  if (!choice && template) {
    return (
      <AuthShell back={{ href: "/painel/campanhas" }} logo={false}>
        <PageTitle
          title="Tens um rascunho por acabar"
          subtitle={`Se usares o modelo "${template.title}", ele substitui o rascunho "${draft?.form.name.trim() || "sem nome"}" assim que fizeres uma alteração.`}
        />
        <div className="mt-6 flex flex-col gap-2">
          <button type="button" onClick={() => setChoice("draft")} className="nuvi-btn sq w-full !h-12 !text-[15px]">
            Continuar o rascunho
          </button>
          <button type="button" onClick={() => setChoice("template")} className={secondaryBtn}>
            Usar o modelo
          </button>
        </div>
      </AuthShell>
    );
  }

  const initial = saved
    ? saved.form
    : choice === "draft" && draft
      ? draft.form
      : template
        ? { ...withType(fresh(), template.type), ...template.patch }
        : fresh();

  return (
    <Wizard
      editId={saved?.id ?? null}
      initialForm={initial}
      initialStep={saved ? REVIEW_STEP : choice === "draft" && draft ? Math.min(draft.step, firstInvalidStep(draft.form)) : 0}
      onReset={fresh}
    />
  );
}

function Wizard({
  editId,
  initialForm,
  initialStep,
  onReset,
}: {
  editId: string | null;
  initialForm: CampaignForm;
  initialStep: number;
  onReset: () => CampaignForm;
}) {
  const router = useRouter();
  const [form, setForm] = useState(initialForm);
  const [step, setStep] = useState(initialStep);
  // Passo mais avançado a que se chegou: um passo já preenchido por omissão não conta como feito.
  const [furthest, setFurthest] = useState(initialStep);
  const [dirty, setDirty] = useState(false);
  const [done, setDone] = useState(false); // alterações guardadas (edição)
  const [created, setCreated] = useState(false); // campanha nova: a caminho da lista
  const [showErrors, setShowErrors] = useState(false);
  const [errorTick, setErrorTick] = useState(0);
  const [saveFailed, setSaveFailed] = useState(false);
  const [confirming, setConfirming] = useState(false);
  // Ao editar a partir de Rever, "Continuar" volta logo a Rever.
  const [fromReview, setFromReview] = useState(false);
  const hasDraft = useDraft() !== null;
  const draftFailed = useDraftFailed();
  const formRef = useRef<HTMLFormElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const firstRender = useRef(true);
  const movedAt = useRef(0);
  // Ref e não estado: bloqueia logo o segundo clique, antes de o ecrã se atualizar.
  const submitted = useRef(false);
  // Ao editar, a data de início original continua válida mesmo que já tenha passado.
  const [minDate] = useState(() => (editId && initialForm.startsOn < isoDay() ? initialForm.startsOn : isoDay()));

  // Rascunho automático. Só abrir a página, ou editar uma campanha já criada, não grava nada.
  useEffect(() => {
    if (dirty && !created && !editId) saveDraft(form, step);
  }, [form, step, dirty, created, editId]);

  // Ao mudar de passo: volta ao topo e o leitor de ecrã anuncia o título.
  useEffect(() => {
    if (firstRender.current) {
      firstRender.current = false;
      return;
    }
    window.scrollTo(0, 0); // telemóvel: desliza a página; computador: desliza o painel
    scrollRef.current?.scrollTo(0, 0);
    headingRef.current?.focus({ preventScroll: true });
  }, [step, done]);

  // Leva ao primeiro campo com erro.
  useEffect(() => {
    if (errorTick === 0) return;
    const el = formRef.current?.querySelector<HTMLElement>("[data-error] :is(input, textarea, select, button:not([data-tip]))");
    el?.focus({ preventScroll: true });
    el?.scrollIntoView({ block: "center" });
  }, [errorTick]);

  const update = (patch: Partial<CampaignForm> | ((f: CampaignForm) => CampaignForm)) => {
    setDirty(true);
    setForm((f) => (typeof patch === "function" ? patch(f) : { ...f, ...patch }));
  };

  const goTo = (n: number, backToReview = false) => {
    setShowErrors(false);
    setFromReview(backToReview);
    setFurthest((m) => Math.max(m, n));
    setStep(n);
  };

  const reveal = (n: number) => {
    setStep(n);
    setShowErrors(true);
    setErrorTick((t) => t + 1);
  };

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (submitted.current) return;
    if (step < REVIEW_STEP) {
      if (!stepValid(step, form, minDate)) return reveal(step);
      movedAt.current = e.timeStamp;
      return goTo(fromReview && firstInvalidStep(form, minDate) === REVIEW_STEP ? REVIEW_STEP : step + 1);
    }
    // Um duplo clique em "Continuar" não pode criar a campanha sem a marca a rever.
    if (e.timeStamp - movedAt.current < 600) return;
    const missing = firstInvalidStep(form, minDate);
    if (missing < REVIEW_STEP) return reveal(missing);
    if (editId) {
      const ok = updateCampaign(editId, { form });
      setSaveFailed(!ok);
      setDone(ok);
      return;
    }
    const id = addCampaign(form);
    setSaveFailed(!id);
    if (!id) return;
    submitted.current = true;
    setCreated(true);
    clearDraft();
    // replace: o botão Voltar não regressa ao formulário, onde se podia criar a campanha outra vez.
    router.replace(`/painel/campanhas?criada=${id}`);
  };

  if (done) {
    return (
      <AuthShell logo={false}>
        <div className="nuvi-step flex flex-col items-center text-center">
          <GlassIcon name="tick" />
          <h1 ref={headingRef} tabIndex={-1} className="mt-5 text-[28px] leading-tight font-bold tracking-[-0.03em] outline-none">
            Alterações guardadas
          </h1>
          <p className="mt-2 text-[15px] leading-relaxed text-(--nv-text-2)">
            <strong className="font-semibold break-words text-(--nv-text)">{form.name.trim()}</strong> está atualizada em
            Campanhas.
          </p>
          <Link href="/painel/campanhas" className="nuvi-btn sq mt-7 w-full !h-12 !text-[15px]">
            Ver campanhas
          </Link>
        </div>
      </AuthShell>
    );
  }

  const errors = showErrors ? errorsFor(step, form, minDate) : {};
  const reachable = firstInvalidStep(form, minDate);
  const StepView = STEP_VIEWS[step];
  const { total } = budgetOf(form);
  const canReset = !editId && (dirty || hasDraft);
  const exit = {
    href: "/painel/campanhas",
    "aria-label": editId ? "Sair sem guardar" : "Sair",
    title: editId ? "Sair sem guardar" : "Sair",
    className: "lg-control flex h-10 w-10 shrink-0 items-center justify-center rounded-full",
  };

  return (
    <div className="nuvi-ui flex min-h-dvh flex-col bg-(--nv-bg) font-sans text-(--nv-text) lg:h-dvh lg:flex-row lg:overflow-hidden">
      {/* Computador: passos à esquerda */}
      <aside className="hidden w-[232px] shrink-0 flex-col p-4 lg:flex">
        <Link {...exit}>
          <HugeiconsIcon icon={Cancel01Icon} size={17} strokeWidth={2} />
        </Link>
        <nav aria-label="Passos da campanha" className="mt-6">
          <ol>
            {STEPS.map((label, i) => {
              const current = i === step;
              const complete = !current && i < REVIEW_STEP && i < reachable && i < furthest;
              return (
                <li key={label} className="relative">
                  {i > 0 && <span aria-hidden className="absolute -top-2 left-[19px] h-4 w-px bg-(--nv-line-strong)" />}
                  <button
                    type="button"
                    disabled={i > reachable && i > step}
                    onClick={() => goTo(i)}
                    aria-current={current ? "step" : undefined}
                    aria-label={`${label}${complete ? " (completo)" : ""}`}
                    className={`flex h-12 w-full cursor-pointer items-center gap-3 rounded-[14px] px-2 text-left text-[15px] font-semibold transition-colors disabled:cursor-default ${
                      current
                        ? "text-(--nv-text)"
                        : complete
                          ? "text-(--nv-text-2) hover:text-(--nv-text)"
                          : "text-(--nv-text-3) enabled:hover:text-(--nv-text)"
                    }`}
                  >
                    <span
                      aria-hidden
                      className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[12px] font-bold tabular-nums ${
                        current
                          ? "bg-(--nv-solid) text-[#0076E8] shadow-[inset_0_0_0_2px_#4EA7EB] dark:text-[#60B5FF]"
                          : complete
                            ? "bg-(--nv-success-soft) text-[#248A3D] dark:text-[#34C759]"
                            : "bg-(--nv-fill)"
                      }`}
                    >
                      {complete ? <HugeiconsIcon icon={Tick02Icon} size={14} strokeWidth={3} /> : i + 1}
                    </span>
                    {label}
                  </button>
                </li>
              );
            })}
          </ol>
        </nav>
        {canReset && (
          <button
            type="button"
            onClick={() => setConfirming(true)}
            className="lg-control sq mt-auto flex h-11 w-full cursor-pointer items-center justify-center gap-2 rounded-full text-[14px] font-semibold"
          >
            <HugeiconsIcon icon={RefreshIcon} size={16} strokeWidth={2} />
            Limpar rascunho
          </button>
        )}
      </aside>

      {/* Telemóvel: progresso no topo */}
      <header className="sticky top-0 z-30 flex items-center gap-3 border-b border-(--nv-line) bg-(--nv-glass-strong) px-4 py-2.5 backdrop-blur-xl lg:hidden">
        <Link {...exit}>
          <HugeiconsIcon icon={Cancel01Icon} size={17} strokeWidth={2} />
        </Link>
        <div
          role="progressbar"
          aria-label="Progresso da campanha"
          aria-valuemin={1}
          aria-valuemax={STEPS.length}
          aria-valuenow={step + 1}
          aria-valuetext={`Passo ${step + 1} de ${STEPS.length}: ${STEPS[step]}`}
          className="min-w-0 flex-1"
        >
          <p className="text-center text-[13px] font-semibold">
            {STEPS[step]} <span className="font-medium text-(--nv-text-3)">{step + 1}/{STEPS.length}</span>
          </p>
          <div className="mt-1.5 flex gap-1.5">
            {STEPS.map((label, i) => (
              <span key={label} className={`h-1 flex-1 rounded-full ${i <= step ? "bg-[#4EA7EB]" : "bg-(--nv-fill)"}`} />
            ))}
          </div>
        </div>
        {canReset ? (
          <button
            type="button"
            onClick={() => setConfirming(true)}
            aria-label="Limpar rascunho"
            title="Limpar rascunho"
            className="lg-control flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-full"
          >
            <HugeiconsIcon icon={RefreshIcon} size={17} strokeWidth={2} />
          </button>
        ) : (
          <span className="w-10 shrink-0" />
        )}
      </header>

      <form ref={formRef} noValidate onSubmit={submit} className="flex min-w-0 flex-1 flex-col lg:min-h-0 lg:py-2 lg:pr-2">
        <div className="relative flex flex-1 flex-col bg-(--nv-panel) lg:min-h-0 lg:overflow-hidden lg:rounded-[32px] lg:shadow-[0_0_0_0.5px_rgba(15,23,42,0.08),0_10px_40px_-20px_rgba(15,23,42,0.18)]">
          <div
            aria-hidden
            style={{ opacity: "var(--nv-ambient)" }}
            className="pointer-events-none absolute inset-x-0 top-0 h-[420px] bg-[radial-gradient(60%_60%_at_15%_0%,rgba(78,167,235,0.14),transparent_70%),radial-gradient(40%_50%_at_90%_10%,rgba(175,82,222,0.07),transparent_70%)]"
          />

          <div ref={scrollRef} className="relative flex-1 [scrollbar-width:thin] lg:min-h-0 lg:overflow-y-auto">
            <div key={step} className="nuvi-step mx-auto w-full max-w-[760px] px-4 pt-7 pb-12 sm:px-6 lg:pt-10">
              <h1
                ref={headingRef}
                tabIndex={-1}
                className="text-[28px] leading-[1.15] font-bold tracking-[-0.03em] outline-none sm:text-[32px]"
              >
                {HEADINGS[step]}
              </h1>
              <div className="mt-6 flex flex-col gap-7">
                {StepView ? (
                  <StepView form={form} update={update} errors={errors} minDate={minDate} />
                ) : (
                  <Review form={form} minDate={minDate} onEdit={(n) => goTo(n, true)} />
                )}
                {saveFailed && <Notice>O browser não deixou guardar. Remove a capa ou sai da navegação privada.</Notice>}
              </div>
            </div>
          </div>

          {/* Ações sempre à mão */}
          <footer className="sticky bottom-0 z-20 border-t border-(--nv-line) bg-(--nv-glass-strong) pb-[env(safe-area-inset-bottom)] backdrop-blur-xl lg:static">
            <div className="mx-auto flex w-full max-w-[760px] items-center gap-2 px-4 py-3 sm:px-6">
              <div className="min-w-0 flex-1">
                {total > 0 ? (
                  <p className="text-[12px] leading-tight text-(--nv-text-3)">
                    Custo máximo
                    <strong className="font-title block truncate text-[17px] font-bold text-(--nv-text) tabular-nums">{fmtKz(total)}</strong>
                  </p>
                ) : (
                  !editId && hasDraft && !draftFailed && (
                    <p className="flex items-center gap-1.5 text-[12.5px] text-(--nv-text-3)">
                      <HugeiconsIcon icon={Tick02Icon} size={14} strokeWidth={2.6} className="shrink-0 text-[#34C759]" />
                      Guardado
                    </p>
                  )
                )}
                {draftFailed && !editId && (
                  <p role="alert" className="flex items-center gap-1.5 text-[12.5px] font-medium text-[#FF3B30]">
                    <HugeiconsIcon icon={AlertCircleIcon} size={14} strokeWidth={2} className="shrink-0" />
                    Rascunho não guardado
                  </p>
                )}
              </div>
              {step > 0 && (
                <button
                  type="button"
                  onClick={() => goTo(step - 1)}
                  className="lg-control sq h-11 cursor-pointer rounded-full px-5 text-[14px] font-semibold"
                >
                  Voltar
                </button>
              )}
              <button type="submit" disabled={created} aria-busy={created || undefined} className="nuvi-btn-sm sq !px-6">
                {created
                  ? "A criar…"
                  : step < REVIEW_STEP
                    ? "Continuar"
                    : editId
                      ? "Guardar"
                      : "Criar campanha"}
              </button>
            </div>
          </footer>
        </div>
      </form>

      {confirming && (
        <ConfirmDialog
          title="Limpar o rascunho?"
          body="Não dá para o recuperar."
          confirmLabel="Limpar"
          onClose={() => setConfirming(false)}
          onConfirm={() => {
            clearDraft();
            setDirty(false);
            setForm(onReset());
            goTo(0);
            setFurthest(0);
            setConfirming(false);
          }}
        />
      )}
    </div>
  );
}
