"use client";

import GlassIcon, { type GlassIconName } from "@/app/components/dashboard/GlassIcon";
import Link from "next/link";
import type { ReactNode } from "react";
import { HugeiconsIcon, type IconSvgElement } from "@hugeicons/react";
import {
  Airplane01Icon,
  ArrowLeft02Icon,
  ArrowRight01Icon,
  Camera01Icon,
  Coffee02Icon,
  CrownIcon,
  FavouriteIcon,
  Home01Icon,
  LaptopIcon,
  Megaphone01Icon,
  Money03Icon,
  Mortarboard01Icon,
  MusicNote01Icon,
  SmartPhone01Icon,
  SparklesIcon,
  Tv01Icon,
  ShoppingBag01Icon,
} from "@hugeicons/core-free-icons";
import { payOf, type NicheId, type OpenCampaign } from "@/lib/creator-model";

// Peças partilhadas pelos ecrãs do criador.

export const NICHE_ICON: Record<NicheId, typeof SparklesIcon> = {
  social: SmartPhone01Icon,
  financas: Money03Icon,
  entretenimento: Tv01Icon,
  musica: MusicNote01Icon,
  saude: FavouriteIcon,
  educacao: Mortarboard01Icon,
  viagens: Airplane01Icon,
  estilo: SparklesIcon,
  tecnologia: LaptopIcon,
  foto: Camera01Icon,
  comida: Coffee02Icon,
  familia: Home01Icon,
  moda: ShoppingBag01Icon,
  outros: Megaphone01Icon,
};

/** Capa da campanha ou, sem capa, a inicial da marca num fundo azul. */
export function CampaignThumb({ campaign, size = 52 }: { campaign: Pick<OpenCampaign, "cover" | "brand">; size?: number }) {
  return campaign.cover ? (
    // A capa vem da própria Nuvi (/api/creator/campaigns/:id/cover), já reduzida pela marca.
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={campaign.cover}
      alt=""
      width={size}
      height={size}
      loading="lazy"
      className="sq shrink-0 rounded-[14px] object-cover shadow-[0_0_0_1px_var(--nv-line)]"
      style={{ width: size, height: size }}
    />
  ) : (
    <span
      aria-hidden
      className="sq flex shrink-0 items-center justify-center rounded-[14px] bg-[linear-gradient(160deg,#5DB6F5,#0076E8)] font-bold text-white"
      style={{ width: size, height: size, fontSize: size * 0.4 }}
    >
      {campaign.brand.trim().charAt(0).toUpperCase() || "N"}
    </span>
  );
}

/** "10 000 Kz por vídeo". */
export function Pay({ campaign, className = "" }: { campaign: Parameters<typeof payOf>[0]; className?: string }) {
  const pay = payOf(campaign);
  return (
    <p className={`text-[14px] ${className}`}>
      <span className="font-bold text-(--nv-text) tabular-nums">{pay.value}</span>
      {pay.unit && <span className="text-(--nv-text-2)"> {pay.unit}</span>}
    </p>
  );
}

/**
 * Design system da área do criador. Regras:
 * - Azul de preenchimento (botões, anéis, progresso): #4EA7EB (bg-nuvi). Texto e ícones de destaque: --nv-accent.
 * - Cartão: raio 24. Dentro de um cartão (linhas, mosaicos): raio 18. Campos: raio 14. Botões e pílulas: redondos.
 * - Ícones em círculo azul-claro. Títulos: página 28/32, secção 17, cartão 15, texto 14, detalhe 12.5.
 */
