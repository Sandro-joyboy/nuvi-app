// Primitivas dos ecrãs fora do painel (entrar, cadastro, onboarding, legais).
// Usam os mesmos tokens claro/escuro, vidro e cantos contínuos da dashboard.
import Image from "next/image";
import Link from "next/link";
import { forwardRef, type ComponentProps, type ReactNode } from "react";
import { HugeiconsIcon } from "@hugeicons/react";
import { AlertCircleIcon, ArrowLeft01Icon } from "@hugeicons/core-free-icons";
import AppIcon, { type AppId } from "@/app/components/AppIcon";

/* ---------------- Layout ---------------- */

interface AuthShellProps {
  children: ReactNode;
  /** Botão voltar: link ou ação. */
  back?: { href: string; label?: string } | { onClick: () => void; label?: string };
  /** Ligação secundária por baixo do conteúdo (ex.: "Já tens conta? Entrar"). */
  aside?: ReactNode;
  /** Largura máxima do conteúdo. */
  width?: "sm" | "md" | "lg";
  footer?: boolean;
  /** Esconder a nuvem quando o ecrã já tem o seu próprio ícone. */
  logo?: boolean;
  /** Controlo no canto superior direito (ex.: tema claro/escuro). */
  corner?: ReactNode;
  /** Fundo do céu da Nuvi (o mesmo da área do criador), com o conteúdo num cartão. */
  sky?: boolean;
}

const WIDTHS = { sm: "max-w-[400px]", md: "max-w-[560px]", lg: "max-w-[760px]" };

export function AuthShell(props: AuthShellProps) {
  if (props.sky) return <SkyShell {...props} />;
  const { children, back, aside, width = "sm", footer = true, logo = true, corner } = props;
  return (
    <div className="nuvi-ui relative flex min-h-dvh flex-col bg-(--nv-panel) font-sans text-(--nv-text)">
      {/* Luz ambiente — a mesma do painel */}
      <div
        aria-hidden
        style={{ opacity: "var(--nv-ambient)" }}
        className="pointer-events-none fixed inset-x-0 top-0 h-[560px] bg-[radial-gradient(55%_60%_at_20%_0%,rgba(78,167,235,0.2),transparent_70%),radial-gradient(40%_50%_at_85%_5%,rgba(175,82,222,0.1),transparent_70%)]"
      />

      <main className="relative z-10 flex flex-1 flex-col items-center px-4 pt-16 pb-12 sm:pt-32">
        {corner && <div className="absolute top-4 right-4 sm:top-6 sm:right-8">{corner}</div>}
        <div className={`w-full ${WIDTHS[width]}`}>
          {/* Marca por cima do título, na mesma coluna */}
          <div className="mb-6 flex items-center gap-3 sm:mb-8">
            {/* Voltar no canto superior esquerdo, na mesma linha do tema */}
            {back && (
              <div className="absolute top-4 left-4 sm:top-6 sm:left-8">
                <BackButton {...back} />
              </div>
            )}
            {logo && <Logo wordmark={false} size="lg" />}
          </div>
          {children}
          {aside && <div className="mt-8 text-center text-[13.5px] text-(--nv-text-3)">{aside}</div>}
        </div>
      </main>

      {footer && (
        <footer className="relative z-10 flex items-center justify-center gap-4 pb-6 text-[12.5px] text-(--nv-text-3)">
          <LegalLinks />
        </footer>
      )}
    </div>
  );
}

function LegalLinks({ className = "hover:text-(--nv-text)" }: { className?: string }) {
  return (
    <>
      <Link href="/termos" className={className}>
        Termos
      </Link>
      <span aria-hidden>·</span>
      <Link href="/privacidade" className={className}>
        Privacidade
      </Link>
    </>
  );
}

/**
 * Entrada com o céu da Nuvi (o mesmo da área do criador).
 * Telemóvel: o céu em cima e o conteúdo numa folha que sobe do fundo, como numa app.
 * Computador: um cartão ao centro, com a relva à vista por baixo.
 */
