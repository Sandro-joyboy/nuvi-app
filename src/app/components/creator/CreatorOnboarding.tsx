"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { HugeiconsIcon } from "@hugeicons/react";
import {
  ArrowLeft01Icon,
  Calendar03Icon,
  CheckmarkCircle02Icon,
  Clock01Icon,
  PlayIcon,
  Tick02Icon,
  Wallet01Icon,
} from "@hugeicons/core-free-icons";
import AppIcon, { type AppId } from "@/app/components/AppIcon";
import { Avatar } from "@/app/components/dashboard/ui";
import { currentAccount } from "@/app/components/account-storage";
import Confetti from "@/app/components/celebration/Confetti";
import { Notice, PrimaryButton } from "@/app/components/auth/ui";
import { MAX_AGE, MAX_NICHES, MIN_AGE, NICHES, SOURCES, type NicheId, type OpenCampaign, type SourceId } from "@/lib/creator-model";
import { useHydrated } from "@/app/components/onboarding/campaign";
import { applyTo, saveProfile, useOpenCampaigns } from "./data";
import { CampaignThumb, Pay } from "./parts";
import GlassIcon from "@/app/components/dashboard/GlassIcon";
import type { JiggiconComponent } from "jiggicons-react";
import Airplane from "jiggicons-react/icons/airplane";
import Book from "jiggicons-react/icons/book";
import Briefcase from "jiggicons-react/icons/briefcase";
import Camera from "jiggicons-react/icons/camera";
import Confetti3 from "jiggicons-react/icons/confetti";
import Diamond from "jiggicons-react/icons/diamond";
import Feather from "jiggicons-react/icons/feather";
import Food from "jiggicons-react/icons/food";
import Globe from "jiggicons-react/icons/globe";
import Handshake from "jiggicons-react/icons/handshake";
import Heart from "jiggicons-react/icons/heart";
import Home from "jiggicons-react/icons/home";
import Laptop from "jiggicons-react/icons/laptop";
import Megaphone from "jiggicons-react/icons/megaphone";
import Money from "jiggicons-react/icons/money";
import MusicNote2 from "jiggicons-react/icons/music-note-2";
import Phone from "jiggicons-react/icons/phone";
import Pin from "jiggicons-react/icons/pin";
import Star from "jiggicons-react/icons/star";

const STEPS = ["nome", "idade", "nichos", "marcas", "rotina", "kwanzas", "origem", "campanhas"] as const;
const LAST_QUESTION = STEPS.indexOf("origem");

const APP_SOURCES: Partial<Record<SourceId, AppId>> = {
  tiktok: "tiktok",
  instagram: "instagram",
  facebook: "facebook",
  youtube: "youtube",
  whatsapp: "whatsapp",
};
const OTHER_SOURCE_ICON: Partial<Record<SourceId, JiggiconComponent>> = {
  amigo: Handshake,
  marca: Briefcase,
  google: Globe,
  evento: Pin,
  outro: Feather,
};

// Ícones de vidro da Jiggicons para os nichos.
const NICHE_GLASS: Record<NicheId, JiggiconComponent> = {
  social: Phone,
  financas: Money,
  entretenimento: Confetti3,
  musica: MusicNote2,
  saude: Heart,
  educacao: Book,
  viagens: Airplane,
  estilo: Star,
  tecnologia: Laptop,
  foto: Camera,
  comida: Food,
  familia: Home,
  moda: Diamond,
  outros: Megaphone,
};

interface Answers {
  step: number;
  name: string;
  age: number;
  niches: NicheId[];
  source: SourceId | null;
}

/** As respostas ficam neste separador até ao fim, para um recarregar não apagar tudo. */
const storeKey = () => `nuvi-criador-onboarding:${currentAccount() ?? ""}`;
function loadAnswers(defaultName: string): Answers {
  try {
    const saved = JSON.parse(sessionStorage.getItem(storeKey()) ?? "null") as Partial<Answers> | null;
    if (saved)
      return {
        step: 0,
        name: defaultName,
        age: 21,
        niches: [],
        source: null,
        ...saved,
      };
  } catch {
    /* sem armazenamento: começa do zero */
  }
  return { step: 0, name: defaultName, age: 21, niches: [], source: null };
}