export const ui = {
  card: "sq rounded-[24px] bg-(--nv-solid) shadow-[0_0_0_1px_var(--nv-line),0_12px_32px_-20px_rgba(0,50,110,0.45)]",
  cardHover: "transition-shadow hover:shadow-[0_0_0_1px_var(--nv-line-strong),0_12px_32px_-20px_rgba(0,50,110,0.45)]",
  tile: "sq rounded-[18px] bg-(--nv-solid) shadow-[0_0_0_1px_var(--nv-line)]",
  tileHover: "transition-shadow hover:shadow-[0_0_0_1px_var(--nv-line-strong)]",
  pageTitle: "text-[28px] font-bold tracking-[-0.03em] sm:text-[32px]",
  link: "text-[13.5px] font-semibold text-(--nv-accent) hover:underline",
  icon: "flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-(--nv-accent-soft) text-(--nv-accent)",
  label: "mb-2 block text-[13.5px] font-semibold text-(--nv-text)",
  field:
    "sq h-12 w-full rounded-[14px] bg-(--nv-bg) px-4 text-[15px] font-medium text-(--nv-text) shadow-[0_0_0_1px_var(--nv-line-strong)] outline-none transition-shadow placeholder:text-(--nv-text-2) focus:shadow-[0_0_0_2px_#4EA7EB,0_0_0_6px_rgba(78,167,235,0.16)]",
  /** Botão secundário: branco com contorno. */
  secondaryBtn:
    "sq inline-flex h-11 shrink-0 cursor-pointer items-center justify-center gap-2 rounded-full bg-(--nv-solid) px-5 text-[14.5px] font-semibold text-(--nv-text) shadow-[0_0_0_1px_var(--nv-line-strong),0_2px_8px_-4px_var(--nv-shadow)] transition-colors hover:bg-(--nv-fill)",
  /** Botão de contorno azul (ligar uma rede, escolher). */
  outlineBtn:
    "sq inline-flex h-9 shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-full bg-(--nv-solid) px-4 text-[13.5px] font-semibold text-[#4EA7EB] shadow-[inset_0_0_0_1.5px_#4EA7EB] transition-colors hover:bg-(--nv-accent-soft)",
  /** O mesmo botão depois de escolhido. */
  outlineBtnOn:
    "sq inline-flex h-9 shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-full bg-nuvi px-4 text-[13.5px] font-semibold text-white shadow-[inset_0_0_10px_rgba(255,255,255,0.35)]",
  /** Botão redondo só com ícone (fechar, mais). */
  iconBtn:
    "flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-full bg-(--nv-solid) text-(--nv-text) shadow-[0_0_0_1px_var(--nv-line-strong),0_2px_8px_-4px_var(--nv-shadow)] transition-colors hover:bg-(--nv-fill)",
  track: "h-2 overflow-hidden rounded-full bg-(--nv-fill)",
  fill: "block h-full rounded-full bg-nuvi transition-[width] duration-500 motion-reduce:transition-none",
} as const;

/** Hexágono do nível, com a cor do nível. */
export function LevelGem({ color, size = 22 }: { color: string; size?: number }) {
  return (
    <svg aria-hidden width={size} height={size} viewBox="0 0 24 24" className="shrink-0">
      <path d="M12 1.8 21 7v10l-9 5.2L3 17V7z" fill={color} />
      <path d="M12 5.2 18 8.6v6.8L12 18.8 6 15.4V8.6z" fill="#fff" fillOpacity="0.28" />
      <path d="M12 8.4 15 10.2v3.6L12 15.6 9 13.8v-3.6z" fill="#fff" fillOpacity="0.55" />
    </svg>
  );
}

/** Seta das linhas que abrem outra página. */
export const Chevron = () => <HugeiconsIcon icon={ArrowRight01Icon} size={18} strokeWidth={2} aria-hidden className="shrink-0 text-(--nv-text-2)" />;

/** Conteúdo de uma linha: ícone em círculo, título e detalhe. `tone` só para estados (sucesso, aviso). */
export function RowText({ icon, tone, title, body }: { icon: IconSvgElement; tone?: string; title: ReactNode; body?: ReactNode }) {
  return (
    <>
      <span aria-hidden className={ui.icon} style={tone ? { background: `${tone}1f`, color: tone } : undefined}>
        <HugeiconsIcon icon={icon} size={20} strokeWidth={1.9} />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-[15px] font-bold text-(--nv-text)">{title}</span>
        {body && <span className="block truncate text-[12.5px] text-(--nv-text-2)">{body}</span>}
      </span>
    </>
  );
}

