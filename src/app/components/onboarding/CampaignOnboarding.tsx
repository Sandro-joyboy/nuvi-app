"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import GlassIcon, { type GlassIconName } from "@/app/components/dashboard/GlassIcon";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { HugeiconsIcon } from "@hugeicons/react";
import {
  Add01Icon,
  ArrowLeft01Icon,
  ArrowRight01Icon,
  Cancel01Icon,
  Edit02Icon,
  Link01Icon,
  SparklesIcon,
  Tick02Icon,
} from "@hugeicons/core-free-icons";
import { NICHES } from "@/lib/creator-model";
import { api } from "@/app/components/sync/api";
import { readSettings, updateSettings } from "@/app/components/dashboard/settings";
import { Field, PrimaryButton, secondaryBtn } from "@/app/components/auth/ui";
import {
  formFor,
  readDraft as readBuilderDraft,
  saveDraft as saveBuilderDraft,
  withType,
  type CampaignType,
} from "@/app/components/campaigns/campaigns";
import {
  computePlanProjection,
  createCampaign,
  getPresetPostsForBudget,
  loadDraft,
  saveInvitedCreators,
  saveDraft,
  useHydrated,
  type Budget,
  type CampaignDraft,
  type Goal,
} from "./campaign";
import CreatorPickerStep from "./CreatorPickerStep";

const STEPS = ["Site", "Marca", "Objetivo", "Orçamento"] as const;

const GOALS: { id: Goal; title: string; body: string; image: GlassIconName }[] = [
  { id: "anuncios", title: "Criativos para anúncios", body: "Vídeos feitos para correr como anúncios pagos.", image: "video" },
  { id: "organico", title: "Conteúdo orgânico", body: "Publicações que geram alcance no TikTok e no Instagram.", image: "graph" },
  { id: "influenciadores", title: "Publicações de influenciadores", body: "Criadores publicam nas próprias contas.", image: "profile" },
];

const TYPE_OF: Record<Goal, CampaignType> = { anuncios: "anuncios", organico: "ugc", influenciadores: "influencia" };

const BUDGETS: { id: Budget; title: string; body: string; image: GlassIconName }[] = [
  { id: "ate-100", title: "Até 100 000 Kz", body: "Ideal para testar com poucos criadores.", image: "wallet" },
  { id: "100-500", title: "100 000 – 500 000 Kz", body: "Várias peças e criadores por mês.", image: "buy" },
  { id: "500-mais", title: "Mais de 500 000 Kz", body: "Campanhas contínuas e em escala.", image: "bag" },
  { id: "nao-sei", title: "Ainda não sei", body: "Ajudamos-te a definir.", image: "info" },
];

const MAX_NICHES = 5;
const URL_RE = /^(https?:\/\/)?([\w-]+\.)+[a-z]{2,}(\/\S*)?$/i;

interface SiteFacts {
  url: string;
  domain: string;
  kind: "site" | "app";
  name: string;
  description: string;
  niches: string[];
  logo: string | null;
}

/** Ajusta o logótipo a 256×256 PNG (fundo transparente, sem cortar). */
function squareLogo(src: string): Promise<string | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      try {
        const S = 256;
        const canvas = document.createElement("canvas");
        canvas.width = canvas.height = S;
        const ctx = canvas.getContext("2d");
        if (!ctx || !img.naturalWidth) return resolve(null);
        const k = Math.min(S / img.naturalWidth, S / img.naturalHeight);
        const w = img.naturalWidth * k;
        const h = img.naturalHeight * k;
        ctx.imageSmoothingQuality = "high";
        ctx.drawImage(img, (S - w) / 2, (S - h) / 2, w, h);
        resolve(canvas.toDataURL("image/png"));
      } catch {
        resolve(null);
      }
    };
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

