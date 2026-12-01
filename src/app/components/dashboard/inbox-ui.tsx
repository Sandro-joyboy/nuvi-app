"use client";

// Peças comuns a Candidatos, Pedidos e Entregas.
import type { ReactNode } from "react";
import Link from "next/link";
import { PLATFORMS, useCampaigns } from "@/app/components/campaigns/campaigns";
import GlassIcon from "./GlassIcon";
import type { Person } from "./inbox";
import { SelectPill } from "./toolbar";

export const ALL = "todas";

/** Texto onde a pesquisa procura. */
export const searchText = (p: Person, ...more: string[]) => [p.name, `@${p.handle}`, ...more].join(" ");

export const platformName = (id: string) => PLATFORMS.find((p) => p.id === id)?.label ?? id;

export function PersonAvatar({ person, size = 40, className = "" }: { person: Person; size?: number; className?: string }) {
  return (
    <span
      aria-hidden
      className={`flex shrink-0 items-center justify-center overflow-hidden rounded-full bg-(--nv-accent-soft) font-bold text-[#0062C4] dark:text-[#60B5FF] ${className}`}
      style={{ width: size, height: size, fontSize: size * 0.4 }}
    >
      {person.avatar ? (
        // eslint-disable-next-line @next/next/no-img-element -- a origem das fotos ainda não está definida
        <img src={person.avatar} alt="" loading="lazy" className="h-full w-full object-cover" />
      ) : (
        person.name.trim().charAt(0).toUpperCase()
      )}
    </span>
  );
}

/** Escolha da campanha, com as campanhas criadas na Nuvi. */
export function CampaignSelect({ value, onChange }: { value: string; onChange: (id: string) => void }) {
  const campaigns = useCampaigns();
  return (
    <SelectPill
      label="Campanha"
      value={value}
      onChange={onChange}
      options={[
        { id: ALL, label: "Todas as campanhas" },
        ...campaigns.map((c) => ({ id: c.id, label: c.form.name || "Campanha sem nome" })),
      ]}
    />
  );
}

/** Estado vazio. Distingue "ainda não há nada" de "nada corresponde aos filtros". */
export function InboxEmpty({
  icon,
  title,
  body,
  filtered,
}: {
  icon: "profile" | "tick" | "video";
  title: string;
  body: string;
  filtered: boolean;
}) {
  const campaigns = useCampaigns();
  return (
    <div className="flex flex-1 flex-col items-center justify-center px-6 py-16 text-center">
      <GlassIcon name={icon} />
      <h2 className="mt-5 text-[20px] font-bold tracking-[-0.025em]">{filtered ? "Nada encontrado" : title}</h2>
      <p className="mt-1.5 max-w-[340px] text-[13.5px] leading-relaxed text-(--nv-text-3)">
        {filtered ? "Experimenta outra pesquisa, separador ou filtro." : body}
      </p>
      {!filtered && campaigns.length === 0 && (
        <Link href="/campanhas/nova" className="nuvi-btn-sm sq mt-5">
          Criar campanha
        </Link>
      )}
    </div>
  );
}

export function Page({ children }: { children: ReactNode }) {
  return <div className="mx-auto flex w-full max-w-[1360px] flex-1 flex-col gap-5">{children}</div>;
}

/** Barra por cima da lista; o z-index mantém os menus por cima dos cartões. */
export function Toolbar({ children }: { children: ReactNode }) {
  return (
    <div className="relative z-20 flex flex-wrap items-center justify-between gap-3 border-b border-(--nv-line) pb-5">{children}</div>
  );
}
