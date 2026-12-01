// Primitivas do painel: um só sítio para raios, vidro e tipografia.
import Link from "next/link";
import type { ComponentProps, ReactNode } from "react";
import { HugeiconsIcon } from "@hugeicons/react";
import { ArrowUpRight01Icon } from "@hugeicons/core-free-icons";
import { initialOf, type Profile } from "./prefs";

/** Raio do cartão = 28; conteúdo interno usa 20–22 (cantos concêntricos). */
export function Card({ className = "", children, ...props }: ComponentProps<"section">) {
  return (
    <section
      className={`lg-surface sq rounded-[28px] p-5 sm:p-6 ${className}`}
      {...props}
    >
      {children}
    </section>
  );
}

interface SectionHeaderProps {
  id?: string;
  title: string;
  subtitle?: string;
  actions?: ReactNode;
  size?: "md" | "lg";
}

export function SectionHeader({ id, title, subtitle, actions, size = "md" }: SectionHeaderProps) {
  return (
    <div className="flex flex-wrap items-start justify-between gap-3">
      <div className="min-w-0">
        <h2
          id={id}
          className={`font-bold tracking-[-0.022em] text-(--nv-text) ${
            size === "lg" ? "text-[22px] leading-7" : "text-[17px] leading-6"
          }`}
        >
          {title}
        </h2>
        {subtitle && (
          <p className="mt-0.5 text-[12.5px] font-medium text-(--nv-text-3)">{subtitle}</p>
        )}
      </div>
      {actions && <div className="flex items-center gap-2">{actions}</div>}
    </div>
  );
}

/** "Ver tudo" em vidro. `label` dá contexto a leitores de ecrã. */
export function ViewAllButton({ label, href }: { label: string; href: string }) {
  const cls =
    "lg-control sq inline-flex h-8 cursor-pointer items-center gap-1 rounded-full whitespace-nowrap pr-2.5 pl-3.5 text-[12.5px] font-semibold text-(--nv-text)";
  const inner = (
    <>
      Ver tudo
      <HugeiconsIcon icon={ArrowUpRight01Icon} size={14} strokeWidth={2.1} />
    </>
  );
  return (
    <Link href={href} aria-label={label} className={cls}>
      {inner}
    </Link>
  );
}

interface EmptyStateProps {
  icon: ReactNode;
  title: string;
  action?: ReactNode;
  compact?: boolean;
}

export function EmptyState({ icon, title, action, compact }: EmptyStateProps) {
  return (
    <div
      className={`flex flex-col items-center justify-center text-center ${
        compact ? "py-5" : "flex-1 py-10"
      }`}
    >
      {icon}
      <p className="mt-3 text-[13.5px] font-semibold text-(--nv-text-2)">{title}</p>
      {action && <div className="mt-3.5">{action}</div>}
    </div>
  );
}

/** Pessoa: foto redonda, inicial ou, sem nome, uma silhueta. */
export function Avatar({ profile, size = 40 }: { profile: Profile; size?: number }) {
  if (profile.photo) {
    return (
      // eslint-disable-next-line @next/next/no-img-element -- data URL local
      <img
        src={profile.photo}
        alt=""
        width={size}
        height={size}
        className="block rounded-full object-cover"
        style={{ width: size, height: size }}
      />
    );
  }
  return (
    <span
      aria-hidden
      className="flex shrink-0 items-center justify-center overflow-hidden rounded-full bg-gradient-to-b from-[#5DB6F5] to-[#0076E8] font-semibold text-white"
      style={{ width: size, height: size, fontSize: Math.round(size * 0.38) }}
    >
      {profile.name.trim() ? (
        initialOf(profile.name)
      ) : (
        <svg viewBox="0 0 40 40" width={size} height={size} fill="#fff" fillOpacity={0.94}>
          <circle cx="20" cy="15.5" r="6.5" />
          <path d="M20 25c-7.6 0-13 4.6-13 11v6h26v-6c0-6.4-5.4-11-13-11Z" />
        </svg>
      )}
    </span>
  );
}

/** Empresa: logótipo com cantos redondos ou, sem imagem, a inicial sobre o azul da Nuvi. */
export function CompanyLogo({ name, logo, size = 40 }: { name: string; logo: string | null; size?: number }) {
  if (!logo) return <Avatar profile={{ name, photo: null }} size={size} />;
  return (
    // eslint-disable-next-line @next/next/no-img-element -- data URL local
    <img
      src={logo}
      alt=""
      className="block shrink-0 object-cover"
      style={{ width: size, height: size, borderRadius: Math.round(size * 0.3) }}
    />
  );
}