/** Barra de progresso, sempre no azul Nuvi. */
export function Progress({ value, label, className = "" }: { value: number; label: string; className?: string }) {
  const pct = Math.round(Math.min(1, Math.max(0, value)) * 100);
  return (
    <div role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct} className={`${ui.track} ${className}`}>
      <span className={ui.fill} style={{ width: `${Math.max(4, pct)}%` }} />
    </div>
  );
}

/** Título de página. */
export function PageTitle({ children, text }: { children: ReactNode; text?: string }) {
  return (
    <div>
      <h1 className={ui.pageTitle}>{children}</h1>
      {text && <p className="mt-1 text-[14.5px] text-(--nv-text-2)">{text}</p>}
    </div>
  );
}

/** Título com o botão redondo de voltar (Atividade, Ofensiva) e uma ação à direita. */
export function BackTitle({ href, children, action }: { href: string; children: ReactNode; action?: ReactNode }) {
  return (
    <div className="flex items-center gap-3">
      <Link
        href={href}
        aria-label="Voltar"
        className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-(--nv-solid) text-(--nv-text) shadow-[0_0_0_1px_var(--nv-line),0_4px_12px_-6px_var(--nv-shadow)] transition-transform active:scale-95"
      >
        <HugeiconsIcon icon={ArrowLeft02Icon} size={20} strokeWidth={2} />
      </Link>
      <h1 className={`${ui.pageTitle} min-w-0 flex-1 truncate`}>{children}</h1>
      {action}
    </div>
  );
}

/** Pílulas de filtro, como em Atividade e Explorar: a escolhida fica azul clara com contorno. */
export function FilterPills<T extends string>({
  label,
  value,
  onChange,
  items,
}: {
  label: string;
  value: T;
  onChange: (v: T) => void;
  items: { id: T; label: string; count?: number }[];
}) {
  return (
    <div role="radiogroup" aria-label={label} className="-mx-1 flex gap-2 overflow-x-auto px-1 py-1 [scrollbar-width:none]">
      {items.map((i) => {
        const on = i.id === value;
        return (
          <button
            key={i.id}
            type="button"
            role="radio"
            aria-checked={on}
            onClick={() => onChange(i.id)}
            className={`sq inline-flex h-10 shrink-0 cursor-pointer items-center gap-1.5 rounded-full px-4 text-[14px] font-semibold transition-shadow ${
              on
                ? "bg-(--nv-accent-soft) text-[#0A84D6] shadow-[0_0_0_2px_#4EA7EB] dark:text-[#7CC4F5]"
                : "bg-(--nv-solid) text-(--nv-text) shadow-[0_0_0_1px_var(--nv-line),0_3px_10px_-6px_var(--nv-shadow)] hover:shadow-[0_0_0_1px_var(--nv-line-strong)]"
            }`}
          >
            {i.label}
            {i.count !== undefined && i.count > 0 && <span className="text-[12px] opacity-60 tabular-nums">{i.count}</span>}
          </button>
        );
      })}
    </div>
  );
}

/** Título de secção da área do criador. */
export function Section({ title, action, children }: { title: string; action?: ReactNode; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-3">
      <div className="flex items-end justify-between gap-3 px-1">
        <h2 className="text-[17px] font-bold tracking-[-0.02em] text-(--nv-text)">{title}</h2>
        {action}
      </div>
      {children}
    </section>
  );
}

/** Cartão branco: a base de todos os blocos. */
export function Panel({ className = "", children }: { className?: string; children: ReactNode }) {
  return <div className={`${ui.card} p-4 sm:p-5 ${className}`}>{children}</div>;
}

