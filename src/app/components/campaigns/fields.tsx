"use client";

// Peças do criador de campanhas, com os tokens e o vidro do resto da Nuvi.
import { useId, useState, type ComponentProps, type DragEvent, type ReactNode } from "react";
import Image from "next/image";
import { HugeiconsIcon } from "@hugeicons/react";
import {
  Add01Icon,
  AlertCircleIcon,
  ArrowDown01Icon,
  CheckmarkCircle02Icon,
  Delete02Icon,
  ImageUploadIcon,
  MinusSignIcon,
  Settings02Icon,
  Tick02Icon,
} from "@hugeicons/core-free-icons";
import InfoTip from "@/app/components/dashboard/InfoTip";
import { TYPES, fmtNum, type CampaignForm, type GlassName } from "./campaigns";
import { COVER_ACCEPT, COVER_HINT, prepareCover } from "./cover";

export type Icon = typeof Add01Icon;

const boxCls = (error?: string) =>
  `sq flex w-full items-center gap-2 rounded-[14px] border bg-(--nv-solid) px-4 text-[15px] transition-shadow has-disabled:opacity-50 ${
    error
      ? "border-[#FF3B30] shadow-[0_0_0_4px_rgba(255,59,48,0.12)]"
      : "border-(--nv-line-strong) focus-within:border-[#4EA7EB] focus-within:shadow-[0_0_0_4px_rgba(78,167,235,0.15)]"
  }`;

const inputCls = "w-full min-w-0 bg-transparent text-(--nv-text) outline-none placeholder:text-(--nv-text-3)";
export const cardCls = "sq rounded-[20px] bg-(--nv-solid) shadow-[0_0_0_0.5px_var(--nv-line-strong),0_1px_3px_-1px_var(--nv-shadow)]";

export function ErrorText({ id, children }: { id?: string; children?: string }) {
  if (!children) return null;
  return (
    <p id={id} role="alert" className="mt-1.5 flex items-center gap-1.5 text-[12.5px] font-medium text-[#FF3B30]">
      <HugeiconsIcon icon={AlertCircleIcon} size={14} strokeWidth={2} className="shrink-0" />
      {children}
    </p>
  );
}

/* ---------------- Ícones ---------------- */

export function Glass({ name, size = 44 }: { name: GlassName; size?: number }) {
  return (
    <Image
      src={`/icons/glass/${name}.svg`}
      alt=""
      width={size}
      height={Math.round((size * 90) / 105)}
      className="shrink-0 select-none"
      draggable={false}
    />
  );
}

/** Quadrado suave com um ícone de linha. */
export function IconTile({ icon, on = false }: { icon: Icon; on?: boolean }) {
  return (
    <span
      aria-hidden
      className={`sq flex h-10 w-10 shrink-0 items-center justify-center rounded-[13px] transition-colors ${
        on ? "bg-(--nv-accent-soft) text-[#0076E8] dark:text-[#60B5FF]" : "bg-(--nv-fill) text-(--nv-text-2)"
      }`}
    >
      <HugeiconsIcon icon={icon} size={19} strokeWidth={1.8} />
    </span>
  );
}

/** Capa da campanha; sem imagem, mostra o ícone do tipo. */
export function Cover({ form, className = "" }: { form: CampaignForm; className?: string }) {
  return (
    <span className={`relative flex items-center justify-center overflow-hidden bg-(--nv-accent-soft) ${className}`}>
      {form.cover ? (
        // eslint-disable-next-line @next/next/no-img-element -- data URL local
        <img src={form.cover} alt="" className="absolute inset-0 h-full w-full object-cover" />
      ) : (
        <Glass name={TYPES.find((t) => t.id === form.type)?.glass ?? "video"} size={56} />
      )}
    </span>
  );
}

/* ---------------- Estrutura ---------------- */

/** Pergunta com título. `data-error` permite levar o foco ao primeiro erro. */
export function Section({
  title,
  tip,
  aside,
  error,
  children,
}: {
  title: string;
  tip?: string;
  aside?: ReactNode;
  error?: string;
  children: ReactNode;
}) {
  const id = useId();
  return (
    <section aria-labelledby={id} data-error={error ? "" : undefined} className="min-w-0">
      <div className="mb-3 flex min-h-7 items-center justify-between gap-3">
        <div className="flex items-center gap-1.5">
          <h2 id={id} className="text-[17px] font-bold tracking-[-0.02em]">
            {title}
          </h2>
          {tip && <InfoTip text={tip} />}
        </div>
        {aside}
      </div>
      {children}
      <ErrorText>{error}</ErrorText>
    </section>
  );
}