export default function CreatorOnboarding({ defaultName }: { defaultName: string }) {
  // Só monta no browser: as respostas vêm do sessionStorage.
  const hydrated = useHydrated();
  return (
    <div className="nuvi-ui relative min-h-dvh overflow-hidden bg-(--nv-panel) font-sans text-(--nv-text)">
      {/* Fundo parado: a altura é a do ecrã inteiro (lvh), por isso não muda nem salta quando a
          barra do browser encolhe ou o teclado abre no telemóvel. */}
      <div aria-hidden className="pointer-events-none fixed inset-x-0 top-0 h-lvh">
        <div className="absolute inset-0 bg-[url(/criador-bg.jpg)] bg-cover bg-[50%_85%] opacity-95 dark:opacity-30" />
        <div className="absolute inset-x-0 bottom-0 h-1/3 bg-gradient-to-t from-(--nv-panel)/70 to-transparent" />
      </div>
      {hydrated && <Wizard defaultName={defaultName} />}
    </div>
  );
}

function Wizard({ defaultName }: { defaultName: string }) {
  const [a, setA] = useState<Answers>(() => loadAnswers(defaultName));
  const router = useRouter();
  const headingRef = useRef<HTMLHeadingElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const step = Math.min(Math.max(0, a.step), STEPS.length - 1);
  const id = STEPS[step];

  useEffect(() => {
    try {
      sessionStorage.setItem(storeKey(), JSON.stringify(a));
    } catch {
      /* ignora */
    }
  }, [a]);
  useEffect(() => headingRef.current?.focus(), [step]);

  const set = <K extends keyof Answers>(k: K, v: Answers[K]) => setA((p) => ({ ...p, [k]: v }));
  const go = (n: number) => {
    setError("");
    set("step", n);
  };

  const valid = id === "nome" ? a.name.trim().length >= 2 : id === "nichos" ? a.niches.length > 0 : id === "origem" ? a.source !== null : true;

  const next = async () => {
    if (!valid || busy) return;
    if (step < LAST_QUESTION) return go(step + 1);
    // Último passo com perguntas: cria o perfil e mostra as campanhas.
    setBusy(true);
    const r = await saveProfile({
      name: a.name.trim(),
      age: a.age,
      niches: a.niches,
      source: a.source,
    });
    setBusy(false);
    if (!r.ok) return setError(r.error);
    go(step + 1);
  };

  if (id === "campanhas") {
    return (
      <Welcome
        name={a.name.trim().split(" ")[0]}
        onDone={() => {
          sessionStorage.removeItem(storeKey());
          router.replace("/criador");
        }}
      />
    );
  }

  const total = LAST_QUESTION + 1;
  return (
    <form
      className="contents"
      onSubmit={(e) => {
        e.preventDefault();
        next();
      }}
    >
      <Frame
        footer={
          <>
            {error && <Notice>{error}</Notice>}
            <PrimaryButton type="submit" loading={busy} loadingText="A criar o teu perfil…" aria-disabled={!valid} className={valid ? "" : idleBtn}>
              {step === LAST_QUESTION ? "Concluir" : "Continuar"}
            </PrimaryButton>
          </>
        }
      >
        <div className="flex items-center gap-3">
          {step > 0 ? (
            <button
              type="button"
              onClick={() => go(step - 1)}
              aria-label="Passo anterior"
              className="lg-control flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-full text-(--nv-text-2) hover:text-(--nv-text)"
            >
              <HugeiconsIcon icon={ArrowLeft01Icon} size={17} strokeWidth={2} />
            </button>
          ) : (
            <span className="h-9 w-9 shrink-0" />
          )}
          <div
            role="progressbar"
            aria-label="Progresso"
            aria-valuemin={1}
            aria-valuemax={total}
            aria-valuenow={step + 1}
            className="flex flex-1 gap-1.5"
          >
            {Array.from({ length: total }, (_, i) => (
              <span
                key={i}
                className={`h-1.5 flex-1 rounded-full transition-colors duration-500 motion-reduce:transition-none ${i <= step ? "bg-nuvi" : "bg-(--nv-fill)"}`}
              />
            ))}
          </div>
          <span className="w-9 shrink-0 text-right text-[12.5px] font-semibold text-(--nv-text-2) tabular-nums">
            {step + 1}/{total}
          </span>
        </div>

        <div key={id} className="nuvi-step flex flex-1 flex-col justify-center py-8 sm:py-10">
          {id === "nome" && (
            <Question
              headingRef={headingRef}
              icon={<NameAvatar name={a.name} />}
              title="Como te chamas?"
              subtitle="É assim que as marcas te vão ver."
            >
              <input
                autoFocus
                value={a.name}
                maxLength={60}
                autoComplete="name"
                aria-label="O teu nome"
                placeholder="O teu nome"
                onChange={(e) => set("name", e.target.value)}
                className="sq h-14 w-full rounded-[18px] bg-(--nv-bg) px-5 text-center text-[18px] font-semibold text-(--nv-text) shadow-[0_0_0_1px_var(--nv-line-strong)] outline-none transition-shadow placeholder:font-medium placeholder:text-(--nv-text-2) focus:shadow-[0_0_0_2px_#4EA7EB,0_0_0_6px_rgba(78,167,235,0.16)]"
              />
            </Question>
          )}

          {id === "idade" && (
            <Question headingRef={headingRef} title="Quantos anos tens?" subtitle="Algumas campanhas são só para maiores de 18.">
              <AgePicker value={a.age} onChange={(v) => set("age", v)} />
            </Question>
          )}

          {id === "nichos" && (
            <Question
              headingRef={headingRef}
              title="Sobre o que publicas?"
              subtitle={`Escolhe até ${MAX_NICHES}. As marcas usam isto para te encontrar.`}
            >
              <NichePicker value={a.niches} onChange={(v) => set("niches", v)} />
            </Question>
          )}

          {id === "marcas" && (
            <Explainer
              headingRef={headingRef}
              title="Cria para marcas de Angola"
              points={[
                "Recebes um briefing simples, com o valor em Kwanzas.",
                "Gravas com o teu telemóvel e envias na Nuvi.",
                "A marca aprova e o vídeo conta para ti.",
              ]}
              art={<ArtApproved />}
            />
          )}

          {id === "rotina" && (
            <Explainer
              headingRef={headingRef}
              title="Publica com regularidade"
              points={["Um ou dois vídeos por dia para as tuas campanhas.", "Cada vídeo é mais uma hipótese de chegar longe."]}
              art={<ArtCalendar />}
            />
          )}

          {id === "kwanzas" && (
            <Explainer
              headingRef={headingRef}
              title="Ganha em Kwanzas"
              points={["Por vídeo aprovado, por campanha ou por visualizações.", "Acompanhas tudo na tua Carteira da Nuvi."]}
              art={<ArtWallet />}
            />
          )}

          {id === "origem" && (
            <Question headingRef={headingRef} title="Como conheceste a Nuvi?" subtitle="Escolhe uma. Ajuda-nos a chegar a mais criadores.">
              <div role="radiogroup" aria-label="Como conheceste a Nuvi" className="grid grid-cols-2 gap-2.5">
                {SOURCES.map((s) => {
                  const sel = a.source === s.id;
                  const app = APP_SOURCES[s.id];
                  const icon = OTHER_SOURCE_ICON[s.id];
                  return (
                    <button key={s.id} type="button" role="radio" aria-checked={sel} onClick={() => set("source", s.id)} className={choiceCls(sel)}>
                      {app ? <AppIcon id={app} size={26} /> : icon && <ChoiceIcon icon={icon} selected={sel} />}
                      <span className="truncate">{s.label}</span>
                    </button>
                  );
                })}
              </div>
            </Question>
          )}
        </div>
      </Frame>
    </form>
  );
}

