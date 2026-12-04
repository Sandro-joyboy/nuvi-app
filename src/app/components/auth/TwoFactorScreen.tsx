"use client";

import { useState } from "react";
import Link from "next/link";
import { HugeiconsIcon } from "@hugeicons/react";
import { Key01Icon, Shield01Icon } from "@hugeicons/core-free-icons";
import { safeNext, type Role } from "@/lib/routes";
import { OtpInput } from "./EmailCodeFlow";
import { useQueryParam } from "./GoogleButton";
import ThemeToggle from "./ThemeToggle";
import { AuthShell, Field, Notice, PageTitle, PrimaryButton, secondaryBtn, textLink } from "./ui";

/** Segundo passo do login: código da app autenticadora ou de recuperação. */
export default function TwoFactorScreen() {
  const next = useQueryParam("next");
  const [recovery, setRecovery] = useState(false);
  const [code, setCode] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [restart, setRestart] = useState(false);
  const [busy, setBusy] = useState(false);
  const ready = recovery ? code.replace(/[\s-]/g, "").length === 10 : code.length === 6;

  const verify = async (value: string) => {
    if (busy) return;
    setError(null);
    setBusy(true);
    try {
      const res = await fetch("/api/auth/two-factor/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code: value }),
      });
      const data = (await res.json().catch(() => ({}))) as { role?: Role; error?: string; restart?: boolean };
      if (res.ok && data.role) {
        // A página recarrega: nada da conta anterior fica em memória.
        window.location.assign(safeNext(next, data.role));
        return;
      }
      setError(data.error ?? "Não foi possível confirmar. Tenta de novo.");
      setRestart(data.restart === true);
      setCode("");
    } catch {
      setError("Sem ligação. Verifica a internet e tenta de novo.");
    }
    setBusy(false);
  };

  return (
    <AuthShell back={{ href: "/entrar" }} logo={false} corner={<ThemeToggle />} sky>
      <span className="mb-5 flex h-14 w-14 items-center justify-center rounded-[18px] bg-(--nv-accent-soft) text-[#4EA7EB]">
        <HugeiconsIcon icon={recovery ? Key01Icon : Shield01Icon} size={26} strokeWidth={1.8} />
      </span>
      <PageTitle
        title={recovery ? "Código de recuperação" : "Confirma que és tu"}
        subtitle={
          recovery
            ? "Escreve um dos códigos que guardaste. Cada um só serve uma vez."
            : "Escreve o código de 6 dígitos da tua app autenticadora."
        }
      />

      {restart ? (
        <div className="mt-8 flex flex-col gap-4">
          <Notice>{error}</Notice>
          <Link href={`/entrar${next ? `?next=${encodeURIComponent(next)}` : ""}`} className={secondaryBtn}>
            Voltar a entrar
          </Link>
        </div>
      ) : (
        <>
          <form
            className="mt-8 flex flex-col gap-4"
            onSubmit={(e) => {
              e.preventDefault();
              if (ready) verify(code);
            }}
          >
            {recovery ? (
              <Field
                label="Código"
                value={code}
                autoFocus
                autoComplete="off"
                autoCapitalize="characters"
                spellCheck={false}
                placeholder="ABCDE-FGHIJ"
                disabled={busy}
                onChange={(e) => {
                  setCode(e.target.value);
                  setError(null);
                }}
              />
            ) : (
              <OtpInput
                value={code}
                disabled={busy}
                invalid={!!error}
                onChange={(v) => {
                  setCode(v);
                  setError(null);
                  if (v.length === 6) verify(v);
                }}
              />
            )}
            {error && <Notice>{error}</Notice>}
            <PrimaryButton type="submit" loading={busy} loadingText="A confirmar…" disabled={!ready}>
              Entrar
            </PrimaryButton>
          </form>
          <div className="mt-6 text-center text-[13.5px]">
            <button
              type="button"
              className={textLink}
              onClick={() => {
                setRecovery(!recovery);
                setCode("");
                setError(null);
              }}
            >
              {recovery ? "Usar a app autenticadora" : "Não tenho o telemóvel"}
            </button>
          </div>
        </>
      )}
    </AuthShell>
  );
}