/** "Mais opções": fechado por omissão, com um resumo do que está ligado. */
export function MoreOptions({ summary, forceOpen, children }: { summary: string; forceOpen: boolean; children: ReactNode }) {
  const id = useId();
  const [toggled, setToggled] = useState(false);
  const open = toggled || forceOpen;
  return (
    <div>
      <button
        type="button"
        aria-expanded={open}
        aria-controls={id}
        onClick={() => setToggled(!open)}
        className={`flex w-full cursor-pointer items-center gap-3.5 p-3.5 text-left ${cardCls}`}
      >
        <IconTile icon={Settings02Icon} />
        <span className="min-w-0 flex-1">
          <span className="block text-[14.5px] font-semibold">Mais opções</span>
          <span className="block truncate text-[12.5px] text-(--nv-text-3)">{summary}</span>
        </span>
        <HugeiconsIcon
          icon={ArrowDown01Icon}
          size={18}
          strokeWidth={2}
          className={`shrink-0 text-(--nv-text-3) transition-transform motion-reduce:transition-none ${open ? "rotate-180" : ""}`}
        />
      </button>
      {open && (
        <div id={id} className="nuvi-step mt-2.5 ml-4 flex flex-col gap-2.5 border-l border-(--nv-line-strong) pl-4">
          {children}
        </div>
      )}
    </div>
  );
}

/* ---------------- Campos ---------------- */

type TextProps = Omit<ComponentProps<"input">, "value" | "onChange"> & {
  label: string;
  value: string;
  onChange: (v: string) => void;
  error?: string;
  aside?: ReactNode;
};

export function TextField({ label, value, onChange, error, aside, ...props }: TextProps) {
  const id = useId();
  return (
    <div data-error={error ? "" : undefined} className="min-w-0">
      <div className="mb-1.5 flex min-h-[30px] items-center justify-between gap-3">
        <label htmlFor={id} className="text-[13.5px] font-semibold">
          {label}
        </label>
        {aside}
      </div>
      <div className={`${boxCls(error)} h-12`}>
        <input
          key={props.type} // um campo de data não aceita texto: ao mudar de tipo, é outro campo
          {...props}
          id={id}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? `${id}-e` : undefined}
          className={inputCls}
        />
      </div>
      <ErrorText id={`${id}-e`}>{error}</ErrorText>
    </div>
  );
}

/** Número inteiro com unidade. Mostra "20 000" fora de foco e "20000" ao escrever (o cursor não salta). */
export function NumberField({
  label,
  value,
  onChange,
  unit = "Kz",
  placeholder,
  error,
}: {
  label: string;
  value: number;
  onChange: (v: number) => void;
  unit?: string;
  placeholder?: string;
  error?: string;
}) {
  const id = useId();
  const [focused, setFocused] = useState(false);
  return (
    <div data-error={error ? "" : undefined} className="min-w-0">
      <label htmlFor={id} className="mb-1.5 block text-[13.5px] font-semibold">
        {label}
      </label>
      <div className={`${boxCls(error)} h-12`}>
        <input
          id={id}
          inputMode="numeric"
          autoComplete="off"
          value={value === 0 ? "" : focused ? String(value) : fmtNum(value)}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          onChange={(e) => onChange(Number(e.target.value.replace(/\D/g, "").slice(0, 9)))}
          placeholder={placeholder}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? `${id}-e` : undefined}
          className={`${inputCls} font-semibold tabular-nums placeholder:font-normal`}
        />
        <span className="shrink-0 text-[13.5px] text-(--nv-text-3)">{unit}</span>
      </div>
      <ErrorText id={`${id}-e`}>{error}</ErrorText>
    </div>
  );
}

export function Stepper({
  label,
  value,
  min,
  max,
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  onChange: (v: number) => void;
}) {
  const btn =
    "flex h-9 w-9 cursor-pointer items-center justify-center rounded-full bg-(--nv-solid) text-(--nv-text) shadow-[0_0_0_0.5px_var(--nv-line-strong),0_1px_3px_var(--nv-shadow)] transition-transform active:scale-95 disabled:cursor-default disabled:opacity-40";
  return (
    <div role="group" aria-label={label} className="flex shrink-0 items-center rounded-full bg-(--nv-fill) p-1">
      <button type="button" aria-label={`Menos: ${label}`} disabled={value <= min} onClick={() => onChange(value - 1)} className={btn}>
        <HugeiconsIcon icon={MinusSignIcon} size={15} strokeWidth={2.2} />
      </button>
      <output aria-live="polite" className="font-title w-10 text-center text-[17px] font-bold tabular-nums">
        {value}
      </output>
      <button type="button" aria-label={`Mais: ${label}`} disabled={value >= max} onClick={() => onChange(value + 1)} className={btn}>
        <HugeiconsIcon icon={Add01Icon} size={15} strokeWidth={2.2} />
      </button>
    </div>
  );
}