/** Botão principal ainda sem efeito: cinzento, para não parecer avariado. */
const idleBtn = "!cursor-not-allowed !bg-none !bg-(--nv-fill) !text-(--nv-text-2) !shadow-none";

/** O cartão do onboarding sobre o céu da Nuvi: conteúdo e botão dentro do cartão. */
function Frame({ children, footer }: { children: ReactNode; footer: ReactNode }) {
  return (
    <div className="relative z-10 flex min-h-dvh flex-col px-3 pt-4 pb-3 sm:px-6 sm:pt-7 sm:pb-10">
      <div className="sq mx-auto mt-2 flex w-full max-w-[600px] flex-1 flex-col rounded-[32px] bg-(--nv-solid)/92 p-5 shadow-[0_0_0_0.5px_rgba(15,23,42,0.08),0_30px_80px_-30px_rgba(0,70,150,0.45)] backdrop-blur-xl sm:mt-10 sm:flex-none sm:p-9">
        <div className="flex flex-1 flex-col">{children}</div>
        <div className="mt-6 flex flex-col items-center gap-3">{footer}</div>
      </div>
    </div>
  );
}

/* ---------------- Perguntas ---------------- */

const choiceCls = (sel: boolean) =>
  `sq flex min-h-[58px] cursor-pointer items-center gap-3 rounded-[18px] px-3.5 text-left text-[14.5px] font-semibold transition-all ${
    sel
      ? "bg-(--nv-accent-soft) text-(--nv-text) shadow-[0_0_0_2px_#4EA7EB]"
      : "bg-white text-(--nv-text) shadow-[0_1px_2px_rgba(15,40,80,0.05),0_6px_18px_-8px_rgba(0,70,150,0.22)] hover:shadow-[0_1px_2px_rgba(15,40,80,0.06),0_10px_24px_-8px_rgba(0,70,150,0.3)] dark:bg-(--nv-fill) dark:shadow-none"
  }`;

