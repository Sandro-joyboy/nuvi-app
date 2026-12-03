"use client";

// Respostas visíveis comuns às duas áreas: a mensagem curta depois de uma ação ("Guardado"),
// o aviso de sem internet e o erro de carregar com "Tentar de novo".
import { useSyncExternalStore } from "react";
import { HugeiconsIcon } from "@hugeicons/react";
import { Alert02Icon, Tick02Icon, WifiDisconnected02Icon } from "@hugeicons/core-free-icons";

/* ---------------- Mensagem depois de uma ação ---------------- */

type Toast = { id: number; text: string; tone: "ok" | "erro" };
let current: Toast | null = null;
let seq = 0;
let timer: ReturnType<typeof setTimeout> | undefined;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

/** Mostra uma mensagem curta no topo do ecrã durante ~3 s. */
export function toast(text: string, tone: Toast["tone"] = "ok") {
  current = { id: ++seq, text, tone };
  clearTimeout(timer);
  timer = setTimeout(() => {
    current = null;
    emit();
  }, 3000);
  emit();
}

const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};

/** Montado uma vez por área (painel, criador, admin). */
export function Toaster() {
  const t = useSyncExternalStore(
    subscribe,
    () => current,
    () => null,
  );
  return (
    <div aria-live="polite" role="status" className="pointer-events-none fixed inset-x-0 top-[max(12px,env(safe-area-inset-top))] z-[90] flex justify-center px-4">
      {t && (
        <div
          key={t.id}
          className="nuvi-pop sq flex max-w-[min(92vw,440px)] items-center gap-2 rounded-full bg-(--nv-glass-strong) px-4 py-2.5 text-[13.5px] font-semibold text-(--nv-text) shadow-[inset_0_1px_0_var(--nv-glass-edge),0_0_0_0.5px_var(--nv-line),0_14px_34px_-12px_var(--nv-shadow)] backdrop-blur-2xl"
        >
          <HugeiconsIcon
            icon={t.tone === "ok" ? Tick02Icon : Alert02Icon}
            size={16}
            strokeWidth={2.4}
            className={`shrink-0 ${t.tone === "ok" ? "text-[#34C759]" : "text-[#FF3B30]"}`}
          />
          <span className="min-w-0">{t.text}</span>
        </div>
      )}
    </div>
  );
}

/* ---------------- Sem internet ---------------- */

const subscribeOnline = (l: () => void) => {
  window.addEventListener("online", l);
  window.addEventListener("offline", l);
  return () => {
    window.removeEventListener("online", l);
    window.removeEventListener("offline", l);
  };
};

function useOnline() {
  return useSyncExternalStore(
    subscribeOnline,
    () => navigator.onLine,
    () => true,
  );
}

/** Faixa fixa em baixo quando o telemóvel perde a rede. Some sozinha quando volta. */
export function OfflineBanner() {
  const online = useOnline();
  if (online) return null;
  return (
    <div
      role="status"
      className="pointer-events-none fixed inset-x-0 bottom-[calc(env(safe-area-inset-bottom)+88px)] z-[85] flex justify-center px-4 lg:bottom-6"
    >
      <div className="nuvi-pop sq flex items-center gap-2 rounded-full bg-[#1C1C1E] px-4 py-2.5 text-[13.5px] font-semibold text-white shadow-[0_14px_34px_-12px_rgba(0,0,0,0.5)]">
        <HugeiconsIcon icon={WifiDisconnected02Icon} size={16} strokeWidth={2.2} className="shrink-0" />
        Sem internet. Tentamos de novo quando voltar.
      </div>
    </div>
  );
}

/* ---------------- Erro ao carregar ---------------- */

/** Quando um ecrã não conseguiu ler os dados: diz o quê e deixa tentar outra vez. */
export function LoadError({ message, onRetry, compact = false }: { message?: string; onRetry: () => void; compact?: boolean }) {
  const online = useOnline();
  return (
    <div role="alert" className={`flex flex-col items-center justify-center text-center ${compact ? "py-6" : "py-16"}`}>
      <span aria-hidden className="flex h-12 w-12 items-center justify-center rounded-full bg-(--nv-fill) text-(--nv-text-2)">
        <HugeiconsIcon icon={online ? Alert02Icon : WifiDisconnected02Icon} size={22} strokeWidth={1.9} />
      </span>
      <p className="mt-3 text-[15px] font-semibold">{online ? "Não foi possível carregar" : "Estás sem internet"}</p>
      <p className="mt-1 max-w-[320px] text-[13.5px] text-(--nv-text-2)">
        {online ? message || "Algo falhou do nosso lado. Tenta outra vez." : "Liga-te à rede e tenta outra vez."}
      </p>
      <button
        type="button"
        onClick={onRetry}
        className="lg-control sq mt-4 h-10 cursor-pointer rounded-full px-5 text-[14px] font-semibold"
      >
        Tentar de novo
      </button>
    </div>
  );
}

/** O primeiro pedido que falhou e não tem nada para mostrar (com dados antigos, continua a mostrá-los). */
export function failedOf(queries: { error: string; data: unknown; reload: () => void }[]) {
  const failed = queries.find((q) => q.error && !q.data);
  return failed ? { message: failed.error, retry: () => queries.forEach((q) => q.reload()) } : null;
}
