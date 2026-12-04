"use client";

// Aviso no canto: termos, privacidade e o que a Nuvi guarda no browser. Aparece uma vez por browser
// e fica aceite (com a data e a versão, para voltar a perguntar se os documentos mudarem).
// Não é um modal: não tapa o ecrã nem bloqueia o resto.
import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { HugeiconsIcon } from "@hugeicons/react";
import { CookieIcon } from "@hugeicons/core-free-icons";

const KEY = "nuvi:consent";
/** Sobe quando os Termos ou a Política mudarem: volta a perguntar a toda a gente. */
const VERSION = 1;
/** Áreas com a barra de navegação em baixo no telemóvel: o aviso fica por cima dela. */
const WITH_TAB_BAR = /^\/(painel|campanhas|criador)(\/|$)/;

function accepted(): boolean {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? "null") as { v?: number } | null;
    return v?.v === VERSION;
  } catch {
    return false;
  }
}

export default function ConsentNotice() {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (accepted()) return;
    // Depois de a página assentar, para não competir com o primeiro ecrã.
    const t = setTimeout(() => setOpen(true), 900);
    return () => clearTimeout(t);
  }, []);

  if (!open) return null;

  const accept = () => {
    try {
      localStorage.setItem(KEY, JSON.stringify({ v: VERSION, at: new Date().toISOString() }));
    } catch {
      /* navegação privada: fecha na mesma, volta a aparecer na próxima visita */
    }
    setOpen(false);
  };

  return (
    <section
      aria-label="Termos e privacidade"
      className={`nuvi-ui nuvi-rise-sheet fixed inset-x-3 z-[55] mx-auto max-w-[400px] sm:inset-x-auto sm:bottom-5 sm:left-5 sm:mx-0 ${
        WITH_TAB_BAR.test(pathname) ? "bottom-[calc(env(safe-area-inset-bottom)+5.75rem)] lg:bottom-5" : "bottom-[calc(env(safe-area-inset-bottom)+0.75rem)]"
      }`}
    >
      <div className="sq rounded-[24px] bg-(--nv-glass-strong) p-4 text-(--nv-text) shadow-[inset_0_1px_0_var(--nv-glass-edge),0_0_0_0.5px_var(--nv-line),0_24px_60px_-18px_var(--nv-shadow)] backdrop-blur-2xl">
        <div className="flex items-start gap-3">
          <span aria-hidden className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-(--nv-accent-soft) text-[#0076E8] dark:text-[#60B5FF]">
            <HugeiconsIcon icon={CookieIcon} size={20} strokeWidth={1.9} />
          </span>
          <div className="min-w-0">
            <p className="text-[15px] font-bold tracking-[-0.015em]">A tua privacidade</p>
            <p className="mt-1 text-[13px] leading-snug text-(--nv-text-2)">
              Guardamos só o essencial para manter a sessão aberta e as tuas preferências, e contamos visitas sem cookies. Ao continuar, aceitas os{" "}
              <Link href="/termos" className="font-semibold text-[#0076E8] underline-offset-2 hover:underline dark:text-[#60B5FF]">
                Termos
              </Link>{" "}
              e a{" "}
              <Link href="/privacidade" className="font-semibold text-[#0076E8] underline-offset-2 hover:underline dark:text-[#60B5FF]">
                Política de Privacidade
              </Link>
              .
            </p>
          </div>
        </div>
        <div className="mt-3.5 flex gap-2">
          <Link
            href="/privacidade"
            className="lg-control sq inline-flex h-10 flex-1 items-center justify-center rounded-full text-[13.5px] font-semibold text-(--nv-text)"
          >
            Saber mais
          </Link>
          <button type="button" onClick={accept} className="nuvi-btn-sm sq !h-10 flex-1 !text-[13.5px]">
            Aceitar
          </button>
        </div>
      </div>
    </section>
  );
}