// Escolhido: contorno no azul da Nuvi e texto escuro (branco sobre este azul lê-se mal).
const selectedCls = "bg-[linear-gradient(var(--nv-accent-soft),var(--nv-accent-soft))] bg-(--nv-solid) shadow-[inset_0_0_0_2px_#4EA7EB]";
const accentText = "text-[#0076E8] dark:text-[#60B5FF]";

/** Pílulas de escolha. `multi` mostra um visto nas que estão ligadas. */
export function Chips<T extends string | number>({
  label,
  options,
  selected,
  onToggle,
  multi,
}: {
  label: string;
  options: { id: T; label: string; icon?: Icon; media?: ReactNode }[];
  selected: T[];
  onToggle: (v: T) => void;
  multi?: boolean;
}) {
  return (
    <div role="group" aria-label={label} className="flex flex-wrap gap-2">
      {options.map((o) => {
        const sel = selected.includes(o.id);
        return (
          <button
            key={o.id}
            type="button"
            aria-pressed={sel}
            onClick={() => onToggle(o.id)}
            className={`sq inline-flex h-10 cursor-pointer items-center gap-2 rounded-full px-4 text-[13.5px] font-semibold transition-colors ${
              sel ? selectedCls : "bg-(--nv-solid) shadow-[inset_0_0_0_1px_var(--nv-line-strong)] hover:shadow-[inset_0_0_0_1px_#4EA7EB]"
            } text-(--nv-text) ${o.media ? "pl-2.5" : ""}`}
          >
            {o.media}
            {o.icon && <HugeiconsIcon icon={o.icon} size={16} strokeWidth={2} className={sel ? accentText : ""} />}
            {o.label}
            {multi && sel && <HugeiconsIcon icon={Tick02Icon} size={14} strokeWidth={3} className={accentText} />}
          </button>
        );
      })}
    </div>
  );
}