/** Ícone de vidro da Jiggicons; escolhido, passa a um visto no círculo azul. */
function ChoiceIcon({ icon: Icon, selected }: { icon: JiggiconComponent; selected: boolean }) {
  return selected ? (
    <span aria-hidden className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-nuvi text-white">
      <HugeiconsIcon icon={Tick02Icon} size={16} strokeWidth={2.1} />
    </span>
  ) : (
    <span aria-hidden className="flex h-8 w-8 shrink-0 items-center justify-center">
      <Icon variant="glass" size={28} />
    </span>
  );
}

/** Como nas marcas: silhueta no círculo azul e, ao escrever, a inicial do nome. */
function NameAvatar({ name }: { name: string }) {
  return (
    <span className="nuvi-tick mx-auto mb-5 block w-fit">
      <Avatar profile={{ name, photo: null }} size={64} />
    </span>
  );
}

function Question({
  title,
  subtitle,
  icon,
  children,
  headingRef,
}: {
  title: string;
  subtitle: string;
  icon?: ReactNode;
  children: ReactNode;
  headingRef: React.RefObject<HTMLHeadingElement | null>;
}) {
  return (
    <section className="text-center">
      {icon}
      <h1 ref={headingRef} tabIndex={-1} className="text-[28px] leading-[1.12] font-bold tracking-[-0.03em] text-balance outline-none sm:text-[32px]">
        {title}
      </h1>
      <p className="mt-2 text-[15px] text-(--nv-text-2)">{subtitle}</p>
      <div className="mt-8 text-left">{children}</div>
    </section>
  );
}

export function AgePicker({ value, onChange, compact = false }: { value: number; onChange: (v: number) => void; compact?: boolean }) {
  const pct = ((value - MIN_AGE) / (MAX_AGE - MIN_AGE)) * 100;
  return (
    <div className="text-center">
      <p aria-hidden className={`font-title leading-none font-bold tracking-[-0.04em] tabular-nums ${compact ? "text-[44px]" : "text-[88px]"}`}>
        {value >= MAX_AGE ? `${MAX_AGE}+` : value}
      </p>
      <input
        type="range"
        min={MIN_AGE}
        max={MAX_AGE}
        value={value}
        aria-label="Idade"
        aria-valuetext={value >= MAX_AGE ? `${MAX_AGE} ou mais anos` : `${value} anos`}
        onChange={(e) => onChange(Number(e.target.value))}
        className={`nuvi-range nuvi-range-fill w-full ${compact ? "mt-4" : "mt-8"}`}
        style={{ "--fill": `${pct}%` } as React.CSSProperties}
      />
      <div aria-hidden className="mt-2 flex justify-between text-[12.5px] font-semibold text-(--nv-text-2)">
        <span>{MIN_AGE}</span>
        <span>30</span>
        <span>45</span>
        <span>{MAX_AGE}+</span>
      </div>
    </div>
  );
}

export function NichePicker({ value, onChange }: { value: NicheId[]; onChange: (v: NicheId[]) => void }) {
  const full = value.length >= MAX_NICHES;
  return (
    <div role="group" aria-label="Nichos" className="grid grid-cols-1 gap-2.5 min-[420px]:grid-cols-2">
      {NICHES.map((n) => {
        const sel = value.includes(n.id);
        return (
          <button
            key={n.id}
            type="button"
            aria-pressed={sel}
            disabled={!sel && full}
            onClick={() => onChange(sel ? value.filter((x) => x !== n.id) : [...value, n.id])}
            className={`${choiceCls(sel)} disabled:cursor-not-allowed disabled:opacity-70 disabled:[&_span:first-child]:bg-(--nv-fill) disabled:[&_span:first-child]:text-(--nv-text-2)`}
          >
            <ChoiceIcon icon={NICHE_GLASS[n.id]} selected={sel} />
            <span className="truncate">{n.label}</span>
          </button>
        );
      })}
    </div>
  );
}