function SkyShell({ children, back, aside, width = "sm", footer = true, logo = true, corner }: AuthShellProps) {
  return (
    <div className="nuvi-ui relative flex min-h-dvh flex-col bg-(--nv-panel) font-sans text-(--nv-text) sm:bg-[#4FA9EE]">
      <div aria-hidden className="pointer-events-none fixed inset-x-0 top-0 z-0 h-lvh overflow-hidden">
        <div className="absolute inset-0 bg-[#4FA9EE] bg-[url(/LP.svg)] bg-cover bg-[50%_100%] bg-no-repeat" />
        <div className="absolute inset-0 hidden bg-[linear-gradient(180deg,rgba(8,20,36,0.86),rgba(10,24,42,0.78))] dark:block" />
      </div>

      {back && (
        <div className="absolute top-[max(1rem,env(safe-area-inset-top))] left-4 z-20 sm:top-6 sm:left-8">
          <BackButton {...back} />
        </div>
      )}
      {corner && <div className="absolute top-[max(1rem,env(safe-area-inset-top))] right-4 z-20 sm:top-6 sm:right-8">{corner}</div>}

      <main className="relative z-10 flex flex-1 flex-col pt-[max(6.5rem,16dvh)] sm:items-center sm:justify-center sm:px-4 sm:py-24">
        <div
          className={`nuvi-rise-sheet sq mt-auto w-full ${WIDTHS[width]} rounded-t-[32px] bg-(--nv-panel) px-5 pt-7 pb-[max(1.25rem,env(safe-area-inset-bottom))] shadow-[0_-12px_40px_-18px_rgba(0,50,110,0.45)] sm:mt-0 sm:rounded-[30px] sm:px-8 sm:py-9 sm:shadow-[0_0_0_0.5px_var(--nv-line),0_30px_70px_-30px_rgba(0,60,130,0.55)]`}
        >
          {logo && (
            <div className="mb-5 sm:mb-7">
              <Logo wordmark={false} size="lg" />
            </div>
          )}
          {children}
          {aside && <div className="mt-7 text-center text-[13.5px] text-(--nv-text-3)">{aside}</div>}
          {footer && (
            <div className="mt-7 flex items-center justify-center gap-4 text-[12.5px] text-(--nv-text-3) sm:hidden">
              <LegalLinks />
            </div>
          )}
        </div>
        {footer && (
          <footer className="mt-6 hidden items-center justify-center gap-4 text-[12.5px] font-semibold text-white [text-shadow:0_1px_3px_rgba(0,40,20,0.5)] sm:flex">
            <LegalLinks className="hover:underline" />
          </footer>
        )}
      </main>
    </div>
  );
}

/** Logótipo principal da Nuvi (nuvem branca). A nuvem azul é só o ícone da plataforma. */
export function Logo({
  href = "/",
  wordmark = true,
  size = "sm",
}: {
  href?: string;
  wordmark?: "sm" | boolean;
  /** sm: topo do onboarding · lg: ícone grande por cima do título */
  size?: "sm" | "lg";
}) {
  return (
    <Link href={href} aria-label="Nuvi — início" className="flex items-center gap-2 rounded-2xl">
      <Image
        src="/Logo-icon.svg"
        alt=""
        width={250}
        height={167}
        priority
        unoptimized
        className={size === "lg" ? "-ml-2.5 h-[64px] w-auto sm:h-[72px]" : "-ml-1.5 h-[38px] w-auto"}
      />
      {wordmark && (
        <span className={`font-title text-[20px] font-bold tracking-[-0.03em] ${wordmark === "sm" ? "hidden sm:inline" : ""}`}>
          nuvi
        </span>
      )}
    </Link>
  );
}

function BackButton(props: { href: string; label?: string } | { onClick: () => void; label?: string }) {
  const cls =
    "lg-control flex h-10 w-10 cursor-pointer items-center justify-center rounded-full text-(--nv-text)";
  const icon = <HugeiconsIcon icon={ArrowLeft01Icon} size={18} strokeWidth={2} />;
  const label = props.label ?? "Voltar";
  return "href" in props ? (
    <Link href={props.href} aria-label={label} className={cls}>
      {icon}
    </Link>
  ) : (
    <button type="button" onClick={props.onClick} aria-label={label} className={cls}>
      {icon}
    </button>
  );
}

/* ---------------- Cabeçalho de página ---------------- */

export function PageTitle({ eyebrow, title, subtitle }: { eyebrow?: string; title: ReactNode; subtitle?: ReactNode }) {
  return (
    <div>
      {eyebrow && (
        <p className="mb-2 text-[12.5px] font-semibold text-[#4EA7EB]">{eyebrow}</p>
      )}
      <h1 className="text-[28px] leading-[1.15] font-bold tracking-[-0.03em] text-balance sm:text-[32px]">
        {title}
      </h1>
      {subtitle && (
        <p className="mt-2 text-[15px] leading-relaxed text-(--nv-text-2)">{subtitle}</p>
      )}
    </div>
  );
}