/** Escolha única curta, lado a lado. */
export function Segmented<T extends string>({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: { id: T; label: string }[];
  value: T;
  onChange: (v: T) => void;
}) {
  return (
    <div role="group" aria-label={label} className="flex w-full rounded-full bg-(--nv-fill) p-1">
      {options.map((o) => (
        <button
          key={o.id}
          type="button"
          aria-pressed={value === o.id}
          onClick={() => onChange(o.id)}
          className={`h-10 min-w-0 flex-1 cursor-pointer rounded-full px-2 text-[13px] font-semibold whitespace-nowrap transition-all ${
            value === o.id
              ? "bg-(--nv-solid) text-(--nv-text) shadow-[0_0_0_0.5px_var(--nv-line),0_2px_6px_-2px_var(--nv-shadow)]"
              : "text-(--nv-text-3) hover:text-(--nv-text)"
          }`}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

/** Cartões de escolha única com ícone de linha. */
export function Cards<T extends string>({
  label,
  options,
  icons,
  value,
  onChange,
}: {
  label: string;
  options: { id: T; title: string; body: string }[];
  icons: Record<T, Icon>;
  value: T | null;
  onChange: (v: T) => void;
}) {
  return (
    <div role="group" aria-label={label} className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
      {options.map((o) => {
        const sel = value === o.id;
        return (
          <button
            key={o.id}
            type="button"
            aria-pressed={sel}
            onClick={() => onChange(o.id)}
            className={`sq flex cursor-pointer items-center gap-3.5 rounded-[20px] p-3 text-left transition-all active:scale-[0.99] ${
              sel
                ? selectedCls
                : "bg-(--nv-solid) shadow-[inset_0_0_0_1px_var(--nv-line-strong)] hover:shadow-[inset_0_0_0_1px_#4EA7EB]"
            }`}
          >
            <span
              aria-hidden
              className={`sq flex h-12 w-12 shrink-0 items-center justify-center rounded-[15px] ${
                sel ? `bg-(--nv-solid) ${accentText}` : "bg-(--nv-fill) text-(--nv-text-2)"
              }`}
            >
              <HugeiconsIcon icon={icons[o.id]} size={24} strokeWidth={1.8} />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-[14.5px] font-semibold">{o.title}</span>
              <span className={`mt-0.5 block text-[12.5px] leading-snug ${sel ? "text-(--nv-text-2)" : "text-(--nv-text-3)"}`}>{o.body}</span>
            </span>
            {/* O espaço do visto fica sempre reservado para o texto não saltar. */}
            <span aria-hidden className={`mr-1 w-5 shrink-0 ${accentText}`}>
              {sel && <HugeiconsIcon icon={CheckmarkCircle02Icon} size={20} strokeWidth={2} />}
            </span>
          </button>
        );
      })}
    </div>
  );
}

export function Switch({ label, checked, onChange }: { label: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={() => onChange(!checked)}
      className={`relative h-[30px] w-[50px] shrink-0 cursor-pointer rounded-full transition-colors ${
        checked ? "bg-[#4EA7EB]" : "bg-(--nv-line-strong)"
      }`}
    >
      <span
        aria-hidden
        className={`absolute top-[2px] left-[2px] h-[26px] w-[26px] rounded-full bg-white shadow-[0_2px_6px_rgba(0,0,0,0.2)] transition-transform motion-reduce:transition-none ${
          checked ? "translate-x-5" : ""
        }`}
      />
    </button>
  );
}

/** Opção com ícone e interruptor; os detalhes só aparecem quando está ligada. */
export function OptionRow({
  icon,
  title,
  body,
  checked,
  onChange,
  children,
}: {
  icon: Icon;
  title: string;
  body: string;
  checked: boolean;
  onChange: (v: boolean) => void;
  children?: ReactNode;
}) {
  return (
    <div className={`p-3.5 ${cardCls}`}>
      <div className="flex items-center gap-3.5">
        <IconTile icon={icon} on={checked} />
        <div className="min-w-0 flex-1">
          <p className="text-[14px] font-semibold">{title}</p>
          <p className="text-[12.5px] leading-snug text-(--nv-text-3)">{body}</p>
        </div>
        <Switch label={title} checked={checked} onChange={onChange} />
      </div>
      {checked && children && <div className="nuvi-step mt-3.5 border-t border-(--nv-line) pt-3.5">{children}</div>}
    </div>
  );
}

/* ---------------- Capa ---------------- */

export function CoverPicker({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const [busy, setBusy] = useState(false);
  const [over, setOver] = useState(false);
  const [error, setError] = useState<string>();

  const pick = async (file: File | undefined) => {
    if (!file || busy) return;
    setError(undefined);
    setBusy(true);
    try {
      onChange(await prepareCover(file));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Não foi possível usar esta imagem.");
    } finally {
      setBusy(false);
    }
  };

  const drop = {
    onDragOver: (e: DragEvent) => {
      e.preventDefault();
      setOver(true);
    },
    onDragLeave: () => setOver(false),
    onDrop: (e: DragEvent) => {
      e.preventDefault();
      setOver(false);
      void pick(e.dataTransfer.files[0]);
    },
  };

  const input = (
    <input
      type="file"
      accept={COVER_ACCEPT}
      disabled={busy}
      aria-label={value ? "Trocar imagem de capa" : "Escolher imagem de capa"}
      className="sr-only"
      onChange={(e) => {
        void pick(e.target.files?.[0]);
        e.target.value = ""; // permite escolher outra vez o mesmo ficheiro
      }}
    />
  );
  const focusRing = "has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-[#4EA7EB]";
  const pill = "flex h-9 cursor-pointer items-center gap-1.5 rounded-full bg-white px-3.5 text-[13px] font-semibold text-[#0A0A0A] shadow-[0_4px_14px_rgba(0,0,0,0.2)]";

  return (
    <div {...drop}>
      {value ? (
        <div className={`sq relative aspect-[5/2] w-full overflow-hidden rounded-[20px] ${over ? "opacity-70" : ""}`}>
          {/* eslint-disable-next-line @next/next/no-img-element -- data URL local */}
          <img src={value} alt="Capa da campanha" className="h-full w-full object-cover" />
          <div className="absolute right-3 bottom-3 flex gap-2">
            <label className={`${pill} ${focusRing}`}>
              {input}
              <HugeiconsIcon icon={ImageUploadIcon} size={15} strokeWidth={2} />
              {busy ? "A preparar…" : "Trocar"}
            </label>
            <button type="button" onClick={() => onChange("")} disabled={busy} aria-label="Remover capa" title="Remover capa" className={`${pill} !px-2.5`}>
              <HugeiconsIcon icon={Delete02Icon} size={16} strokeWidth={2} />
            </button>
          </div>
        </div>
      ) : (
        <label
          className={`sq flex w-full cursor-pointer flex-col items-center justify-center rounded-[20px] border-[1.5px] border-dashed px-4 py-7 text-center transition-colors ${focusRing} ${
            over ? "border-[#4EA7EB] bg-(--nv-accent-soft)" : "border-(--nv-line-strong) bg-(--nv-solid) hover:border-[#4EA7EB]"
          }`}
        >
          {input}
          <Glass name="image" size={60} />
          <span className="mt-3 text-[14.5px] font-semibold">
            {busy ? "A preparar a imagem…" : over ? "Larga a imagem aqui" : "Escolhe ou arrasta uma imagem"}
          </span>
          <span className="mt-0.5 text-[12.5px] text-(--nv-text-3)">{COVER_HINT}</span>
        </label>
      )}
      <ErrorText>{error}</ErrorText>
    </div>
  );
}