/* ---------------- Como funciona ---------------- */

function Explainer({
  title,
  points,
  art,
  headingRef,
}: {
  title: string;
  points: string[];
  art: ReactNode;
  headingRef: React.RefObject<HTMLHeadingElement | null>;
}) {
  return (
    <section className="flex flex-col items-center gap-8">
      <div aria-hidden className="w-full max-w-[360px]">
        {art}
      </div>
      <div className="w-full">
        <h1
          ref={headingRef}
          tabIndex={-1}
          className="text-center text-[28px] leading-[1.12] font-bold tracking-[-0.03em] text-balance outline-none sm:text-[32px]"
        >
          {title}
        </h1>
        <ul className="mt-5 flex flex-col gap-2.5">
          {points.map((p, i) => (
            <li
              key={p}
              className="nuvi-rise flex items-start gap-3 rounded-[16px] bg-white px-4 py-3 text-[14.5px] font-medium text-(--nv-text-2) shadow-[0_1px_2px_rgba(15,40,80,0.05),0_6px_18px_-8px_rgba(0,70,150,0.22)] dark:bg-(--nv-fill) dark:shadow-none"
              style={{ "--d": `${450 + i * 110}ms` } as React.CSSProperties}
            >
              <HugeiconsIcon icon={CheckmarkCircle02Icon} size={20} strokeWidth={2} className="mt-px shrink-0 text-(--nv-accent)" />
              {p}
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

const artCard = "lg-surface sq rounded-[24px] p-4 shadow-[0_24px_50px_-28px_rgba(0,80,160,0.55)]";

/** Conta de 0 até `target` (as ilustrações ganham vida). Com "reduzir movimento", mostra logo o fim. */
function useCountUp(target: number, ms: number, delay = 0) {
  const [n, setN] = useState(0);
  useEffect(() => {
    let raf = 0;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const t = setTimeout(() => {
      if (reduce) return setN(target);
      const start = performance.now();
      const tick = (now: number) => {
        const p = Math.min(1, (now - start) / ms);
        setN(Math.round(target * (1 - Math.pow(1 - p, 3))));
        if (p < 1) raf = requestAnimationFrame(tick);
      };
      raf = requestAnimationFrame(tick);
    }, reduce ? 0 : delay);
    return () => {
      clearTimeout(t);
      cancelAnimationFrame(raf);
    };
  }, [target, ms, delay]);
  return n;
}

/** Um vídeo aprovado e o valor ganho. Ilustração: não são dados reais. */
function ArtApproved() {
  const kz = useCountUp(15000, 900, 350);
  return (
    <div className="relative flex items-end justify-center gap-3">
      <div className="nuvi-rise">
        <div className="nuvi-float sq relative h-[190px] w-[128px] -rotate-3 overflow-hidden rounded-[26px] bg-[linear-gradient(165deg,#9fd3ff,#4EA7EB_55%,#1f78c8)] shadow-[0_24px_50px_-24px_rgba(0,80,160,0.7)] ring-4 ring-white/80 dark:ring-white/10">
          <span className="absolute top-1/2 left-1/2 flex h-11 w-11 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full bg-white/30 text-white backdrop-blur-sm">
            <HugeiconsIcon icon={PlayIcon} size={20} strokeWidth={2.2} />
          </span>
          <span
            className="nuvi-tick absolute inset-x-3 bottom-3 flex items-center justify-center gap-1.5 rounded-full bg-white py-1.5 text-[12px] font-bold text-(--nv-success)"
            style={{ "--d": "650ms" } as React.CSSProperties}
          >
            <HugeiconsIcon icon={CheckmarkCircle02Icon} size={15} strokeWidth={2.4} />
            Aprovado
          </span>
        </div>
      </div>
      <div className="nuvi-rise" style={{ "--d": "180ms" } as React.CSSProperties}>
        <div className={`${artCard} nuvi-float w-[170px] rotate-2`} style={{ "--d": "1.2s" } as React.CSSProperties}>
          <p className="text-[12px] font-semibold text-(--nv-text-2)">Por vídeo</p>
          <p className="mt-1 text-[22px] font-bold tracking-[-0.02em] tabular-nums">{kz.toLocaleString("pt-PT")} Kz</p>
          <p
            className="nuvi-tick mt-3 inline-flex rounded-full bg-[#34C759]/15 px-2.5 py-1 text-[12px] font-bold text-(--nv-success)"
            style={{ "--d": "1000ms" } as React.CSSProperties}
          >
            + 3 aprovados
          </p>
        </div>
      </div>
    </div>
  );
}

/** Um mês com dias publicados. Ilustração. */
function ArtCalendar() {
  const order = [1, 2, 3, 5, 6, 8, 9, 10, 12, 13, 15, 16, 17, 19, 20];
  const posted = new Set(order);
  const STEP = 70;
  const count = useCountUp(order.length, order.length * STEP, 250);
  return (
    <div className={`${artCard} nuvi-rise mx-auto max-w-[300px]`}>
      <div className="flex items-center gap-2.5">
        <span className="flex h-10 w-10 items-center justify-center rounded-full bg-[#FF9500]/15 text-[#FF9500]">
          <HugeiconsIcon icon={Calendar03Icon} size={20} strokeWidth={2} />
        </span>
        <p className="w-8 text-[26px] font-bold tabular-nums">{count}</p>
        <p className="text-[13px] font-semibold text-(--nv-text-2)">dias publicados</p>
      </div>
      <div className="mt-3 grid grid-cols-7 gap-1.5">
        {Array.from({ length: 21 }, (_, i) => i + 1).map((d) => (
          <span key={d} className="relative flex aspect-square items-center justify-center rounded-[8px] bg-(--nv-fill) text-[10.5px] font-bold text-(--nv-text-2)">
            {d}
            {posted.has(d) && (
              <span
                className="nuvi-tick absolute inset-0 flex items-center justify-center rounded-[8px] bg-nuvi text-white"
                style={{ "--d": `${250 + order.indexOf(d) * STEP}ms` } as React.CSSProperties}
              >
                {d}
              </span>
            )}
          </span>
        ))}
      </div>
    </div>
  );
}

/** A Carteira em Kwanzas e os meios de pagamento angolanos. Ilustração: entra, conta e mostra de onde vem. */
function ArtWallet() {
  const total = useCountUp(85000, 1100, 300);
  const d = (ms: number) => ({ "--d": `${ms}ms` }) as React.CSSProperties;
  return (
    <div className="nuvi-rise">
      <div className={`${artCard} nuvi-float mx-auto max-w-[320px]`} style={d(1600)}>
        <p className="flex items-center gap-2 text-[13px] font-semibold text-(--nv-text-2)">
          <HugeiconsIcon icon={Wallet01Icon} size={17} strokeWidth={2} />
          Carteira
        </p>
        <p className="mt-1 text-[32px] font-bold tracking-[-0.03em] text-(--nv-success) tabular-nums">{total.toLocaleString("pt-PT")} Kz</p>
        <div className="mt-3 flex flex-wrap gap-2">
          <span className="nuvi-tick rounded-full bg-(--nv-accent-soft) px-2.5 py-1 text-[12px] font-bold text-(--nv-accent)" style={d(650)}>
            Vídeos + 60 000 Kz
          </span>
          <span className="nuvi-tick rounded-full bg-[#34C759]/15 px-2.5 py-1 text-[12px] font-bold text-(--nv-success)" style={d(900)}>
            Visualizações + 25 000 Kz
          </span>
        </div>
        <div className="mt-4 flex items-center gap-2 border-t border-(--nv-line) pt-3">
          {(["multicaixa-express", "unitel-money", "afrimoney"] as const).map((id, i) => (
            <span key={id} className="nuvi-tick" style={d(1150 + i * 120)}>
              <AppIcon id={id} size={24} />
            </span>
          ))}
          <span className="nuvi-rise ml-auto inline-flex items-center gap-1 text-[11.5px] font-semibold text-(--nv-text-2)" style={d(1550)}>
            <HugeiconsIcon icon={Clock01Icon} size={13} strokeWidth={2} />
            Levantas quando quiseres
          </span>
        </div>
      </div>
    </div>
  );
}

/* ---------------- Fim: campanhas ---------------- */

function Welcome({ name, onDone }: { name: string; onDone: () => void }) {
  const { data, error, loading } = useOpenCampaigns();
  const open = (data?.items ?? []).filter((c) => !c.applied).slice(0, 8);
  const [picked, setPicked] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState("");

  const submit = async () => {
    if (picked.length === 0 || busy) return;
    setBusy(true);
    const r = await applyTo(picked);
    setBusy(false);
    if (!r.ok) return setFailed(r.error);
    onDone();
  };

  return (
    <Frame
      footer={
        <>
          {failed && <Notice>{failed}</Notice>}
          {open.length > 0 ? (
            <>
              <PrimaryButton
                type="button"
                onClick={submit}
                loading={busy}
                loadingText="A enviar…"
                aria-disabled={picked.length === 0}
                className={picked.length ? "" : idleBtn}
              >
                {picked.length === 0
                  ? "Escolhe uma campanha"
                  : picked.length === 1
                    ? "Candidatar-me a 1 campanha"
                    : `Candidatar-me a ${picked.length} campanhas`}
              </PrimaryButton>
              <button type="button" onClick={onDone} className="cursor-pointer text-[14px] font-semibold text-(--nv-accent) hover:underline">
                Saltar por agora
              </button>
            </>
          ) : (
            <PrimaryButton type="button" onClick={onDone}>
              Ir para o Início
            </PrimaryButton>
          )}
        </>
      }
    >
      <Confetti />
      <div className="nuvi-step">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-(--nv-accent-soft) px-3 py-1 text-[12.5px] font-bold text-(--nv-accent)">
          <HugeiconsIcon icon={CheckmarkCircle02Icon} size={15} strokeWidth={2.2} />
          Perfil criado
        </span>
        <h1 className="mt-3 text-[30px] leading-[1.1] font-bold tracking-[-0.03em] sm:text-[34px]">Estás dentro, {name}</h1>

        <h2 className="mt-9 text-[19px] font-bold tracking-[-0.02em]">Campanhas abertas agora</h2>
        <p className="mt-0.5 text-[14px] text-(--nv-text-2)">{open.length > 0 ? "Escolhe as que quiseres." : " "}</p>

        <div className="mt-4">
          {loading ? (
            <div className="grid gap-2.5 sm:grid-cols-2">
              {[0, 1, 2, 3].map((i) => (
                <div key={i} className="lg-surface sq h-[104px] animate-pulse rounded-[22px] motion-reduce:animate-none" />
              ))}
            </div>
          ) : open.length > 0 ? (
            <div role="group" aria-label="Campanhas abertas" className="grid gap-2.5 sm:grid-cols-2">
              {open.map((c) => (
                <PickCard
                  key={c.id}
                  campaign={c}
                  selected={picked.includes(c.id)}
                  onToggle={() => setPicked((p) => (p.includes(c.id) ? p.filter((x) => x !== c.id) : [...p, c.id]))}
                />
              ))}
            </div>
          ) : (
            <div className="lg-surface sq flex flex-col items-center rounded-[24px] px-6 py-10 text-center">
              <GlassIcon name="clock" size={65} />
              <p className="mt-4 text-[16px] font-bold">
                {error ? "Não foi possível carregar as campanhas" : "As marcas ainda estão a preparar as campanhas"}
              </p>
              <p className="mt-1 max-w-[340px] text-[14px] text-(--nv-text-2)">
                {error ? "Vais encontrá-las em Explorar." : "Quando abrirem, aparecem no teu Início e em Explorar."}
              </p>
            </div>
          )}
        </div>
      </div>
    </Frame>
  );
}

function PickCard({ campaign, selected, onToggle }: { campaign: OpenCampaign; selected: boolean; onToggle: () => void }) {
  return (
    <button type="button" aria-pressed={selected} onClick={onToggle} className={`${choiceCls(selected)} !items-center !gap-3.5 !p-3.5`}>
      <CampaignThumb campaign={campaign} size={56} />
      <span className="min-w-0 flex-1">
        <span className="block truncate text-[12px] font-semibold text-(--nv-text-2)">{campaign.brand}</span>
        <span className="line-clamp-2 block text-[15px] leading-snug font-bold">{campaign.name}</span>
        <Pay campaign={campaign} className="mt-0.5 !text-[13px]" />
      </span>
      <span
        aria-hidden
        className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full transition-colors ${
          selected ? "bg-nuvi text-white" : "shadow-[inset_0_0_0_2px_var(--nv-line-strong)]"
        }`}
      >
        {selected && <HugeiconsIcon icon={Tick02Icon} size={15} strokeWidth={2.6} />}
      </span>
    </button>
  );
}
