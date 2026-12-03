"use client";

// Quando a sessão termina a meio do trabalho: aparece um aviso para voltar a entrar e,
// depois de entrar, a pessoa volta à mesma página com o que estava a escrever.
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { HugeiconsIcon } from "@hugeicons/react";
import { LockPasswordIcon } from "@hugeicons/core-free-icons";
import { currentAccount } from "@/app/components/account-storage";
import { useDialog } from "@/app/components/dashboard/useDialog";

/* ---------------- Sessão terminada ---------------- */

let expired = false;
const listeners = new Set<() => void>();

/** Chamado pela API quando o servidor responde 401. */
export function sessionExpired() {
  if (expired) return;
  expired = true;
  listeners.forEach((l) => l());
}

const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};

/** Montado em cada área. Só aparece quando a sessão acabou. */
export function SessionExpiredDialog() {
  const open = useSyncExternalStore(
    subscribe,
    () => expired,
    () => false,
  );
  if (!open) return null;
  return <Dialog />;
}

function Dialog() {
  const panel = useRef<HTMLDivElement>(null);
  const go = useRef<HTMLAnchorElement>(null);
  // Fechar não faz sentido: sem sessão nada se guarda. O Esc não fecha.
  useDialog(true, () => {}, panel, go);
  const next = typeof window === "undefined" ? "/" : location.pathname + location.search + location.hash;
  return (
    <div className="fixed inset-0 z-[95] flex items-end justify-center bg-(--nv-scrim) backdrop-blur-[3px] sm:items-center sm:p-4">
      <div
        ref={panel}
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="session-title"
        aria-describedby="session-body"
        className="nuvi-step sq w-full max-w-[400px] rounded-t-[28px] bg-(--nv-panel) p-6 shadow-[0_0_0_0.5px_var(--nv-line),0_30px_80px_-20px_var(--nv-shadow)] sm:rounded-[28px]"
      >
        <span aria-hidden className="mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-(--nv-accent-soft) text-(--nv-accent)">
          <HugeiconsIcon icon={LockPasswordIcon} size={22} strokeWidth={1.9} />
        </span>
        <h2 id="session-title" className="text-[20px] font-bold tracking-[-0.02em]">
          A tua sessão terminou
        </h2>
        <p id="session-body" className="mt-1.5 text-[14px] leading-relaxed text-(--nv-text-2)">
          Por segurança, volta a entrar. O que estavas a escrever fica guardado neste separador e voltas a esta página.
        </p>
        <a ref={go} href={`/entrar?next=${encodeURIComponent(next)}`} className="nuvi-btn sq mt-5 !h-12 w-full justify-center">
          Entrar outra vez
        </a>
      </div>
    </div>
  );
}

/* ---------------- Rascunhos ---------------- */

const draftKey = (key: string) => `nuvi:draft:${currentAccount() ?? "anon"}:${key}`;

/**
 * Como useState(""), mas o texto fica guardado neste separador enquanto se escreve.
 * Sobrevive a voltar a entrar e a recarregar a página; `clear()` depois de enviar.
 */
export function useDraft(key: string): [string, (v: string) => void, () => void] {
  const [value, setValue] = useState("");

  useEffect(() => {
    // Lê no browser, depois de montar (o servidor não tem sessionStorage).
    let saved = "";
    try {
      saved = sessionStorage.getItem(draftKey(key)) ?? "";
    } catch {
      /* sem armazenamento */
    }
    const t = setTimeout(() => setValue(saved), 0);
    return () => clearTimeout(t);
  }, [key]);

  const set = useCallback(
    (v: string) => {
      setValue(v);
      try {
        if (v.trim()) sessionStorage.setItem(draftKey(key), v);
        else sessionStorage.removeItem(draftKey(key));
      } catch {
        /* sem armazenamento: continua só em memória */
      }
    },
    [key],
  );
  const clear = useCallback(() => set(""), [set]);
  return [value, set, clear];
}
