"use client";

// Ferramentas das listas do painel (Criadores, Candidatos, Pedidos, Entregas).
import { useEffect, useRef, useState, type ReactNode } from "react";
import { HugeiconsIcon } from "@hugeicons/react";
import { ArrowDown01Icon, Cancel01Icon, Search01Icon } from "@hugeicons/core-free-icons";

type Icon = typeof Search01Icon;

export const toolBtn =
  "lg-control sq inline-flex h-10 shrink-0 cursor-pointer items-center gap-2 rounded-full px-4 text-[13.5px] font-semibold text-(--nv-text)";

/** Cartão sem desfoque: assim os menus abertos lá dentro ficam por cima dos cartões seguintes. */
export const solidCard = "sq rounded-[22px] bg-(--nv-solid) shadow-[0_0_0_0.5px_var(--nv-line-strong),0_1px_3px_-1px_var(--nv-shadow)]";

/** Botões de decisão: cores escuras o suficiente para o texto branco se ler bem. */
export const decisionBtn = {
  approve: "bg-[#1B7F3A] hover:bg-[#176E32]",
  revise: "bg-[#C2410C] hover:bg-[#A8380A]",
  reject: "bg-[#D70015] hover:bg-[#B90012]",
};
export const decisionBase =
  "sq inline-flex h-9 cursor-pointer items-center justify-center gap-1.5 rounded-full px-3.5 text-[13px] font-semibold text-white transition-colors";

/** Para pesquisar sem acentos nem maiúsculas. */
export const norm = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

/** Célula CSV: com aspas e sem poder ser lida como fórmula no Excel. */
const csvCell = (v: string | number) => {
  const s = String(v);
  return `"${(/^[=+\-@\t\r]/.test(s) ? `'${s}` : s).replace(/"/g, '""')}"`;
};

