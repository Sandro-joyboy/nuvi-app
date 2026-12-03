"use client";

import { useState } from "react";
import { HugeiconsIcon } from "@hugeicons/react";
import { Logout01Icon, Mail01Icon, Moon02Icon, Shield01Icon } from "@hugeicons/core-free-icons";
import { LogoutDialog } from "@/app/components/auth/Logout";
import ThemeToggle from "@/app/components/auth/ThemeToggle";
import { TwoFactorDialog, useTwoFactor } from "@/app/components/dashboard/TwoFactor";
import { Panel } from "../parts";

const rowBtn = "lg-control sq inline-flex h-9 shrink-0 cursor-pointer items-center rounded-full px-4 text-[13px] font-semibold disabled:opacity-50";

function Row({ icon, title, body, control }: { icon: typeof Mail01Icon; title: string; body: string; control: React.ReactNode }) {
  return (
    <div className="flex items-center gap-3.5 px-1 py-3">
      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[13px] bg-(--nv-fill) text-(--nv-text-2)">
        <HugeiconsIcon icon={icon} size={19} strokeWidth={1.8} />
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-[14.5px] font-semibold">{title}</p>
        <p className="truncate text-[12.5px] text-(--nv-text-3)">{body}</p>
      </div>
      {control}
    </div>
  );
}

export default function AccountView() {
  const { status, error, reload } = useTwoFactor();
  const [twoFactor, setTwoFactor] = useState(false);
  const [leaving, setLeaving] = useState(false);

  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-[28px] font-bold tracking-[-0.03em] sm:text-[32px]">Conta</h1>

      <Panel className="divide-y divide-(--nv-line) !py-2">
        <Row icon={Mail01Icon} title="E-mail" body={status?.email ?? " "} control={null} />
        <Row
          icon={Shield01Icon}
          title="Verificação em dois passos"
          body={status?.enabled ? `Ativa. ${status.recoveryLeft} códigos de recuperação.` : (error ?? "Pede um código da tua app autenticadora ao entrar.")}
          control={
            <button type="button" disabled={!status && !error} onClick={() => (status ? setTwoFactor(true) : reload())} className={rowBtn}>
              {status ? (status.enabled ? "Gerir" : "Ativar") : error ? "Tentar de novo" : "A carregar…"}
            </button>
          }
        />
        <Row icon={Moon02Icon} title="Aspeto" body="Claro ou escuro." control={<ThemeToggle />} />
      </Panel>

      <button
        type="button"
        onClick={() => setLeaving(true)}
        aria-haspopup="dialog"
        className="lg-surface sq flex h-12 cursor-pointer items-center justify-center gap-2 rounded-full text-[15px] font-semibold text-[#D70015] dark:text-[#FF6961]"
      >
        <HugeiconsIcon icon={Logout01Icon} size={18} strokeWidth={2} />
        Terminar sessão
      </button>

      {twoFactor && status && <TwoFactorDialog status={status} onClose={() => setTwoFactor(false)} onChanged={reload} />}
      {leaving && <LogoutDialog onClose={() => setLeaving(false)} />}
    </div>
  );
}
