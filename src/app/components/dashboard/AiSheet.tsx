"use client";

import { useRef } from "react";
import { HugeiconsIcon } from "@hugeicons/react";
import { Cancel01Icon } from "@hugeicons/core-free-icons";
import { useDialog } from "./useDialog";

/** Esfera da Nuvi IA. O tamanho vem de fora (ex.: "h-11 w-11"). */
export function AiOrb({ className }: { className: string }) {
  return (
    <span aria-hidden className={`nuvi-orb ${className}`}>
      <svg viewBox="0 0 24 24" className="relative h-[46%] w-[46%]" fill="#fff">
        <path d="M12 1.5c.8 0 1.3.5 1.6 1.4l1.5 4.6c.2.7.7 1.2 1.4 1.4l4.6 1.5c.9.3 1.4.8 1.4 1.6s-.5 1.3-1.4 1.6l-4.6 1.5c-.7.2-1.2.7-1.4 1.4l-1.5 4.6c-.3.9-.8 1.4-1.6 1.4s-1.3-.5-1.6-1.4l-1.5-4.6c-.2-.7-.7-1.2-1.4-1.4l-4.6-1.5c-.9-.3-1.4-.8-1.4-1.6s.5-1.3 1.4-1.6l4.6-1.5c.7-.2 1.2-.7 1.4-1.4l1.5-4.6c.3-.9.8-1.4 1.6-1.4Z" />
      </svg>
    </span>
  );
}

/** Painel lateral da Nuvi IA, ainda em construção. */
export default function AiSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  if (!open) return null;
  return <SheetBody onClose={onClose} />;
}

function SheetBody({ onClose }: { onClose: () => void }) {
  const ref = useRef<HTMLElement>(null);
  useDialog(true, onClose, ref);

  return (
    <div
      className="fixed inset-0 z-[60] flex justify-end bg-(--nv-scrim) backdrop-blur-[2px] lg:p-2"
      onPointerDown={(e) => e.target === e.currentTarget && onClose()}
    >
      <aside
        ref={ref}
        role="dialog"
        aria-modal="true"
        aria-labelledby="ai-title"
        className="nuvi-sheet sq flex h-full w-full max-w-[420px] flex-col bg-(--nv-panel) shadow-[0_0_0_0.5px_var(--nv-line),-20px_0_60px_-20px_var(--nv-shadow)] lg:rounded-[28px]"
      >
        <header className="flex items-center justify-between gap-3 px-5 pt-5">
          <h2 id="ai-title" className="text-[22px] font-bold tracking-[-0.025em] text-(--nv-text)">
            Nuvi IA
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar Nuvi IA"
            className="lg-control flex h-9 w-9 cursor-pointer items-center justify-center rounded-full text-(--nv-text)"
          >
            <HugeiconsIcon icon={Cancel01Icon} size={16} strokeWidth={2} />
          </button>
        </header>

        <div className="flex flex-1 flex-col items-center justify-center px-6 pb-16 text-center">
          <AiOrb className="h-24 w-24" />
          <p className="mt-6 text-[20px] font-bold tracking-[-0.025em] text-(--nv-text)">Em construção</p>
          <p className="mt-1.5 max-w-[280px] text-[13.5px] leading-relaxed text-(--nv-text-2)">
            Estamos a preparar a assistente da Nuvi. Volta em breve.
          </p>
        </div>
      </aside>
    </div>
  );
}