const domainOf = (v: string) =>
  v
    .trim()
    .replace(/^https?:\/\//i, "")
    .replace(/^www\./i, "")
    .split(/[/?#]/)[0];

/* ---------------- Ecrã ---------------- */

/** Leva a marca para Definições → Empresa. Só preenche o que lá estiver vazio, nunca apaga o que a marca escreveu. */
function saveBrand(d: Pick<CampaignDraft, "brandName" | "logo" | "website" | "kind" | "description" | "instagram">) {
  const s = readSettings();
  updateSettings({
    companyName: s.companyName.trim() || d.brandName.trim(),
    companyLogo: s.companyLogo ?? d.logo,
    website: s.website.trim() || (d.kind === "site" ? domainOf(d.website) : d.website.trim()),
    companyAbout: s.companyAbout.trim() || d.description.trim().slice(0, 500),
    instagram: s.instagram.trim() || d.instagram.trim(),
  });
}

export default function CampaignOnboarding() {
  const hydrated = useHydrated();
  // Só monta no browser: o rascunho vem do localStorage.
  return hydrated ? <Wizard /> : <div className="nuvi-ui min-h-dvh bg-(--nv-panel)" />;
}

function Wizard() {
  const router = useRouter();
  const [d, setD] = useState<CampaignDraft>(() => {
    const x = loadDraft();
    // Rascunhos antigos (com mais passos) recomeçam no site.
    return x.step > STEPS.length - 1 ? { ...x, step: 0 } : x;
  });
  const [touched, setTouched] = useState(false);
  const [phase, setPhase] = useState<"wizard" | "reading" | "creators">("wizard");
  const [readFail, setReadFail] = useState("");
  const [stage, setStage] = useState(0);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const step = Math.min(Math.max(0, d.step), STEPS.length - 1);

  useEffect(() => {
    if (phase === "wizard") saveDraft(d);
  }, [d, phase]);

  // Foco no título ao mudar de passo (leitores de ecrã anunciam a mudança).
  useEffect(() => {
    headingRef.current?.focus();
  }, [step, phase]);

  const set = <K extends keyof CampaignDraft>(k: K, v: CampaignDraft[K]) => setD((p) => ({ ...p, [k]: v }));
  const plan = computePlanProjection(getPresetPostsForBudget(d.budget));
  const siteValid = URL_RE.test(d.website.trim()) || /^(https?:\/\/)?(play\.google\.com|apps\.apple\.com)\//i.test(d.website.trim());

  const valid = [siteValid, d.brandName.trim().length > 1 && d.niches.length > 0, !!d.goal, !!d.budget][step];

  const goStep = (n: number) => {
    setTouched(false);
    setD((p) => ({ ...p, step: n }));
  };

  /** Lê o site no servidor; os passos do ecrã acompanham o pedido real. */
  const readSite = async () => {
    setReadFail("");
    setStage(0);
    setPhase("reading");
    const started = Date.now();
    const t1 = setTimeout(() => setStage(1), 900);
    const r = await api<SiteFacts>("POST", "/api/brand/site", { url: d.website.trim(), kind: d.kind });
    // Dá tempo para se ver cada passo, mesmo que o site responda logo.
    await new Promise((ok) => setTimeout(ok, Math.max(0, 1100 - (Date.now() - started))));
    clearTimeout(t1);
    if (!r.ok || !r.data) {
      setPhase("wizard");
      setReadFail(r.error || "Não conseguimos ler esse site.");
      return;
    }
    const f = r.data;
    setStage(2);
    const logo = f.logo ? await squareLogo(f.logo) : null;
    await new Promise((ok) => setTimeout(ok, 700));
    setStage(3);
    await new Promise((ok) => setTimeout(ok, 450));
    // Definições → Empresa fica logo preenchida com o que o site disse (só o que estiver vazio).
    saveBrand({
      ...d,
      website: f.kind === "app" ? f.url : f.domain,
      kind: f.kind,
      brandName: f.name || d.brandName,
      description: f.description || d.description,
      logo: logo ?? d.logo,
    });
    setD((p) => ({
      ...p,
      website: f.kind === "app" ? f.url : f.domain,
      kind: f.kind,
      brandName: f.name || p.brandName,
      description: f.description || p.description,
      niches: f.niches.length ? f.niches.slice(0, MAX_NICHES) : p.niches,
      logo: logo ?? p.logo,
      learned: true,
      step: 1,
    }));
    setTouched(false);
    setPhase("wizard");
  };

  const finish = () => {
    createCampaign({ ...d, plannedPosts: plan.posts });
    saveBrand(d);
    // Ainda faltam o briefing e os valores: fica como rascunho em Campanhas, sem substituir outro.
    if (d.goal && !readBuilderDraft()) {
      const brand = d.brandName.trim();
      saveBuilderDraft(
        { ...withType(formFor(brand, d.regions.length ? d.regions : ["Todo o país"]), TYPE_OF[d.goal]), name: `Campanha ${brand}` },
        0,
      );
    }
    setPhase("creators");
  };

  const next = (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!valid) {
      setTouched(true);
      return;
    }
    if (step === 0) return void readSite();
    if (step === 1) saveBrand(d);
    if (step === STEPS.length - 1) return finish();
    goStep(step + 1);
  };

  if (phase === "creators") {
    return (
      <CreatorPickerStep
        brandName={d.brandName.trim()}
        onContinue={(ids) => {
          saveInvitedCreators(ids);
          router.push("/painel");
        }}
      />
    );
  }

  const wide = phase === "wizard" && step === 1;

  return (
    <div className="nuvi-ui relative flex min-h-dvh flex-col bg-(--nv-panel) font-sans text-(--nv-text)">
      <div
        aria-hidden
        style={{ opacity: "var(--nv-ambient)" }}
        className="pointer-events-none fixed inset-x-0 top-0 h-[520px] bg-[radial-gradient(55%_60%_at_20%_0%,rgba(78,167,235,0.2),transparent_70%),radial-gradient(40%_50%_at_85%_5%,rgba(175,82,222,0.1),transparent_70%)]"
      />

      {/* Topo: progresso · guardar e sair */}
      <header
        className={`relative z-10 mx-auto flex w-full ${wide ? "max-w-[820px]" : "max-w-[560px]"} items-center gap-4 px-4 py-4 sm:gap-6 sm:py-6`}
      >
        <div className="min-w-0 flex-1">
          <div className="flex items-baseline justify-between gap-2 text-[12.5px]">
            <span key={step} className="nuvi-step truncate font-semibold text-(--nv-text)">
              {STEPS[step]}
            </span>
            <span aria-hidden className="shrink-0 font-medium text-(--nv-text-3) tabular-nums">
              {step + 1}/{STEPS.length}
            </span>
          </div>
          <div
            role="progressbar"
            aria-label="Progresso da campanha"
            aria-valuemin={1}
            aria-valuemax={STEPS.length}
            aria-valuenow={step + 1}
            aria-valuetext={`Passo ${step + 1} de ${STEPS.length}: ${STEPS[step]}`}
            className="mt-2 flex gap-1.5"
          >
            {STEPS.map((s, i) => (
              <span key={s} className="h-1 flex-1 overflow-hidden rounded-full bg-(--nv-fill)">
                <span
                  className="block h-full rounded-full bg-[#4EA7EB] transition-[width] duration-500 ease-out motion-reduce:transition-none"
                  style={{ width: i <= step ? "100%" : "0%" }}
                />
              </span>
            ))}
          </div>
        </div>

        <Link
          href="/painel"
          aria-label="Guardar e sair"
          className="lg-control flex h-10 w-10 shrink-0 items-center justify-center gap-1.5 rounded-full text-[13.5px] font-semibold text-(--nv-text) sm:w-auto sm:px-4"
        >
          <HugeiconsIcon icon={Cancel01Icon} size={16} strokeWidth={2} className="sm:hidden" />
          <span className="hidden sm:inline">Guardar e sair</span>
        </Link>
      </header>

      {phase === "reading" ? (
        <Reading domain={domainOf(d.website)} stage={stage} headingRef={headingRef} />
      ) : (
        <form
          onSubmit={next}
          noValidate
          className={`relative z-10 mx-auto flex w-full ${wide ? "max-w-[820px]" : "max-w-[560px]"} flex-1 flex-col px-4 pt-8 pb-16 sm:pt-12`}
        >
          <p className="mb-2 text-[12.5px] font-semibold text-[#4EA7EB]">A tua primeira campanha</p>

          {step === 0 && (
            <Step
              headingRef={headingRef}
              title="Mostra-nos o teu site ou app e montamos a campanha em 2 minutos."
              subtitle="Lemos a página e preenchemos a marca, o logótipo, a descrição e os nichos. Nada para escrever duas vezes."
            >
              <div>
                <div className="mb-2 flex items-center justify-between gap-3">
                  <span className="text-[13.5px] font-semibold">O teu site ou app</span>
                </div>
                <div role="radiogroup" aria-label="Tipo" className="mb-3 inline-flex rounded-full bg-(--nv-fill) p-1">
                  {(["site", "app"] as const).map((k) => (
                    <button
                      key={k}
                      type="button"
                      role="radio"
                      aria-checked={d.kind === k}
                      onClick={() => {
                        setReadFail("");
                        set("kind", k);
                      }}
                      className={`h-8 cursor-pointer rounded-full px-4 text-[13px] font-semibold transition-colors ${
                        d.kind === k ? "bg-nuvi text-white" : "text-(--nv-text-2) hover:text-(--nv-text)"
                      }`}
                    >
                      {k === "site" ? "Site" : "App"}
                    </button>
                  ))}
                </div>
                <Field
                  label={d.kind === "site" ? "Endereço do site" : "Link da app na Play Store ou App Store"}
                  icon={Link01Icon}
                  type="url"
                  inputMode="url"
                  autoComplete="url"
                  autoFocus
                  value={d.website}
                  onChange={(e) => {
                    setReadFail("");
                    set("website", e.target.value);
                  }}
                  placeholder={d.kind === "site" ? "minhamarca.ao" : "play.google.com/store/apps/details?id=…"}
                  error={
                    readFail ||
                    (touched && !siteValid
                      ? d.kind === "site"
                        ? "Escreve um endereço válido, ex.: minhamarca.ao"
                        : "Cola o link da app na loja."
                      : null)
                  }
                />
                {readFail && (
                  <button
                    type="button"
                    onClick={() => {
                      setReadFail("");
                      setD((p) => ({ ...p, learned: false, step: 1 }));
                    }}
                    className="mt-3 cursor-pointer text-[13.5px] font-semibold text-[#0A84D6] hover:underline dark:text-[#7CC4F5]"
                  >
                    Preencher à mão
                  </button>
                )}
              </div>
              <button
                type="button"
                onClick={() => setD((p) => ({ ...p, learned: false, step: 1 }))}
                className="w-fit cursor-pointer text-[13.5px] font-medium text-(--nv-text-2) underline-offset-2 hover:text-(--nv-text) hover:underline"
              >
                Não tenho site nem app, preencher à mão
              </button>
            </Step>
          )}

          {step === 1 && (
            <Step
              headingRef={headingRef}
              title={d.learned ? "Eis o que aprendemos." : "Fala-nos da tua marca."}
              subtitle={d.learned ? "Corrige o que estiver errado e continua." : "Os criadores veem isto quando recebem o convite."}
            >
              <Learned d={d} set={set} touched={touched} />
            </Step>
          )}

          {step === 2 && (
            <Step headingRef={headingRef} title="O que queres que os criadores façam?" subtitle="Escolhe uma. Podes juntar as outras depois.">
              <OptionList label="Objetivo" items={GOALS} value={d.goal} onChange={(v) => set("goal", v)} />
            </Step>
          )}

          {step === 3 && (
            <Step headingRef={headingRef} title="Quanto queres investir por mês?" subtitle="Uma estimativa. Podes mudar quando quiseres.">
              <OptionList label="Orçamento" items={BUDGETS} value={d.budget} onChange={(v) => set("budget", v)} />
            </Step>
          )}

          {touched && !valid && step >= 2 && (
            <p role="alert" className="mt-4 text-[13px] font-medium text-[#FF3B30]">
              Escolhe uma opção para continuar.
            </p>
          )}

          {/* Ações logo a seguir ao conteúdo */}
          <div className="mt-8 flex items-center gap-3">
            {step > 0 ? (
              <button type="button" onClick={() => goStep(step - 1)} className={`${secondaryBtn} !w-auto px-4`} aria-label="Passo anterior">
                <HugeiconsIcon icon={ArrowLeft01Icon} size={18} strokeWidth={2} />
                <span className="hidden sm:inline">Voltar</span>
              </button>
            ) : null}
            <PrimaryButton type="submit" aria-disabled={!valid} className={`ml-auto sm:!w-auto sm:!px-8 ${valid ? "" : "!opacity-60"}`}>
              {step === 0 ? "Ler o site" : step === 1 ? "Montar a campanha" : "Continuar"}
              <HugeiconsIcon icon={ArrowRight01Icon} size={17} strokeWidth={2.2} />
            </PrimaryButton>
          </div>
        </form>
      )}
    </div>
  );
}

/* ---------------- A ler o site ---------------- */

function Reading({ domain, stage, headingRef }: { domain: string; stage: number; headingRef: React.RefObject<HTMLHeadingElement | null> }) {
  const rows = [`A ler ${domain}`, "A perceber o que vendes", "A montar o teu perfil"];
  return (
    <section
      className="nuvi-step relative z-10 mx-auto flex w-full max-w-[460px] flex-1 flex-col items-center px-4 pt-10 pb-16 text-center sm:pt-16"
      aria-live="polite"
    >
      <span aria-hidden className="nuvi-tick flex h-14 w-14 items-center justify-center rounded-[18px] bg-nuvi text-white">
        <HugeiconsIcon icon={SparklesIcon} size={26} strokeWidth={2} />
      </span>
      <h1 ref={headingRef} tabIndex={-1} className="mt-5 text-[24px] font-bold tracking-[-0.025em] outline-none">
        A montar o teu perfil
      </h1>
      <p className="mt-1.5 text-[14.5px] text-(--nv-text-2)">Lemos o teu site uma vez e preenchemos a marca, a descrição e os nichos.</p>
      <ol className="mt-7 flex w-full flex-col gap-2.5 rounded-[26px] bg-(--nv-fill) p-2.5 text-left">
        {rows.map((label, i) => {
          const done = stage > i;
          const now = stage === i;
          return (
            <li key={label} className="sq flex items-center gap-3.5 rounded-[18px] bg-(--nv-solid) px-4 py-3.5 shadow-[0_0_0_0.5px_var(--nv-line)]">
              <span
                aria-hidden
                className={`relative flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-[13px] font-bold transition-colors ${
                  done ? "bg-nuvi text-white" : "text-(--nv-text-2) shadow-[0_0_0_1.5px_var(--nv-line-strong)]"
                }`}
              >
                {done ? <HugeiconsIcon icon={Tick02Icon} size={16} strokeWidth={2.6} /> : i + 1}
                {now && (
                  <span className="absolute -inset-[3px] animate-spin rounded-full border-2 border-transparent border-t-[#4EA7EB] motion-reduce:animate-none" />
                )}
              </span>
              <span className="min-w-0">
                <span
                  className={`block text-[11px] font-bold tracking-[0.04em] uppercase ${done ? "text-[#0A84D6] dark:text-[#7CC4F5]" : "text-(--nv-text-3)"}`}
                >
                  {done ? "Concluído" : now ? "A decorrer" : "A seguir"}
                </span>
                <span className="block truncate text-[15px] font-semibold">{label}</span>
              </span>
            </li>
          );
        })}
      </ol>
    </section>
  );
}

/* ---------------- Eis o que aprendemos ---------------- */

function Learned({
  d,
  set,
  touched,
}: {
  d: CampaignDraft;
  set: <K extends keyof CampaignDraft>(k: K, v: CampaignDraft[K]) => void;
  touched: boolean;
}) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [allNiches, setAllNiches] = useState(d.niches.length === 0);
  const [logoFail, setLogoFail] = useState(false);
  const shown = allNiches ? NICHES.map((n) => n.id as string) : d.niches;
  const toggle = (id: string) =>
    set("niches", d.niches.includes(id) ? d.niches.filter((x) => x !== id) : d.niches.length >= MAX_NICHES ? d.niches : [...d.niches, id]);
  const onLogo = (file: File | undefined) => {
    if (!file || !file.type.startsWith("image/") || file.size > 5_000_000) return setLogoFail(true);
    const reader = new FileReader();
    reader.onload = async () => {
      const out = typeof reader.result === "string" ? await squareLogo(reader.result) : null;
      setLogoFail(!out);
      if (out) set("logo", out);
    };
    reader.readAsDataURL(file);
  };
  const domain = domainOf(d.website);

  return (
    <div className="grid grid-cols-1 gap-4 md:grid-cols-[250px_1fr] md:gap-6">
      {/* Cartão da marca */}
      <div className="sq flex flex-col rounded-[24px] bg-(--nv-solid) p-5 shadow-[0_0_0_1px_var(--nv-line),0_10px_30px_-20px_rgba(0,60,130,0.35)]">
        <button
          type="button"
          onClick={() => fileRef.current?.click()}
          aria-label={d.logo ? "Mudar o logótipo" : "Pôr o logótipo"}
          className="group relative w-fit cursor-pointer"
        >
          {d.logo ? (
            // eslint-disable-next-line @next/next/no-img-element -- data URL local
            <img src={d.logo} alt="" className="sq h-[84px] w-[84px] rounded-[22px] bg-white object-contain shadow-[0_0_0_1px_var(--nv-line)]" />
          ) : (
            <span className="sq flex h-[84px] w-[84px] items-center justify-center rounded-[22px] bg-nuvi text-[32px] font-bold text-white">
              {(d.brandName.trim().charAt(0) || "N").toUpperCase()}
            </span>
          )}
          <span className="absolute -right-1.5 -bottom-1.5 flex h-8 w-8 items-center justify-center rounded-full bg-(--nv-text) text-(--nv-panel) ring-[3px] ring-(--nv-solid) transition-transform group-hover:scale-105">
            <HugeiconsIcon icon={Edit02Icon} size={14} strokeWidth={2.2} />
          </span>
        </button>
        <input
          ref={fileRef}
          type="file"
          accept="image/png,image/jpeg,image/webp,image/gif,image/svg+xml"
          className="hidden"
          onChange={(e) => {
            onLogo(e.target.files?.[0]);
            e.target.value = "";
          }}
        />
        <label htmlFor="ob-brand" className="sr-only">
          Nome da marca
        </label>
        <input
          id="ob-brand"
          value={d.brandName}
          maxLength={80}
          autoComplete="organization"
          onChange={(e) => set("brandName", e.target.value)}
          placeholder="Nome da marca"
          aria-invalid={touched && d.brandName.trim().length < 2 ? true : undefined}
          className={`mt-4 -ml-1 w-full rounded-[10px] bg-transparent px-1 py-0.5 text-[19px] font-bold tracking-[-0.02em] outline-none placeholder:text-(--nv-text-3) focus:bg-(--nv-fill) ${
            touched && d.brandName.trim().length < 2 ? "shadow-[0_0_0_2px_#FF3B30]" : ""
          }`}
        />
        {domain && <p className="truncate text-[13px] text-(--nv-text-2)">{domain}</p>}
        <dl className="mt-4 flex flex-col gap-2.5 border-t border-(--nv-line) pt-4 text-[13px]">
          <div className="flex items-center justify-between gap-2">
            <dt className="text-(--nv-text-2)">Tipo</dt>
            <dd className="rounded-full bg-(--nv-fill) px-2.5 py-0.5 font-semibold">{d.kind === "app" ? "App" : "Site"}</dd>
          </div>
          <div className="flex items-center justify-between gap-2">
            <dt className="text-(--nv-text-2)">Origem</dt>
            <dd className="inline-flex items-center gap-1.5 font-semibold">
              <span className={`h-2 w-2 rounded-full ${d.learned ? "bg-[#34C759]" : "bg-(--nv-text-3)"}`} />
              {d.learned ? (d.kind === "app" ? "a tua app" : "o teu site") : "escrito por ti"}
            </dd>
          </div>
        </dl>
        <p className="mt-3 text-[12px] text-(--nv-text-3)">
          {logoFail ? "Não conseguimos usar essa imagem." : "Logótipo errado? Toca nele para mudar."}
        </p>
      </div>

      {/* Descrição e nichos */}
      <div className="flex min-w-0 flex-col gap-5">
        <div>
          <label htmlFor="ob-about" className="mb-1.5 block text-[12px] font-bold tracking-[0.04em] text-(--nv-text-2) uppercase">
            O teu negócio
          </label>
          <textarea
            id="ob-about"
            value={d.description}
            maxLength={500}
            rows={4}
            onChange={(e) => set("description", e.target.value)}
            placeholder="O que vendes e para quem, em poucas linhas."
            className="sq w-full resize-y rounded-[18px] border border-(--nv-line-strong) bg-(--nv-solid) px-4 py-3 text-[15px] leading-relaxed text-(--nv-text) outline-none placeholder:text-(--nv-text-3) focus:border-[#4EA7EB] focus:shadow-[0_0_0_4px_rgba(78,167,235,0.15)]"
          />
        </div>
        <fieldset>
          <legend className="mb-2 text-[12px] font-bold tracking-[0.04em] text-(--nv-text-2) uppercase">
            Os teus nichos <span className="font-medium tracking-normal normal-case">· até {MAX_NICHES}</span>
          </legend>
          <div className="flex flex-wrap gap-2">
            {shown.map((id) => {
              const n = NICHES.find((x) => x.id === id);
              if (!n) return null;
              const sel = d.niches.includes(id);
              return (
                <button
                  key={id}
                  type="button"
                  aria-pressed={sel}
                  onClick={() => toggle(id)}
                  className={`sq inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-full px-3.5 text-[13.5px] font-semibold transition-colors ${
                    sel ? "bg-nuvi text-white" : "bg-(--nv-solid) text-(--nv-text) shadow-[0_0_0_1px_var(--nv-line-strong)] hover:bg-(--nv-fill)"
                  }`}
                >
                  {sel && <HugeiconsIcon icon={Tick02Icon} size={13} strokeWidth={3} />}
                  {n.label}
                </button>
              );
            })}
            {!allNiches && (
              <button
                type="button"
                onClick={() => setAllNiches(true)}
                className="inline-flex h-9 cursor-pointer items-center gap-1 rounded-full border border-dashed border-(--nv-line-strong) px-3.5 text-[13.5px] font-semibold text-(--nv-text-2) hover:text-(--nv-text)"
              >
                <HugeiconsIcon icon={Add01Icon} size={14} strokeWidth={2.2} />
                Mudar
              </button>
            )}
          </div>
          {touched && d.niches.length === 0 && (
            <p role="alert" className="mt-2 text-[12.5px] font-medium text-[#FF3B30]">
              Escolhe pelo menos um nicho.
            </p>
          )}
        </fieldset>
        <Field
          label="Instagram (opcional)"
          app="instagram"
          value={d.instagram}
          onChange={(e) => set("instagram", e.target.value.replace(/\s/g, ""))}
          placeholder="@minhamarca"
        />
      </div>
    </div>
  );
}

/* ---------------- Peças ---------------- */

const selCls = (sel: boolean) =>
  sel
    ? "bg-(--nv-solid) shadow-[0_0_0_2px_#4EA7EB,0_8px_24px_-12px_rgba(78,167,235,0.45)]"
    : "lg-surface hover:shadow-[0_0_0_1px_var(--nv-line-strong)]";

function Step({
  title,
  subtitle,
  children,
  headingRef,
}: {
  title: string;
  subtitle: string;
  children: ReactNode;
  headingRef: React.RefObject<HTMLHeadingElement | null>;
}) {
  return (
    <section className="nuvi-step">
      <h1 ref={headingRef} tabIndex={-1} className="text-[28px] leading-[1.15] font-bold tracking-[-0.03em] text-balance outline-none sm:text-[32px]">
        {title}
      </h1>
      <p className="mt-2 text-[15px] text-(--nv-text-2)">{subtitle}</p>
      <div className="mt-8 flex flex-col gap-6">{children}</div>
    </section>
  );
}

function OptionList<T extends string>({
  label,
  items,
  value,
  onChange,
}: {
  label: string;
  /** Ícone de vidro opcional (mesma família dos da escolha marca/criador). */
  items: { id: T; title: string; body: string; image?: GlassIconName }[];
  value: T | null;
  onChange: (v: T) => void;
}) {
  return (
    <div role="radiogroup" aria-label={label} className="flex flex-col gap-2.5">
      {items.map((it) => {
        const sel = value === it.id;
        return (
          <button
            key={it.id}
            type="button"
            role="radio"
            aria-checked={sel}
            onClick={() => onChange(it.id)}
            className={`sq flex w-full cursor-pointer items-center gap-4 rounded-[22px] px-5 py-4 text-left transition-all duration-200 ${selCls(sel)}`}
          >
            {it.image && <GlassIcon name={it.image} size={48} />}
            <span className="min-w-0 flex-1">
              <span className="block text-[15.5px] font-semibold tracking-[-0.01em]">{it.title}</span>
              <span className="mt-0.5 block text-[13.5px] leading-snug text-(--nv-text-3)">{it.body}</span>
            </span>
            <span
              aria-hidden
              className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full transition-all ${sel ? "bg-[#4EA7EB] text-white" : "border-[1.5px] border-(--nv-line-strong)"}`}
            >
              {sel && <HugeiconsIcon icon={Tick02Icon} size={14} strokeWidth={3} />}
            </span>
          </button>
        );
      })}
    </div>
  );
}
