"use client";

import Link from "next/link";
import { useState } from "react";
import { HugeiconsIcon } from "@hugeicons/react";
import { Cancel01Icon, Delete02Icon, Logout01Icon, Mail01Icon, Moon02Icon, Notification03Icon, Shield01Icon } from "@hugeicons/core-free-icons";
import DeleteAccountDialog from "@/app/components/auth/DeleteAccount";
import { LogoutDialog } from "@/app/components/auth/Logout";
import ThemeToggle from "@/app/components/auth/ThemeToggle";
import { DARK_MODE } from "@/app/components/dashboard/theme-boot";
import { TwoFactorDialog, useTwoFactor } from "@/app/components/dashboard/TwoFactor";
import { setEmailAlerts, useProfile } from "../data";
import { Chevron, RowText, ui } from "../parts";

const rowCls = `${ui.tile} flex w-full items-center gap-3.5 px-4 py-3.5 text-left`;
const rowBtn = `${rowCls} ${ui.tileHover} cursor-pointer`;

/** "Gerir conta": o que existe mesmo na conta do criador, em linhas. Fecha para a Conta. */
export default function AccountView() {
  const { status, error, reload } = useTwoFactor();
  const [twoFactor, setTwoFactor] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const profile = useProfile();
  const alerts = profile.data?.profile?.emailAlerts ?? true;
  const [savingAlerts, setSavingAlerts] = useState(false);
  const toggleAlerts = async () => {
    setSavingAlerts(true);
    await setEmailAlerts(!alerts);
    profile.reload();
    setSavingAlerts(false);
  };

  return (
    <div className={`${ui.card} p-4 sm:p-6`}>
      <div className="mb-5 flex items-center justify-between gap-3">
        <h1 className="text-[22px] font-bold tracking-[-0.02em]">Gerir conta</h1>
        <Link href="/criador/conta" aria-label="Fechar" className={ui.iconBtn}>
          <HugeiconsIcon icon={Cancel01Icon} size={18} strokeWidth={2.2} />
        </Link>
      </div>

      <div className="flex flex-col gap-3">
        <div className={rowCls}>
          <RowText icon={Mail01Icon} title="E-mail" body={status?.email ?? "A carregar…"} />
        </div>

        <button
          type="button"
          disabled={!status && !error}
          onClick={() => (status ? setTwoFactor(true) : reload())}
          className={`${rowBtn} disabled:cursor-wait`}
        >
          <RowText
            icon={Shield01Icon}
            title="Verificação em dois passos"
            body={
              status
                ? status.enabled
                  ? `Ativa · ${status.recoveryLeft} códigos de recuperação`
                  : "Um código da tua app, além do e-mail"
                : (error ?? "A carregar…")
            }
          />
          {status?.enabled && (
            <span className="shrink-0 rounded-full bg-(--nv-success-soft) px-2.5 py-1 text-[12px] font-bold text-(--nv-success)">Ativa</span>
          )}
          <Chevron />
        </button>

        <div className={rowCls}>
          <RowText icon={Notification03Icon} title="Avisos por e-mail" body="Candidaturas aceites, vídeos aprovados, mensagens e pagamentos" />
          <button
            type="button"
            role="switch"
            aria-checked={alerts}
            aria-label="Avisos por e-mail"
            disabled={savingAlerts || !profile.data}
            onClick={toggleAlerts}
            className={`relative h-7 w-12 shrink-0 cursor-pointer rounded-full transition-colors ${alerts ? "bg-nuvi" : "bg-(--nv-line-strong)"}`}
          >
            <span className={`absolute top-0.5 h-6 w-6 rounded-full bg-white shadow transition-[left] ${alerts ? "left-[22px]" : "left-0.5"}`} />
          </button>
        </div>

        {DARK_MODE && (
          <div className={rowCls}>
            <RowText icon={Moon02Icon} title="Aspeto" body="Claro ou escuro" />
            <ThemeToggle />
          </div>
        )}

        <button type="button" onClick={() => setLeaving(true)} aria-haspopup="dialog" className={rowBtn}>
          <RowText icon={Logout01Icon} tone="#FF9500" title="Sair" body="Termina a sessão neste dispositivo" />
          <Chevron />
        </button>

        <button type="button" onClick={() => setDeleting(true)} aria-haspopup="dialog" className={rowBtn}>
          <RowText icon={Delete02Icon} tone="#FF3B30" title="Apagar conta" body="Apaga os teus dados da Nuvi. Não dá para desfazer." />
          <Chevron />
        </button>
      </div>

      {twoFactor && status && <TwoFactorDialog status={status} onClose={() => setTwoFactor(false)} onChanged={reload} />}
      {leaving && <LogoutDialog onClose={() => setLeaving(false)} />}
      {deleting && <DeleteAccountDialog role="criador" onClose={() => setDeleting(false)} />}
    </div>
  );
}
