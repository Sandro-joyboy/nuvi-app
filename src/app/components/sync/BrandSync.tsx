"use client";

import { useEffect } from "react";
import { HugeiconsIcon } from "@hugeicons/react";
import { AlertCircleIcon, Cancel01Icon } from "@hugeicons/core-free-icons";
import { startSync, syncNow } from "./brand-sync";
import { notify, useSyncStatus, type SyncProblem } from "./status";

const reload = () => window.location.reload();

const PROBLEMS: Record<SyncProblem, { text: string; action: string; run: () => void }> = {
  offline: { text: "Sem ligação ao servidor. As alterações ficam neste browser até voltar.", action: "Tentar de novo", run: syncNow },
  rejected: { text: "Algumas alterações ainda não estão no servidor. Continuam neste browser.", action: "Tentar de novo", run: syncNow },
  signin: { text: "A sessão terminou. As alterações ficam neste browser até entrares.", action: "Entrar", run: reload },
  account: { text: "Entraste com outra conta noutro separador.", action: "Recarregar", run: reload },
  backup: { text: "Não foi possível copiar os teus dados, por isso nada foi enviado. Liberta espaço no browser.", action: "Tentar de novo", run: syncNow },
  full: { text: "O browser está sem espaço para mostrar os dados mais recentes.", action: "Tentar de novo", run: syncNow },
};

/** Sincroniza os dados da marca. Só aparece quando algo precisa de atenção. */
export default function BrandSync() {
  const { problem, notice } = useSyncStatus();

  useEffect(() => startSync(), []);

  const p = problem && PROBLEMS[problem];
  return (
    // Sempre presente, para os leitores de ecrã anunciarem a mensagem quando ela chega.
    <div role="status" className="nuvi-ui pointer-events-none fixed inset-x-4 bottom-24 z-[75] flex justify-center lg:bottom-6">
      {(p || notice) && (
        <div className="nuvi-step sq pointer-events-auto flex max-w-[520px] items-center gap-3 rounded-[20px] bg-(--nv-glass-strong) py-2.5 pr-2.5 pl-4 text-(--nv-text) shadow-[0_0_0_0.5px_var(--nv-line-strong),0_16px_40px_-14px_var(--nv-shadow)]">
          <HugeiconsIcon icon={AlertCircleIcon} size={18} strokeWidth={2} className="shrink-0 text-[#C2410C] dark:text-[#FF9F5A]" />
          <p className="min-w-0 flex-1 text-[13px] leading-snug font-medium">{notice || p?.text}</p>
          {p && (
            <button
              type="button"
              onClick={() => {
                notify("");
                p.run();
              }}
              className="lg-control sq h-9 shrink-0 cursor-pointer rounded-full px-3.5 text-[13px] font-semibold"
            >
              {p.action}
            </button>
          )}
          {notice && (
            <button
              type="button"
              onClick={() => notify("")}
              aria-label="Fechar aviso"
              className="flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-full text-(--nv-text-3) hover:bg-(--nv-fill)"
            >
              <HugeiconsIcon icon={Cancel01Icon} size={14} strokeWidth={2.2} />
            </button>
          )}
        </div>
      )}
    </div>
  );
}
