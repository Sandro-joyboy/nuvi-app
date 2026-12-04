"use client";

// Cartão no canto inferior, como a conversa do LinkedIn: o QR e o link do perfil público para partilhar com as marcas.
// Dá para minimizar (fica só a barra) e fechar (não volta a aparecer nesta conta).
import { useEffect, useMemo, useState } from "react";
import { encode } from "uqr";
import { HugeiconsIcon } from "@hugeicons/react";
import { ArrowDown01Icon, ArrowUp01Icon, Cancel01Icon, Copy01Icon, Share08Icon } from "@hugeicons/core-free-icons";
import { currentAccount } from "@/app/components/account-storage";
import { toast } from "@/app/components/feedback";
import { useProfile } from "./data";
import { CreatorAvatar } from "./CreatorShell";

type State = "open" | "min" | "closed";
const keyOf = () => `nuvi:share-dock:${currentAccount() ?? "anon"}`;

function readState(): State {
  try {
    const v = localStorage.getItem(keyOf());
    return v === "open" || v === "closed" ? v : "min";
  } catch {
    return "min";
  }
}

function Qr({ value }: { value: string }) {
  const { size, path } = useMemo(() => {
    const qr = encode(value, { ecc: "M", border: 2 });
    const d = qr.data.flatMap((row, y) => row.map((on, x) => (on ? `M${x} ${y}h1v1h-1z` : ""))).join("");
    return { size: qr.size, path: d };
  }, [value]);
  return (
    <span className="sq mx-auto block w-fit rounded-[26px] bg-[linear-gradient(135deg,#B8DBFF,#7FB8F5_45%,#C9B6FF)] p-3 shadow-[inset_0_1px_0_rgba(255,255,255,0.6),0_12px_30px_-14px_rgba(10,132,214,0.55)]">
      <svg viewBox={`0 0 ${size} ${size}`} role="img" aria-label="QR code do teu perfil público" shapeRendering="crispEdges" className="block h-[132px] w-[132px]">
        <path d={path} fill="#0B2A4A" fillOpacity="0.82" />
      </svg>
    </span>
  );
}

export default function ShareDock() {
  const [state, setState] = useState<State | null>(null);
  const profile = useProfile().data?.profile;

  // Lê depois de montar (o servidor não sabe o que o criador escolheu) e entra um pouco depois da página.
  useEffect(() => {
    const t = setTimeout(() => setState(readState()), 600);
    return () => clearTimeout(t);
  }, []);

  const set = (s: State) => {
    setState(s);
    try {
      localStorage.setItem(keyOf(), s);
    } catch {
      /* fica só por esta visita */
    }
  };

  if (!state || state === "closed" || !profile?.handle) return null;
  const path = `/c/${profile.handle}`;
  const url = typeof window === "undefined" ? path : `${location.origin}${path}`;
  const shown = url.replace(/^https?:\/\//, "");

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(url);
      toast("Link copiado. Partilha com as marcas.");
    } catch {
      toast("Não foi possível copiar o link.", "erro");
    }
  };
  const share = async () => {
    if (!navigator.share) return copy();
    try {
      await navigator.share({ title: `${profile.name} na Nuvi`, url });
    } catch {
      // O criador cancelou a partilha: nada a fazer.
    }
  };

  const open = state === "open";
  return (
    <section
      aria-label="Partilhar o teu perfil"
      className="nuvi-step sq fixed right-3 bottom-[88px] z-[35] w-[min(340px,calc(100vw-24px))] overflow-hidden rounded-[24px] bg-(--nv-panel) text-(--nv-text) shadow-[0_0_0_0.5px_var(--nv-line),0_20px_50px_-18px_var(--nv-shadow)] lg:right-6 lg:bottom-6"
    >
      {/* Barra: sempre à vista, abre e fecha o cartão */}
      <div className="flex h-14 items-center gap-2.5 pr-2 pl-3">
        <button
          type="button"
          onClick={() => set(open ? "min" : "open")}
          aria-expanded={open}
          className="flex min-w-0 flex-1 cursor-pointer items-center gap-2.5 text-left"
        >
          <CreatorAvatar name={profile.name} avatar={profile.avatar ?? null} size={30} />
          <span className="min-w-0 flex-1 truncate text-[14.5px] font-semibold">Partilha o teu perfil</span>
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-(--nv-text-2) hover:bg-(--nv-fill)">
            <HugeiconsIcon icon={open ? ArrowDown01Icon : ArrowUp01Icon} size={18} strokeWidth={2} />
          </span>
        </button>
        <button
          type="button"
          onClick={() => set("closed")}
          aria-label="Fechar"
          className="flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-full text-(--nv-text-2) hover:bg-(--nv-fill) hover:text-(--nv-text)"
        >
          <HugeiconsIcon icon={Cancel01Icon} size={16} strokeWidth={2} />
        </button>
      </div>

      {open && (
        <div className="border-t border-(--nv-line) px-4 pt-5 pb-4 text-center">
          <Qr value={url} />
          <span className="mt-4 inline-flex max-w-full items-center rounded-full bg-(--nv-fill) px-2.5 py-1 text-[12.5px] font-medium text-(--nv-text-2)">
            <span className="truncate">@{profile.handle}</span>
          </span>
          <p className="mx-auto mt-2 max-w-[280px] text-[13.5px] leading-snug text-(--nv-text-2)">
            Mostra às marcas os teus vídeos, redes e resultados num só link.
          </p>
          <div className="mt-4 flex flex-col gap-2">
            <button type="button" onClick={share} className="nuvi-btn sq !h-11 w-full justify-center gap-2">
              <HugeiconsIcon icon={Share08Icon} size={17} strokeWidth={2} />
              Partilhar
            </button>
            <button
              type="button"
              onClick={copy}
              className="sq flex h-11 w-full cursor-pointer items-center gap-2 rounded-[14px] bg-(--nv-fill) px-3.5 text-[14px] font-semibold transition-colors hover:bg-(--nv-line)"
            >
              <HugeiconsIcon icon={Copy01Icon} size={16} strokeWidth={2} />
              Copiar ligação
              <span className="ml-auto min-w-0 truncate text-[12.5px] font-medium text-(--nv-text-2)">{shown}</span>
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