/** Estado vazio com um ícone de vidro da marca (vídeo, mensagem, campanhas…). */
export function NuviEmpty({ icon = "video", title, text, action }: { icon?: GlassIconName; title: string; text?: string; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center px-6 py-10 text-center">
      <GlassIcon name={icon} />
      <p className="mt-4 text-[18px] font-bold tracking-[-0.02em]">{title}</p>
      {text && <p className="mt-1 max-w-[340px] text-[13.5px] leading-relaxed text-(--nv-text-2)">{text}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

/** Separadores em pílula, com o número de cada um. */
export function Segmented<T extends string>({
  value,
  onChange,
  items,
  label,
}: {
  value: T;
  onChange: (v: T) => void;
  items: { id: T; label: string; count?: number }[];
  label: string;
}) {
  return (
    <div
      role="tablist"
      aria-label={label}
      className="inline-flex max-w-full gap-0.5 overflow-x-auto rounded-full bg-(--nv-fill) p-1 [scrollbar-width:none]"
    >
      {items.map((it) => {
        const on = it.id === value;
        return (
          <button
            key={it.id}
            type="button"
            role="tab"
            aria-selected={on}
            onClick={() => onChange(it.id)}
            className={`h-9 shrink-0 cursor-pointer rounded-full px-4 text-[13.5px] font-semibold whitespace-nowrap transition-colors ${
              on
                ? "bg-(--nv-solid) text-(--nv-text) shadow-[0_0_0_0.5px_var(--nv-line),0_2px_6px_-2px_var(--nv-shadow)]"
                : "text-(--nv-text-2) hover:text-(--nv-text)"
            }`}
          >
            {it.label}
            {it.count !== undefined && <span className="ml-1.5 text-(--nv-text-2) tabular-nums">{it.count}</span>}
          </button>
        );
      })}
    </div>
  );
}

/** Número com rótulo, para os blocos de desempenho. */
export function Stat({ icon, tone, value, label }: { icon: ReactNode; tone: string; value: ReactNode; label: string }) {
  return (
    <div className={`${ui.tile} p-4`}>
      <span aria-hidden className="flex h-10 w-10 items-center justify-center rounded-full" style={{ background: `${tone}1f`, color: tone }}>
        {icon}
      </span>
      <p className="mt-3 truncate text-[22px] leading-none font-bold tracking-[-0.02em] tabular-nums">{value}</p>
      <p className="mt-1.5 text-[12.5px] font-medium text-(--nv-text-2)">{label}</p>
    </div>
  );
}

/** Separador sublinhado (secções de uma página). Para filtros usa o Segmented. */
export const tabCls = (on: boolean) =>
  `relative flex-1 cursor-pointer px-2 pt-1 pb-3.5 text-center text-[14.5px] whitespace-nowrap transition-colors ${
    on ? "font-bold text-(--nv-text)" : "font-medium text-(--nv-text-2) hover:text-(--nv-text)"
  }`;
export const TabMark = () => <span aria-hidden className="absolute inset-x-3 bottom-0 h-[2.5px] rounded-full bg-nuvi" />;

const PROFILE_TABS = [
  { href: "/criador/perfil", label: "Perfil" },
  { href: "/criador/carteira", label: "Dinheiro" },
  { href: "/criador/nivel", label: "Progresso" },
] as const;

/** Separadores do Perfil: Perfil, Dinheiro e Progresso. */
export function ProfileTabs({ current }: { current: (typeof PROFILE_TABS)[number]["href"] }) {
  return (
    <nav aria-label="Perfil" className="flex border-b border-(--nv-line)">
      {PROFILE_TABS.map((t) => {
        const on = t.href === current;
        return (
          <Link key={t.href} href={t.href} aria-current={on ? "page" : undefined} className={tabCls(on)}>
            {t.label}
            {on && <TabMark />}
          </Link>
        );
      })}
    </nav>
  );
}

/** Fundo creme e coroa laranja: o convite para melhorar o perfil (barra lateral e Conta). */
export const upgradeCard =
  "sq rounded-[18px] bg-[linear-gradient(180deg,#FFFCF3,#FFF5DC)] shadow-[0_0_0_1px_#F6E2AE] dark:bg-[linear-gradient(180deg,rgba(255,170,40,0.12),rgba(255,170,40,0.06))] dark:shadow-[0_0_0_1px_rgba(255,179,64,0.28)]";

export function UpgradeCrown({ size = 26 }: { size?: number }) {
  return <HugeiconsIcon icon={CrownIcon} size={size} strokeWidth={2} className="shrink-0 text-[#FF8A00]" aria-hidden />;
}