export function downloadCsv(name: string, lines: (string | number)[][]) {
  const csv = lines.map((l) => l.map(csvCell).join(",")).join("\n");
  // O BOM faz o Excel ler bem os acentos.
  const url = URL.createObjectURL(new Blob(["\ufeff" + csv], { type: "text/csv;charset=utf-8;" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  URL.revokeObjectURL(url);
}

/** Seleção de linhas. Só conta o que está visível: nada escondido pelos filtros é alterado. */
export function useSelection(visible: string[]) {
  const [selected, setSelected] = useState<string[]>([]);
  const picked = visible.filter((id) => selected.includes(id));
  const all = visible.length > 0 && picked.length === visible.length;
  return {
    picked,
    all,
    toggle: (id: string) => setSelected((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id])),
    toggleAll: () => setSelected(all ? [] : visible),
    clear: () => setSelected([]),
  };
}

/** O que fazer ao que está selecionado. */
export function SelectionBar({ count, onClear, children }: { count: number; onClear: () => void; children: ReactNode }) {
  if (count === 0) return null;
  return (
    <div
      role="group"
      aria-label="Selecionados"
      className={`nuvi-step flex flex-wrap items-center gap-2 p-2.5 pl-4 ${solidCard}`}
    >
      <p aria-live="polite" className="mr-auto text-[13.5px] font-semibold tabular-nums">
        {count} {count === 1 ? "selecionado" : "selecionados"}
      </p>
      {children}
      <button
        type="button"
        onClick={onClear}
        aria-label="Limpar seleção"
        title="Limpar seleção"
        className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-full text-(--nv-text-3) hover:bg-(--nv-fill)"
      >
        <HugeiconsIcon icon={Cancel01Icon} size={14} strokeWidth={2.2} />
      </button>
    </div>
  );
}

export function SearchBox({ label, value, onChange }: { label: string; value: string; onChange: (v: string) => void }) {
  return (
    <label className="lg-control sq flex h-10 w-full items-center gap-2 rounded-full px-3.5 sm:w-56">
      <HugeiconsIcon icon={Search01Icon} size={16} strokeWidth={2} className="shrink-0 text-(--nv-text-3)" />
      <span className="sr-only">{label}</span>
      <input
        type="search"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={label}
        className="w-full min-w-0 bg-transparent text-[13.5px] text-(--nv-text) outline-none placeholder:text-(--nv-text-3) [&::-webkit-search-cancel-button]:hidden"
      />
    </label>
  );
}

/** Lista de escolha (nativa) com o aspeto dos outros botões. */
export function SelectPill<T extends string>({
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
    <span className="relative inline-flex max-w-full min-w-0">
      <select
        aria-label={label}
        value={value}
        onChange={(e) => onChange(e.target.value as T)}
        className={`${toolBtn} max-w-[240px] min-w-0 !shrink appearance-none truncate !pr-9 [&>option]:bg-(--nv-solid)`}
      >
        {options.map((o) => (
          <option key={o.id} value={o.id}>
            {o.label}
          </option>
        ))}
      </select>
      <HugeiconsIcon
        icon={ArrowDown01Icon}
        size={15}
        strokeWidth={2}
        className="pointer-events-none absolute top-1/2 right-3.5 z-10 -translate-y-1/2 text-(--nv-text-3)"
      />
    </span>
  );
}

/** Separadores com contagem. O zero não se mostra, para a barra ficar limpa. */
export function Tabs<T extends string>({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: { id: T; label: string; count?: number }[];
  value: T;
  onChange: (v: T) => void;
}) {
  return (
    <div className="max-w-full overflow-x-auto rounded-full [scrollbar-width:none]">
      <div role="group" aria-label={label} className="inline-flex rounded-full bg-(--nv-fill) p-[3px]">
        {options.map((o) => {
          const sel = value === o.id;
          return (
            <button
              key={o.id}
              type="button"
              aria-pressed={sel}
              onClick={() => onChange(o.id)}
              className={`inline-flex h-9 cursor-pointer items-center gap-2 rounded-full px-3.5 text-[13.5px] font-semibold whitespace-nowrap transition-colors ${
                sel
                  ? "bg-(--nv-solid) text-(--nv-text) shadow-[0_0_0_0.5px_var(--nv-line),0_2px_6px_-2px_var(--nv-shadow)]"
                  : "text-(--nv-text-2) hover:text-(--nv-text)"
              }`}
            >
              {o.label}
              {!!o.count && (
                <span
                  className={`flex h-5 min-w-5 items-center justify-center rounded-full px-1.5 text-[11px] font-bold tabular-nums ${
                    sel ? "bg-(--nv-accent-soft) text-[#0062C4] dark:text-[#60B5FF]" : "bg-(--nv-fill)"
                  }`}
                >
                  {o.count}
                </span>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}

/** Botão com menu por baixo. Fecha ao clicar fora ou com Escape. */
export function Popover({
  label,
  icon,
  count = 0,
  chevron,
  iconOnly,
  children,
}: {
  label: string;
  icon: Icon;
  count?: number;
  chevron?: boolean;
  /** Só o ícone; `label` passa a ser o nome para leitores de ecrã. */
  iconOnly?: boolean;
  /** Com uma função, o conteúdo pode fechar o menu. */
  children: ReactNode | ((close: () => void) => ReactNode);
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const btn = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      if (!ref.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      setOpen(false);
      btn.current?.focus();
    };
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <div ref={ref} className="sm:relative">
      <button
        ref={btn}
        type="button"
        aria-expanded={open}
        aria-label={iconOnly ? label : undefined}
        title={iconOnly ? label : undefined}
        onClick={() => setOpen((v) => !v)}
        className={`${toolBtn} ${iconOnly ? "w-10 justify-center !px-0" : ""}`}
      >
        <HugeiconsIcon icon={icon} size={16} strokeWidth={2} />
        {!iconOnly && label}
        {count > 0 && (
          <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-[#4EA7EB] px-1 text-[11px] font-bold text-white tabular-nums">
            {count}
          </span>
        )}
        {chevron && <HugeiconsIcon icon={ArrowDown01Icon} size={15} strokeWidth={2} className="text-(--nv-text-3)" />}
      </button>
      {open && (
        <div
          role="group"
          aria-label={label}
          className="nuvi-step sq absolute inset-x-0 top-full z-30 mt-2 sm:w-60 rounded-[20px] bg-(--nv-glass-strong) p-1.5 text-(--nv-text) shadow-[inset_0_1px_0_var(--nv-glass-edge),0_0_0_0.5px_var(--nv-line),0_20px_50px_-16px_var(--nv-shadow)] backdrop-blur-2xl sm:left-auto"
        >
          {typeof children === "function" ? children(() => setOpen(false)) : children}
        </div>
      )}
    </div>
  );
}

export function FilterGroup<T extends string>({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: { id: T; label: string }[];
  value: T | null;
  onChange: (v: T | null) => void;
}) {
  return (
    <div role="group" aria-label={label} className="px-2.5 py-1.5">
      <p className="text-[12px] font-medium text-(--nv-text-3)">{label}</p>
      <div className="mt-1.5 flex flex-wrap gap-1.5">
        {options.map((o) => {
          const sel = value === o.id;
          return (
            <button
              key={o.id}
              type="button"
              aria-pressed={sel}
              onClick={() => onChange(sel ? null : o.id)}
              className={`h-8 cursor-pointer rounded-full px-3 text-[12.5px] font-semibold transition-colors ${
                sel
                  ? "bg-(--nv-accent-soft) text-[#0076E8] dark:text-[#60B5FF]"
                  : "bg-(--nv-fill) text-(--nv-text-2) hover:text-(--nv-text)"
              }`}
            >
              {o.label}
            </button>
          );
        })}
      </div>
    </div>
  );
}
