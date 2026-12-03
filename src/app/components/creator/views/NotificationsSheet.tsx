"use client";

import { useEffect, useRef } from "react";
import Link from "next/link";
import { HugeiconsIcon } from "@hugeicons/react";
import { ArrowRight01Icon, Cancel01Icon, CheckmarkBadge01Icon } from "@hugeicons/core-free-icons";
import { useDialog } from "@/app/components/dashboard/useDialog";
import { readAllNotifications, readNotifications, useNotifications, type Notification } from "../data";
import { NuviEmpty, ui } from "../parts";

const WHEN = new Intl.DateTimeFormat("pt-PT", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });

/** O sino do criador: os avisos da Nuvi (candidaturas, entregas, mensagens, pagamentos). */
export default function NotificationsSheet({ onClose, onChanged }: { onClose: () => void; onChanged: () => void }) {
  const { data, loading, reload } = useNotifications();
  const panel = useRef<HTMLDivElement>(null);
  useDialog(true, onClose, panel);
  const items = data?.items ?? [];
  const unread = items.filter((n) => !n.read).length;

  // Ao fechar, o número do sino volta a ser lido.
  useEffect(() => () => onChanged(), [onChanged]);

  const open = async (n: Notification) => {
    if (!n.read) {
      await readNotifications([n.id]);
      reload();
    }
    onClose();
  };
  const readAll = async () => {
    await readAllNotifications();
    reload();
  };

  return (
    <div
      className="fixed inset-0 z-[60] flex justify-end bg-(--nv-scrim) backdrop-blur-[2px] sm:p-3"
      onPointerDown={(e) => e.target === e.currentTarget && onClose()}
    >
      <aside
        ref={panel}
        role="dialog"
        aria-modal="true"
        aria-labelledby="avisos-titulo"
        className="sq flex h-full w-full max-w-[420px] flex-col bg-(--nv-panel) shadow-[0_0_0_0.5px_var(--nv-line),-20px_0_60px_-20px_var(--nv-shadow)] sm:rounded-[28px]"
      >
        <header className="flex items-center justify-between gap-3 px-5 pt-5 pb-4">
          <h2 id="avisos-titulo" className="text-[22px] font-bold tracking-[-0.025em]">
            Avisos
          </h2>
          <div className="flex items-center gap-2">
            {unread > 0 && (
              <button type="button" onClick={readAll} className={`${ui.secondaryBtn} !h-9 !px-3.5 !text-[13px]`}>
                Marcar tudo como lido
              </button>
            )}
            <button type="button" onClick={onClose} aria-label="Fechar avisos" className={`${ui.iconBtn} !h-9 !w-9`}>
              <HugeiconsIcon icon={Cancel01Icon} size={16} strokeWidth={2} />
            </button>
          </div>
        </header>

        <div className="min-h-0 flex-1 overflow-y-auto border-t border-(--nv-line) px-3 pb-4">
          {loading && !data ? (
            <div className="m-3 h-24 animate-pulse rounded-[18px] bg-(--nv-fill) motion-reduce:animate-none" />
          ) : items.length === 0 ? (
            <NuviEmpty icon="tick" title="Tudo em dia" text="Quando uma marca te aceitar, aprovar um vídeo ou te escrever, aparece aqui." />
          ) : (
            <ul className="flex flex-col gap-1.5 pt-3">
              {items.map((n) => {
                const inner = (
                  <>
                    <span className={`${ui.icon} !h-10 !w-10 ${n.read ? "opacity-60" : ""}`}>
                      <HugeiconsIcon icon={CheckmarkBadge01Icon} size={18} strokeWidth={2} />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="flex items-center gap-2">
                        <span className={`truncate text-[14.5px] ${n.read ? "font-semibold text-(--nv-text-2)" : "font-bold"}`}>{n.title}</span>
                        {!n.read && <span aria-label="Por ler" className="h-2 w-2 shrink-0 rounded-full bg-nuvi" />}
                      </span>
                      <span className="block text-[13px] leading-snug text-(--nv-text-2)">{n.body}</span>
                      <span className="mt-1 block text-[11.5px] font-medium text-(--nv-text-2)">
                        {n.tag} · {WHEN.format(new Date(n.createdAt))}
                      </span>
                    </span>
                    {n.href && <HugeiconsIcon icon={ArrowRight01Icon} size={16} strokeWidth={2} className="mt-3 shrink-0 text-(--nv-text-2)" />}
                  </>
                );
                const cls = "sq flex w-full items-start gap-3 rounded-[18px] p-3 text-left transition-colors hover:bg-(--nv-fill)";
                return (
                  <li key={n.id}>
                    {n.href ? (
                      <Link href={n.href} onClick={() => void open(n)} className={cls}>
                        {inner}
                      </Link>
                    ) : (
                      <button type="button" onClick={() => void open(n)} className={cls}>
                        {inner}
                      </button>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </aside>
    </div>
  );
}
