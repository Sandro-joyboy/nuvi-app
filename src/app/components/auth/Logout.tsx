"use client";

import { useRef, useState } from "react";
import { Logout01Icon } from "@hugeicons/core-free-icons";
import ConfirmDialog from "@/app/components/campaigns/ConfirmDialog";
import { clearAllPaymentMethods } from "@/app/components/dashboard/payment-methods";
import { secondaryBtn } from "./ui";

/** Confirma antes de terminar a sessão. */
export function LogoutDialog({ onClose }: { onClose: () => void }) {
  const [failed, setFailed] = useState(false);
  const busy = useRef(false);

  const leave = async () => {
    if (busy.current) return;
    busy.current = true;
    setFailed(false);
    try {
      const res = await fetch("/api/auth/logout", { method: "POST" });
      if (!res.ok) throw new Error();
      clearAllPaymentMethods();
      // Recarrega a página de propósito: nada da conta fica em memória.
      // eslint-disable-next-line @next/next/no-location-assign-relative-destination
      window.location.assign("/entrar");
    } catch {
      busy.current = false;
      setFailed(true);
    }
  };

  return (
    <ConfirmDialog
      title="Terminar sessão?"
      body="Tens a certeza de que queres sair? Para voltar, tens de entrar outra vez."
      error={failed ? "Não foi possível sair. Verifica a ligação e tenta de novo." : undefined}
      confirmLabel="Sair"
      icon={Logout01Icon}
      onClose={onClose}
      onConfirm={leave}
    />
  );
}

/** Botão com a sua confirmação, para páginas fora do painel da marca. */
export function LogoutButton() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} aria-haspopup="dialog" className={secondaryBtn}>
        Terminar sessão
      </button>
      {open && <LogoutDialog onClose={() => setOpen(false)} />}
    </>
  );
}
