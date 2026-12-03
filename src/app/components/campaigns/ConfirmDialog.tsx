"use client";

import { useRef } from "react";
import { HugeiconsIcon } from "@hugeicons/react";
import { Delete02Icon } from "@hugeicons/core-free-icons";
import { useDialog } from "@/app/components/dashboard/useDialog";

/** Confirmação curta antes de apagar ou sair. O foco começa em "Cancelar". */
export default function ConfirmDialog({
  title,
  body,
  error,
  confirmLabel,
  cancelLabel = "Cancelar",
  busy = false,
  icon = Delete02Icon,
  onConfirm,
  onClose,
}: {
  title: string;
  body: string;
  error?: string;
  confirmLabel: string;
  cancelLabel?: string;
  /** A ação está a decorrer: os botões ficam bloqueados (nada de duplo clique). */
  busy?: boolean;
  icon?: typeof Delete02Icon;
  onConfirm: () => void;
  onClose: () => void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const cancel = useRef<HTMLButtonElement>(null);
  useDialog(true, onClose, ref, cancel);
  return (
    <div
      className="fixed inset-0 z-[60] flex items-center justify-center bg-(--nv-scrim) p-4 backdrop-blur-[3px]"
      onPointerDown={(e) => e.target === e.currentTarget && onClose()}
    >
      <div
        ref={ref}
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="confirm-title"
        aria-describedby="confirm-body"
        className="nuvi-step sq w-full max-w-[360px] rounded-[26px] bg-(--nv-glass-strong) p-6 text-(--nv-text) shadow-[0_0_0_0.5px_var(--nv-line),0_30px_80px_-20px_var(--nv-shadow)]"
      >
        <span
          aria-hidden
          className="mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-[#FFE5E7] text-[#D70015] dark:bg-[#FF3B30]/20 dark:text-[#FF8A80]"
        >
          <HugeiconsIcon icon={icon} size={22} strokeWidth={1.9} />
        </span>
        <h2 id="confirm-title" className="text-[19px] font-bold tracking-[-0.02em]">
          {title}
        </h2>
        <p id="confirm-body" className="mt-1.5 text-[14px] leading-relaxed text-(--nv-text-2)">
          {body}
        </p>
        {error && (
          <p role="alert" className="mt-3 text-[13px] font-medium text-[#D70015] dark:text-[#FF6961]">
            {error}
          </p>
        )}
        <div className="mt-5 grid grid-cols-2 gap-2">
          <button
            ref={cancel}
            type="button"
            onClick={onClose}
            disabled={busy}
            className="lg-control sq h-11 cursor-pointer rounded-full text-[14px] font-semibold"
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={busy}
            className="sq h-11 cursor-pointer rounded-full bg-[#D70015] text-[14px] font-semibold text-white disabled:cursor-wait disabled:opacity-60"
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
