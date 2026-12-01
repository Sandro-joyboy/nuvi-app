"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { HugeiconsIcon } from "@hugeicons/react";
import { Add01Icon, Building03Icon, Cancel01Icon, Tick02Icon } from "@hugeicons/core-free-icons";
import { addCompany, currentCompany, listCompanies, openCompany } from "./companies";
import { CompanyLogo } from "./ui";
import { useDialog } from "./useDialog";

const MAX_NAME = 60;
const SAVE_ERROR = "O browser não deixou guardar. Liberta espaço ou desativa a navegação privada.";

/** Mudar de empresa, ou adicionar outra. Montar só quando abre. */
export default function CompanyDialog({ onClose }: { onClose: () => void }) {
  const ref = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const [companies] = useState(listCompanies);
  const [current] = useState(currentCompany);
  const [adding, setAdding] = useState(false);
  const [name, setName] = useState("");
  const [error, setError] = useState("");
  useDialog(true, onClose, ref);
  const alone = companies.length === 1;

  useEffect(() => {
    if (adding) input.current?.focus();
  }, [adding]);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const clean = name.trim().replace(/\s+/g, " ");
    if (clean.length < 2) return setError("Escreve o nome da empresa.");
    if (companies.some((c) => c.name.toLowerCase() === clean.toLowerCase())) return setError("Já tens uma empresa com este nome.");
    if (!addCompany(clean)) setError(SAVE_ERROR);
  };

  return (
    <div
      className="fixed inset-0 z-[60] flex items-center justify-center bg-(--nv-scrim) p-4 backdrop-blur-[3px]"
      onPointerDown={(e) => e.target === e.currentTarget && onClose()}
    >
      <div
        ref={ref}
        role="dialog"
        aria-modal="true"
        aria-labelledby="company-title"
        className="nuvi-step sq relative flex max-h-full w-full max-w-[400px] flex-col rounded-[28px] bg-(--nv-glass-strong) p-6 text-(--nv-text) shadow-[0_0_0_0.5px_var(--nv-line),0_30px_80px_-20px_var(--nv-shadow)]"
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="Fechar"
          className="lg-control !absolute top-4 right-4 flex h-9 w-9 cursor-pointer items-center justify-center rounded-full"
        >
          <HugeiconsIcon icon={Cancel01Icon} size={16} strokeWidth={2} />
        </button>

        {(adding || alone) && (
          <span aria-hidden className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-(--nv-accent-soft) text-[#4EA7EB]">
            <HugeiconsIcon icon={Building03Icon} size={22} strokeWidth={1.8} />
          </span>
        )}
        <h2 id="company-title" className={`text-[20px] leading-tight font-bold tracking-[-0.025em] ${adding || alone ? "text-center" : "pr-10"}`}>
          {adding ? "Adicionar empresa" : alone ? "Ainda não tens outra empresa" : "Mudar de empresa"}
        </h2>
        {(adding || alone) && (
          <p className="mx-auto mt-1.5 max-w-[300px] text-center text-[14px] leading-relaxed text-(--nv-text-2)">
            Cada empresa tem as suas campanhas, mensagens e definições.
          </p>
        )}

        {adding ? (
          <form onSubmit={submit} noValidate className="mt-5">
            <label htmlFor="company-name" className="text-[13px] font-semibold">
              Nome da empresa
            </label>
            <input
              ref={input}
              id="company-name"
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                setError("");
              }}
              maxLength={MAX_NAME}
              autoComplete="organization"
              placeholder="Ex.: Moco"
              aria-invalid={!!error}
              aria-describedby={error ? "company-error" : undefined}
              className="mt-1.5 h-12 w-full rounded-[14px] border border-(--nv-line-strong) bg-(--nv-solid) px-4 text-[15px] outline-none placeholder:text-(--nv-text-3) focus:border-[#0076E8] dark:focus:border-[#60B5FF]"
            />
            {error && (
              <p id="company-error" role="alert" className="mt-2 text-[13px] font-medium text-[#D70015] dark:text-[#FF6961]">
                {error}
              </p>
            )}
            <div className="mt-5 grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => {
                  setAdding(false);
                  setError("");
                }}
                className="lg-control sq h-11 cursor-pointer rounded-full text-[14px] font-semibold"
              >
                Voltar
              </button>
              <button type="submit" className="nuvi-btn-sm sq !h-11 w-full">
                Adicionar
              </button>
            </div>
          </form>
        ) : (
          <>
            {!alone && (
              <ul className="mt-4 flex min-h-0 flex-col gap-1 overflow-y-auto">
                {companies.map((c) => (
                  <li key={c.id}>
                    <button
                      type="button"
                      aria-current={c.id === current ? "true" : undefined}
                      onClick={() => {
                        if (c.id === current) onClose();
                        else if (!openCompany(c.id)) setError(SAVE_ERROR);
                      }}
                      className="flex w-full cursor-pointer items-center gap-3 rounded-[16px] p-2.5 text-left hover:bg-(--nv-fill)"
                    >
                      <CompanyLogo name={c.name} logo={c.logo} />
                      <span className="min-w-0 flex-1 truncate text-[15px] font-semibold">{c.name}</span>
                      {c.id === current && (
                        <HugeiconsIcon icon={Tick02Icon} size={18} strokeWidth={2.4} className="shrink-0 text-[#0076E8] dark:text-[#60B5FF]" />
                      )}
                    </button>
                  </li>
                ))}
              </ul>
            )}
            {error && (
              <p role="alert" className="mt-3 text-[13px] font-medium text-[#D70015] dark:text-[#FF6961]">
                {error}
              </p>
            )}
            <button type="button" onClick={() => setAdding(true)} className="nuvi-btn-sm sq mt-5 !h-11 w-full shrink-0">
              <HugeiconsIcon icon={Add01Icon} size={16} strokeWidth={2.4} />
              Adicionar outra
            </button>
          </>
        )}
      </div>
    </div>
  );
}