/* ---------------- Formulário ---------------- */

interface FieldProps extends ComponentProps<"input"> {
  label: string;
  hint?: ReactNode;
  error?: string | null;
  icon?: typeof AlertCircleIcon;
  /** Ícone de uma app, em vez de `icon`. */
  app?: AppId;
}

export const Field = forwardRef<HTMLInputElement, FieldProps>(function Field(
  { label, hint, error, icon, app, id, className = "", ...props },
  ref
) {
  const inputId = id ?? `f-${label.toLowerCase().replace(/\W+/g, "-")}`;
  const describedBy = error ? `${inputId}-error` : hint ? `${inputId}-hint` : undefined;
  return (
    <div className={className}>
      <label htmlFor={inputId} className="mb-1.5 block text-[13.5px] font-semibold text-(--nv-text)">
        {label}
      </label>
      <div className="relative">
        {app && (
          <span className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2">
            <AppIcon id={app} size={20} />
          </span>
        )}
        {icon && (
          <HugeiconsIcon
            icon={icon}
            size={17}
            strokeWidth={1.8}
            className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-(--nv-text-3)"
          />
        )}
        <input
          ref={ref}
          id={inputId}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy}
          className={`sq h-12 w-full rounded-[14px] border bg-(--nv-solid) text-[15px] text-(--nv-text) outline-none transition-shadow placeholder:text-(--nv-text-3) ${
            icon || app ? "pl-10" : "pl-4"
          } pr-4 ${
            error
              ? "border-[#FF3B30] shadow-[0_0_0_4px_rgba(255,59,48,0.12)]"
              : "border-(--nv-line-strong) focus:border-[#4EA7EB] focus:shadow-[0_0_0_4px_rgba(78,167,235,0.15)]"
          }`}
          {...props}
        />
      </div>
      {error ? (
        <p id={`${inputId}-error`} role="alert" className="mt-1.5 flex items-center gap-1.5 text-[12.5px] font-medium text-[#FF3B30]">
          <HugeiconsIcon icon={AlertCircleIcon} size={14} strokeWidth={2} />
          {error}
        </p>
      ) : hint ? (
        <p id={`${inputId}-hint`} className="mt-1.5 text-[12.5px] text-(--nv-text-3)">
          {hint}
        </p>
      ) : null}
    </div>
  );
});

/* ---------------- Botões ---------------- */

export function Spinner() {
  return (
    <span
      aria-hidden
      className="h-4 w-4 animate-spin rounded-full border-2 border-white/40 border-t-white motion-reduce:animate-none"
    />
  );
}

interface PrimaryButtonProps extends ComponentProps<"button"> {
  loading?: boolean;
  loadingText?: string;
}

/** Botão principal (pílula azul brilhante do design system). */
export function PrimaryButton({ loading, loadingText, children, className = "", disabled, ...props }: PrimaryButtonProps) {
  return (
    <button
      {...props}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      className={`nuvi-btn sq w-full !h-12 !text-[15px] ${className}`}
    >
      {loading ? (
        <>
          <Spinner />
          {loadingText ?? children}
        </>
      ) : (
        children
      )}
    </button>
  );
}

/** Botão secundário em vidro. */
export const secondaryBtn =
  "lg-control sq inline-flex h-12 w-full cursor-pointer items-center justify-center gap-2 rounded-full px-5 text-[15px] font-semibold text-(--nv-text)";

export const textLink =
  "cursor-pointer font-semibold text-(--nv-text) underline decoration-(--nv-line-strong) underline-offset-4 transition-colors hover:decoration-current";

/* ---------------- Mensagens ---------------- */

export function Notice({ tone = "error", children }: { tone?: "error" | "info"; children: ReactNode }) {
  const styles =
    tone === "error"
      ? "bg-[#FF3B30]/10 text-[#D70015] dark:text-[#FF6961]"
      : "bg-(--nv-accent-soft) text-(--nv-text-2)";
  return (
    <div role={tone === "error" ? "alert" : "status"} className={`sq flex items-start gap-2.5 rounded-[14px] px-3.5 py-3 text-[13.5px] leading-snug ${styles}`}>
      <HugeiconsIcon icon={AlertCircleIcon} size={17} strokeWidth={2} className="mt-px shrink-0" />
      <div>{children}</div>
    </div>
  );
}
