"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { HugeiconsIcon } from "@hugeicons/react";
import { UserGroupIcon } from "@hugeicons/core-free-icons";
import { COMPANIES_KEY, readCompanies, userKey } from "@/app/components/account-storage";
import { api } from "@/app/components/sync/api";
import { openCompany } from "./companies";

// Abre o convite do e-mail. O login já foi pedido pelo /painel; aqui só se aceita com a conta aberta.
export default function TeamInvite() {
  const [token, setToken] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    // O código vem no endereço e sai logo dele (não fica no histórico nem em capturas de ecrã).
    const t = new URLSearchParams(location.search).get("t") ?? "";
    history.replaceState(null, "", "/painel/convite");
    const id = setTimeout(() => setToken(t), 0);
    return () => clearTimeout(id);
  }, []);

  const accept = async () => {
    if (!token || busy) return;
    setBusy(true);
    setError("");
    const r = await api<{ company: { id: string; name: string } }>("POST", "/api/brand/team/accept", { token });
    if (!r.ok || !r.data) {
      setBusy(false);
      return setError(r.error);
    }
    const c = r.data.company;
    try {
      const list = readCompanies().filter((x) => x.id !== c.id);
      localStorage.setItem(userKey(COMPANIES_KEY), JSON.stringify([...list, c]));
    } catch {
      /* a lista volta a vir do servidor ao abrir o painel */
    }
    // Recarrega o painel do zero, já com a empresa nova aberta.
    // eslint-disable-next-line @next/next/no-location-assign-relative-destination
    if (!openCompany(c.id)) window.location.assign("/painel");
  };

  return (
    <div className="nuvi-ui mx-auto flex min-h-[60dvh] max-w-[420px] flex-col items-center justify-center px-4 text-center">
      <span aria-hidden className="nuvi-tick flex h-16 w-16 items-center justify-center rounded-full bg-(--nv-accent-soft) text-[#0076E8] dark:text-[#60B5FF]">
        <HugeiconsIcon icon={UserGroupIcon} size={28} strokeWidth={1.8} />
      </span>
      {token === "" ? (
        <>
          <h1 className="mt-5 text-[24px] leading-tight font-bold tracking-[-0.025em] text-(--nv-text)">Este link não tem convite</h1>
          <p className="mt-2 text-[14px] text-(--nv-text-2)">Abre o link do e-mail outra vez, ou pede um novo convite.</p>
          <Link href="/painel" className="nuvi-btn-sm sq mt-6 !h-11 !px-6">
            Ir para o painel
          </Link>
        </>
      ) : (
        <>
          <h1 className="mt-5 text-[24px] leading-tight font-bold tracking-[-0.025em] text-(--nv-text)">Convite para a equipa</h1>
          <p className="mt-2 text-[14px] text-(--nv-text-2)">
            Ao aceitar, a empresa aparece em <span className="font-semibold text-(--nv-text)">Mudar empresa</span> e trabalhas nela com esta conta.
          </p>
          {error && (
            <p role="alert" className="mt-4 text-[13.5px] font-medium text-[#D70015] dark:text-[#FF6961]">
              {error}
            </p>
          )}
          <button type="button" onClick={() => void accept()} disabled={!token || busy} className="nuvi-btn-sm sq mt-6 w-full !h-12 !text-[15px]">
            {busy ? "A entrar na equipa…" : "Aceitar o convite"}
          </button>
          <Link href="/painel" className="mt-2 inline-flex h-11 items-center rounded-full px-5 text-[14px] font-semibold text-(--nv-text-2) hover:bg-(--nv-fill)">
            Agora não
          </Link>
        </>
      )}
    </div>
  );
}
