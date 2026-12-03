"use client";

// Apagar a conta, para marcas e criadores. Diz claramente o que desaparece e o que fica
// (sem nome) para as outras contas, pede para escrever APAGAR e, com dois passos, um código.
import { useRef, useState, type FormEvent } from "react";
import { HugeiconsIcon } from "@hugeicons/react";
import { Delete02Icon } from "@hugeicons/core-free-icons";
import { currentAccount } from "@/app/components/account-storage";
import { clearAllPaymentMethods } from "@/app/components/dashboard/payment-methods";
import { useTwoFactor } from "@/app/components/dashboard/TwoFactor";
import { useDialog } from "@/app/components/dashboard/useDialog";
import { api } from "@/app/components/sync/api";

const CONFIRM = "APAGAR";

const WHAT: Record<"marca" | "criador", { gone: string[]; kept: string }> = {
  marca: {
    gone: [
      "O teu nome, e-mail, foto e as definições da empresa",
      "Campanhas sem candidatos, contactos, avisos e estatísticas",
      "O acesso: a sessão fecha e não voltas a entrar nesta conta",
    ],
    kept: "Os criadores que trabalharam contigo continuam a ver as campanhas, os vídeos aprovados, os pagamentos e as mensagens, mas em nome de “Marca apagada”.",
  },
  criador: {
    gone: [
      "O teu nome, @, e-mail, foto, idade e província",
      "Redes ligadas, método de pagamento, candidaturas por decidir e vídeos não aprovados",
      "O acesso: a sessão fecha e não voltas a entrar nesta conta",
    ],
    kept: "As marcas guardam os vídeos que aprovaram e pagaram, os registos desses pagamentos e as mensagens que trocaram contigo, mas em nome de “Conta apagada”.",
  },
};

export default function DeleteAccountDialog({ role, onClose }: { role: "marca" | "criador"; onClose: () => void }) {
  const panel = useRef<HTMLDivElement>(null);
  const cancel = useRef<HTMLButtonElement>(null);
  useDialog(true, onClose, panel, cancel);
  const { status } = useTwoFactor();
  const [typed, setTyped] = useState("");
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [fail, setFail] = useState("");
  const needsCode = status?.enabled === true;
  const ready = typed.trim().toUpperCase() === CONFIRM && (!needsCode || code.trim().length >= 6) && !!status;
  const what = WHAT[role];

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!ready || busy) return;
    setBusy(true);
    setFail("");
    const account = currentAccount();
    const r = await api("POST", "/api/account/delete", { confirm: typed, ...(needsCode && { code }) });
    if (!r.ok) {
      setBusy(false);
      return setFail(r.error);
    }
    // Nada da conta fica neste browser.
    try {
      clearAllPaymentMethods();
      if (account) for (const key of Object.keys(localStorage)) if (key.includes(account)) localStorage.removeItem(key);
    } catch {
      /* sem armazenamento */
    }
    // Recarrega de propósito: nada da conta fica em memória.
    // eslint-disable-next-line @next/next/no-location-assign-relative-destination
    window.location.assign("/");
  };

  return (
    <div
      className="fixed inset-0 z-[70] flex items-end justify-center bg-(--nv-scrim) backdrop-blur-[3px] sm:items-center sm:p-4"
      onPointerDown={(e) => e.target === e.currentTarget && !busy && onClose()}
    >
      <div
        ref={panel}
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="delete-title"
        className="nuvi-step sq nuvi-scroll max-h-[92dvh] w-full max-w-[460px] overflow-y-auto rounded-t-[28px] bg-(--nv-panel) p-5 shadow-[0_0_0_0.5px_var(--nv-line),0_30px_80px_-20px_var(--nv-shadow)] sm:rounded-[28px] sm:p-6"
      >
        <span
          aria-hidden
          className="mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-[#FFE5E7] text-[#D70015] dark:bg-[#FF3B30]/20 dark:text-[#FF8A80]"
        >
          <HugeiconsIcon icon={Delete02Icon} size={22} strokeWidth={1.9} />
        </span>
        <h2 id="delete-title" className="text-[20px] font-bold tracking-[-0.02em]">
          Apagar a conta?
        </h2>
        <p className="mt-1 text-[14px] text-(--nv-text-2)">Não dá para desfazer.</p>

        <p className="mt-4 text-[13px] font-bold">O que apagamos</p>
        <ul className="mt-1.5 flex list-disc flex-col gap-1 pl-5 text-[13.5px] text-(--nv-text-2)">
          {what.gone.map((g) => (
            <li key={g}>{g}</li>
          ))}
        </ul>
        <p className="mt-3 text-[13px] font-bold">O que fica, sem o teu nome</p>
        <p className="mt-1 text-[13.5px] text-(--nv-text-2)">{what.kept}</p>
        <p className="mt-3 text-[12.5px] text-(--nv-text-3)">
          Se tiveres dinheiro por receber, por levantar ou por pagar, fecha isso primeiro. Avisamos-te se for o caso.
        </p>

        <form onSubmit={submit} className="mt-5 flex flex-col gap-3">
          <label className="block">
            <span className="mb-1.5 block text-[12.5px] font-semibold text-(--nv-text-2)">
              Escreve <strong className="text-(--nv-text)">{CONFIRM}</strong> para confirmar
            </span>
            <input
              value={typed}
              onChange={(e) => setTyped(e.target.value)}
              autoComplete="off"
              autoCapitalize="characters"
              spellCheck={false}
              className="sq h-11 w-full rounded-[14px] border border-(--nv-line-strong) bg-(--nv-solid) px-3.5 text-[15px] font-semibold tracking-[0.08em] outline-none focus:border-[#D70015] focus:shadow-[0_0_0_4px_rgba(215,0,21,0.12)]"
            />
          </label>
          {needsCode && (
            <label className="block">
              <span className="mb-1.5 block text-[12.5px] font-semibold text-(--nv-text-2)">Código da app ou de recuperação</span>
              <input
                value={code}
                onChange={(e) => setCode(e.target.value)}
                autoComplete="one-time-code"
                inputMode="text"
                spellCheck={false}
                className="sq h-11 w-full rounded-[14px] border border-(--nv-line-strong) bg-(--nv-solid) px-3.5 text-[15px] tracking-[0.12em] outline-none focus:border-[#4EA7EB]"
              />
            </label>
          )}
          {fail && (
            <p role="alert" className="text-[13.5px] font-semibold text-[#D70015] dark:text-[#FF6961]">
              {fail}
            </p>
          )}
          <div className="mt-1 grid grid-cols-2 gap-2">
            <button
              ref={cancel}
              type="button"
              onClick={onClose}
              disabled={busy}
              className="lg-control sq h-11 cursor-pointer rounded-full text-[14.5px] font-semibold"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={!ready || busy}
              className="sq h-11 cursor-pointer rounded-full bg-[#D70015] text-[14.5px] font-semibold text-white transition-opacity hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-40"
            >
              {busy ? "A apagar…" : "Apagar conta"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
