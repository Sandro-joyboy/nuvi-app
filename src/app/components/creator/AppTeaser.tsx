"use client";

// Ao entrar na área do criador, uma vez por sessão: a app da Nuvi está a caminho da App Store e do Google Play.
// Só informa: os selos não são links, porque a app ainda não está nas lojas.
import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import { currentAccount } from "@/app/components/account-storage";
import { useDialog } from "@/app/components/dashboard/useDialog";

const AFTER_MS = 1200;
const keyOf = () => `nuvi:app-teaser:${currentAccount() ?? "anon"}`;

function seen() {
  try {
    return sessionStorage.getItem(keyOf()) === "1";
  } catch {
    return true; // sem armazenamento, não incomoda
  }
}

export default function AppTeaser() {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    if (seen()) return;
    let t: ReturnType<typeof setTimeout>;
    const tryOpen = (tries: number) => {
      t = setTimeout(() => {
        if (seen()) return;
        // Espera que não haja outro diálogo aberto.
        if (!document.querySelector('[role="dialog"], [role="alertdialog"]')) setOpen(true);
        else if (tries > 0) tryOpen(tries - 1);
      }, AFTER_MS);
    };
    tryOpen(20);
    return () => clearTimeout(t);
  }, []);
  if (!open) return null;
  return (
    <Teaser
      onClose={() => {
        try {
          sessionStorage.setItem(keyOf(), "1");
        } catch {
          /* fica só por esta visita */
        }
        setOpen(false);
      }}
    />
  );
}

function AppleLogo() {
  return (
    <svg viewBox="0 0 384 512" width="20" height="24" fill="currentColor" aria-hidden>
      <path d="M318.7 268.7c-.2-36.7 16.4-64.4 50-84.8-18.8-26.9-47.2-41.7-84.7-44.6-35.5-2.8-74.3 20.7-88.5 20.7-15 0-49.4-19.7-76.4-19.7C63.3 141.2 4 184.8 4 273.5q0 39.3 14.4 81.2c12.8 36.7 59 126.7 107.2 125.2 25.2-.6 43-17.9 75.8-17.9 31.8 0 48.3 17.9 76.4 17.9 48.6-.7 90.4-82.5 102.6-119.3-65.2-30.7-61.7-90-61.7-91.9zm-56.6-164.2c27.3-32.4 24.8-61.9 24-72.5-24.1 1.4-52 16.4-67.9 34.9-17.5 19.8-27.8 44.3-25.6 71.9 26.1 2 49.9-11.4 69.5-34.3z" />
    </svg>
  );
}

function PlayLogo() {
  return (
    <svg viewBox="0 0 24 26" width="21" height="23" aria-hidden>
      <path d="M2 1.2 12 13 2 24.8c-.5-.3-.8-.9-.8-1.6V2.8c0-.7.3-1.3.8-1.6Z" fill="#4285F4" />
      <path d="M2 1.2c.5-.3 1.2-.3 1.8 0L16 8.4 12 13Z" fill="#34A853" />
      <path d="M16 8.4 21.2 11.4c1.2.7 1.2 2.5 0 3.2L16 17.6 12 13Z" fill="#FBBC04" />
      <path d="M12 13 16 17.6 3.8 24.8c-.6.3-1.3.3-1.8 0Z" fill="#EA4335" />
    </svg>
  );
}

/** Selo de loja, no estilo dos oficiais, com "Brevemente": ainda não leva a lado nenhum. */
function StoreBadge({ store }: { store: "apple" | "google" }) {
  const apple = store === "apple";
  return (
    <div
      role="img"
      aria-label={apple ? "Brevemente na App Store" : "Brevemente no Google Play"}
      className="sq flex h-[52px] flex-1 items-center justify-center gap-2.5 rounded-[14px] bg-black px-3 text-white shadow-[0_0_0_1px_rgba(255,255,255,0.08)]"
    >
      {apple ? <AppleLogo /> : <PlayLogo />}
      <span className="text-left leading-none">
        <span className="block text-[10px] font-medium tracking-[0.01em] text-white/80">{apple ? "Brevemente na" : "Brevemente no"}</span>
        <span className="mt-[3px] block text-[17px] font-semibold tracking-[-0.01em]">{apple ? "App Store" : "Google Play"}</span>
      </span>
    </div>
  );
}

function Teaser({ onClose }: { onClose: () => void }) {
  const ref = useRef<HTMLDivElement>(null);
  useDialog(true, onClose, ref);
  return (
    <div
      className="fixed inset-0 z-[85] flex items-end justify-center bg-(--nv-scrim) backdrop-blur-[3px] sm:items-center sm:p-4"
      onPointerDown={(e) => e.target === e.currentTarget && onClose()}
    >
      <div
        ref={ref}
        role="dialog"
        aria-modal="true"
        aria-labelledby="app-teaser-title"
        aria-describedby="app-teaser-body"
        className="nuvi-step sq w-full max-w-[420px] overflow-hidden rounded-t-[30px] bg-(--nv-panel) text-center text-(--nv-text) shadow-[0_0_0_0.5px_var(--nv-line),0_30px_80px_-20px_var(--nv-shadow)] sm:rounded-[30px]"
      >
        <div className="bg-[linear-gradient(180deg,#DDEFFC,transparent)] px-6 pt-9 pb-2 dark:bg-[linear-gradient(180deg,rgba(78,167,235,0.18),transparent)]">
          {/* O ícone da app: redondo e plano */}
          <span className="nuvi-tick mx-auto flex h-[84px] w-[84px] items-center justify-center rounded-full bg-nuvi">
            <Image src="/nuvi-logo-cloud.png" alt="" width={60} height={37} draggable={false} />
          </span>
        </div>
        <div className="px-6 pt-3 pb-6">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-(--nv-accent-soft) px-3 py-1 text-[12px] font-bold text-[#0A84D6] dark:text-[#7CC4F5]">
            <span className="relative flex h-2 w-2">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[#4EA7EB] opacity-60 motion-reduce:animate-none" />
              <span className="relative inline-flex h-2 w-2 rounded-full bg-[#4EA7EB]" />
            </span>
            Em construção
          </span>
          <h2 id="app-teaser-title" className="mt-3 text-[23px] leading-tight font-bold tracking-[-0.025em]">
            A app da Nuvi está a caminho
          </h2>
          <p id="app-teaser-body" className="mx-auto mt-2 max-w-[320px] text-[14.5px] leading-relaxed text-(--nv-text-2)">
            Estamos a construir a app para iPhone e Android. Brevemente vais poder gravar, entregar e receber os avisos direto no telemóvel.
          </p>
          <div className="mt-5 flex gap-2.5">
            <StoreBadge store="apple" />
            <StoreBadge store="google" />
          </div>
          <button type="button" onClick={onClose} className="nuvi-btn sq mt-4 !h-12 w-full justify-center">
            Entendido
          </button>
        </div>
      </div>
    </div>
  );
}
