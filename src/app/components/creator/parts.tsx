"use client";

import Image from "next/image";
import type { ReactNode } from "react";
import {
  Airplane01Icon,
  Camera01Icon,
  Coffee02Icon,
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

/**
 * O céu da Nuvi no topo do ecrã, a desvanecer para a cor da página.
 * Decorativo e sem cliques; no modo escuro fica mais discreto.
 */
export function SkyBackground({ height = 520 }: { height?: number }) {
  return (
    <div aria-hidden className="pointer-events-none absolute inset-x-0 top-0 overflow-hidden" style={{ height }}>
      <Image
        src="/criador-bg.jpg"
        alt=""
        fill
        priority
        sizes="100vw"
        className="object-cover object-[50%_75%] opacity-90 dark:opacity-35"
        style={{ maskImage: "linear-gradient(to bottom, #000 35%, transparent)", WebkitMaskImage: "linear-gradient(to bottom, #000 35%, transparent)" }}
      />
    </div>
  );
}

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
      className="sq shrink-0 rounded-[16px] object-cover shadow-[0_0_0_0.5px_var(--nv-line)]"
      style={{ width: size, height: size }}
    />
  ) : (
    <span
      aria-hidden
      className="sq flex shrink-0 items-center justify-center rounded-[16px] bg-[linear-gradient(160deg,#5DB6F5,#0076E8)] font-bold text-white"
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
      {pay.unit && <span className="text-(--nv-text-3)"> {pay.unit}</span>}
    </p>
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

/** Cartão branco em vidro, igual ao do painel da marca. */
export function Panel({ className = "", children }: { className?: string; children: ReactNode }) {
  return <div className={`lg-surface sq rounded-[24px] p-4 sm:p-5 ${className}`}>{children}</div>;
}
