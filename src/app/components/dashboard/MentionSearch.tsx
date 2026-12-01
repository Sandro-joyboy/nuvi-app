"use client";

import { useEffect, useId, useRef, useState } from "react";
import { HugeiconsIcon } from "@hugeicons/react";
import { Cancel01Icon, Search01Icon } from "@hugeicons/core-free-icons";
import { CreatorAvatar } from "./MessagesView";
import { norm } from "./toolbar";

export interface Mention {
  id: string;
  name: string;
  /** Com ou sem "@". */
  handle: string;
}

const MAX = 30;
const at = (handle: string) => `@${handle.replace(/^@+/, "")}`;

/**
 * Pesquisa de criadores. Ao começar por "@", sugere pessoas pelo nome ou @utilizador:
 * setas para percorrer, Enter para escolher e Esc para fechar.
 */
export default function MentionSearch({
  label,
  placeholder,
  value,
  onChange,
  people,
  className = "",
}: {
  label: string;
  placeholder: string;
  value: string;
  onChange: (v: string) => void;
  people: Mention[];
  className?: string;
}) {
  const id = useId();
  const root = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const list = useRef<HTMLUListElement>(null);
  const [focused, setFocused] = useState(false);
  const [closed, setClosed] = useState(false);
  const [index, setIndex] = useState(0);

  const q = norm(value.trim().replace(/^@+/, ""));
  const open = focused && !closed && value.trimStart().startsWith("@");
  const matches = open ? people.filter((p) => norm(`${p.name} ${at(p.handle)}`).includes(q)).slice(0, MAX) : [];
  const active = Math.min(index, matches.length - 1);

  useEffect(() => {
    if (open) list.current?.children[active]?.scrollIntoView({ block: "nearest" });
  }, [open, active]);

  const change = (v: string) => {
    onChange(v);
    setIndex(0);
    setClosed(false);
  };
  const pick = (p: Mention) => {
    onChange(at(p.handle));
    setClosed(true);
    input.current?.focus();
  };

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (!open || e.nativeEvent.isComposing) return;
    if (e.key === "Escape") {
      e.preventDefault(); // senão, o browser apaga o texto da pesquisa
      setClosed(true);
    } else if (matches.length > 0 && (e.key === "ArrowDown" || e.key === "ArrowUp")) {
      e.preventDefault();
      setIndex((active + (e.key === "ArrowDown" ? 1 : -1) + matches.length) % matches.length);
    } else if (matches.length > 0 && e.key === "Enter") {
      e.preventDefault();
      pick(matches[active]);
    }
  };

  return (
    <div
      ref={root}
      className={`relative ${className}`}
      onFocus={() => setFocused(true)}
      onBlur={(e) => !root.current?.contains(e.relatedTarget) && setFocused(false)}
    >
      <div
        className={`lg-control sq flex h-full w-full items-center gap-2.5 rounded-full px-4 ${
          open ? "!shadow-[0_0_0_1.5px_#4EA7EB,0_0_0_5px_rgba(78,167,235,0.15)]" : ""
        }`}
      >
        <HugeiconsIcon icon={Search01Icon} size={17} strokeWidth={2} className="shrink-0 text-(--nv-text-3)" />
        <input
          ref={input}
          type="search"
          role="combobox"
          aria-label={label}
          aria-autocomplete="list"
          aria-expanded={open}
          aria-controls={`${id}-lista`}
          aria-activedescendant={open && matches.length > 0 ? `${id}-${active}` : undefined}
          autoComplete="off"
          spellCheck={false}
          value={value}
          onChange={(e) => change(e.target.value)}
          onKeyDown={onKeyDown}
          placeholder={placeholder}
          className="h-full w-full min-w-0 bg-transparent text-[14px] text-(--nv-text) outline-none placeholder:text-(--nv-text-3) [&::-webkit-search-cancel-button]:hidden"
        />
        {value && (
          <button
            type="button"
            onClick={() => {
              change("");
              input.current?.focus();
            }}
            aria-label="Limpar pesquisa"
            className="flex h-7 w-7 shrink-0 cursor-pointer items-center justify-center rounded-full text-(--nv-text-3) hover:bg-(--nv-fill) hover:text-(--nv-text)"
          >
            <HugeiconsIcon icon={Cancel01Icon} size={13} strokeWidth={2.2} />
          </button>
        )}
      </div>

      {open && (
        <div
          // Escolher com o rato não tira o foco da pesquisa.
          onPointerDown={(e) => e.preventDefault()}
          className="nuvi-step sq absolute top-full left-0 z-40 mt-2 w-full max-w-[380px] min-w-[260px] rounded-[20px] bg-(--nv-glass-strong) p-1.5 shadow-[inset_0_1px_0_var(--nv-glass-edge),0_0_0_0.5px_var(--nv-line),0_20px_50px_-16px_var(--nv-shadow)] backdrop-blur-2xl"
        >
          <ul ref={list} id={`${id}-lista`} role="listbox" aria-label="Criadores" className="max-h-[320px] overflow-y-auto">
            {matches.map((p, i) => (
              <li
                key={p.id}
                id={`${id}-${i}`}
                role="option"
                aria-selected={i === active}
                onClick={() => pick(p)}
                onPointerMove={() => setIndex(i)}
                className={`flex h-11 cursor-pointer items-center gap-2.5 rounded-[14px] px-2.5 ${i === active ? "bg-(--nv-accent-soft)" : ""}`}
              >
                <CreatorAvatar name={p.name} size={26} />
                <span className="max-w-[60%] shrink-0 truncate text-[14px] font-semibold">{p.name}</span>
                <span className="min-w-0 truncate text-[13px] text-(--nv-text-2)">{at(p.handle)}</span>
              </li>
            ))}
          </ul>
          {matches.length === 0 && (
            <p role="status" className="px-3 py-4 text-center text-[13.5px] text-(--nv-text-2)">
              {people.length === 0 ? "Ainda não há criadores" : "Nenhum criador encontrado"}
            </p>
          )}
        </div>
      )}
    </div>
  );
}
