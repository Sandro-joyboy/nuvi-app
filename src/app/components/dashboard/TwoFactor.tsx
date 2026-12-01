"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { HugeiconsIcon } from "@hugeicons/react";
import { Cancel01Icon, Copy01Icon, Download01Icon, Key01Icon, Shield01Icon } from "@hugeicons/core-free-icons";
import { encode } from "uqr";
import { OtpInput } from "@/app/components/auth/EmailCodeFlow";
import { Field, Notice, PrimaryButton, secondaryBtn } from "@/app/components/auth/ui";
import { api, type ApiResult } from "@/app/components/sync/api";
import { useDialog } from "./useDialog";

const URL_BASE = "/api/auth/two-factor";

export interface TwoFactorStatus {
  enabled: boolean;
  recoveryLeft: number;
  email: string;
}

/** O estado vem sempre do servidor: o browser não pode dar os dois passos como ativos. */
export function useTwoFactor() {
  const [status, setStatus] = useState<TwoFactorStatus | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [version, setVersion] = useState(0);
  useEffect(() => {
    let live = true;
    api<TwoFactorStatus>("GET", URL_BASE).then((r) => {
      if (!live) return;
      if (r.data) setStatus(r.data);
      setError(r.ok ? null : r.error);
    });
    return () => {
      live = false;
    };
  }, [version]);
  return { status, error, reload: () => setVersion((v) => v + 1) };
}

/** QR feito no browser: a chave nunca vai para outro serviço. */
function Qr({ value }: { value: string }) {
  const { size, path } = useMemo(() => {
    const qr = encode(value, { ecc: "M", border: 4 });
    const d = qr.data.flatMap((row, y) => row.map((on, x) => (on ? `M${x} ${y}h1v1h-1z` : ""))).join("");
    return { size: qr.size, path: d };
  }, [value]);
  return (
    <svg
      viewBox={`0 0 ${size} ${size}`}
      role="img"
      aria-label="QR code para a app autenticadora"
      shapeRendering="crispEdges"
      className="mx-auto h-48 w-48 rounded-[18px] border border-(--nv-line) bg-white"
    >
      <path d={path} fill="#000" />
    </svg>
  );
}

type Step = "start" | "email" | "app" | "codes" | "manage" | "renew" | "disable";

const TITLES: Record<Step, [title: string, body: string]> = {
  start: ["Verificação em dois passos", "Ao entrar, pedimos também um código da tua app autenticadora, como o Google Authenticator."],
  email: ["Confirma o teu e-mail", "Escreve o código que enviámos para"],
  app: ["Liga a tua app", "Lê o QR code com a app e escreve o código que ela mostrar."],
  codes: ["Guarda estes códigos", "Se perderes o telemóvel, cada código deixa-te entrar uma vez. Não voltamos a mostrá-los."],
  manage: ["Verificação em dois passos", "A tua conta pede um código da app sempre que entras."],
  renew: ["Novos códigos de recuperação", "Os códigos antigos deixam de servir. Confirma com um código da app ou de recuperação."],
  disable: ["Desativar dois passos?", "A conta fica menos protegida. Confirma com um código da app ou de recuperação."],
};

export function TwoFactorDialog({
  status,
  onClose,
  onChanged,
}: {
  status: TwoFactorStatus;
  onClose: () => void;
  onChanged: () => void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [step, setStep] = useState<Step>(status.enabled ? "manage" : "start");
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [setup, setSetup] = useState<{ secret: string; uri: string } | null>(null);
  const [codes, setCodes] = useState<string[]>([]);
  const [copied, setCopied] = useState(false);

  // Os códigos só aparecem uma vez: aí, Escape ou um clique fora não fecham sem querer.
  const close = () => {
    if (step !== "codes" && !busy) onClose();
  };
  useDialog(true, close, ref);

  const go = (next: Step) => {
    setStep(next);
    setCode("");
    setError(null);
  };

  async function run<T>(request: Promise<ApiResult<T>>, done: (data: T | null) => void) {
    setBusy(true);
    setError(null);
    const r = await request;
    setBusy(false);
    if (r.ok) return done(r.data);
    setError(r.error);
    setCode("");
  }

  const showCodes = (data: { codes: string[] } | null) => {
    setCodes(data?.codes ?? []);
    go("codes");
    onChanged();
  };

  const sendEmail = () => run(api("POST", "/api/auth/send-code", { email: status.email }), () => go("email"));

  const submit = (value: string) => {
    if (busy) return;
    const body = { code: value };
    if (step === "email") {
      run(api<{ secret: string; uri: string }>("POST", `${URL_BASE}/setup`, body), (data) => {
        setSetup(data);
        go("app");
      });
    } else if (step === "app") run(api<{ codes: string[] }>("PUT", `${URL_BASE}/setup`, body), showCodes);
    else if (step === "renew") run(api<{ codes: string[] }>("POST", `${URL_BASE}/recovery`, body), showCodes);
    else if (step === "disable") {
      run(api("DELETE", URL_BASE, body), () => {
        onChanged();
        onClose();
      });
    }
  };

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(codes.join("\n"));
      setCopied(true);
    } catch {
      setError("Não foi possível copiar. Descarrega os códigos.");
    }
  };

  const download = () => {
    const url = URL.createObjectURL(new Blob([`Nuvi: códigos de recuperação\n${status.email}\n\n${codes.join("\n")}\n`], { type: "text/plain" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = "nuvi-codigos-de-recuperacao.txt";
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const [title, body] = TITLES[step];
  const sixDigits = step === "email" || step === "app";
  const anyCode = step === "renew" || step === "disable";
  const length = code.replace(/[\s-]/g, "").length;
  const ready = sixDigits ? length === 6 : length === 6 || length === 10;

  return (
    <div
      className="fixed inset-0 z-[60] flex items-center justify-center bg-(--nv-scrim) p-4 backdrop-blur-[3px]"
      onPointerDown={(e) => e.target === e.currentTarget && close()}
    >
      <div
        ref={ref}
        role="dialog"
        aria-modal="true"
        aria-labelledby="two-factor-title"
        className="nuvi-step sq relative max-h-[calc(100dvh-2rem)] w-full max-w-[400px] overflow-y-auto rounded-[26px] bg-(--nv-glass-strong) p-6 text-(--nv-text) shadow-[0_0_0_0.5px_var(--nv-line),0_30px_80px_-20px_var(--nv-shadow)]"
      >
        {step !== "codes" && (
          <button
            type="button"
            aria-label="Fechar"
            onClick={close}
            className="absolute top-4 right-4 flex h-9 w-9 cursor-pointer items-center justify-center rounded-full text-(--nv-text-3) hover:bg-(--nv-fill) hover:text-(--nv-text)"
          >
            <HugeiconsIcon icon={Cancel01Icon} size={17} strokeWidth={2} />
          </button>
        )}
        <span aria-hidden className="mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-(--nv-accent-soft) text-[#0076E8] dark:text-[#60B5FF]">
          <HugeiconsIcon icon={step === "codes" || step === "renew" ? Key01Icon : Shield01Icon} size={22} strokeWidth={1.9} />
        </span>
        <h2 id="two-factor-title" className="pr-8 text-[19px] font-bold tracking-[-0.02em]">
          {title}
        </h2>
        <p className="mt-1.5 text-[14px] leading-relaxed text-(--nv-text-2)">
          {body}
          {step === "email" && <strong className="font-semibold break-all text-(--nv-text)"> {status.email}</strong>}
        </p>

        <div className="mt-5 flex flex-col gap-3">
          {step === "start" && (
            <>
              {error && <Notice>{error}</Notice>}
              <PrimaryButton type="button" onClick={sendEmail} loading={busy} loadingText="A enviar código…">
                Ativar
              </PrimaryButton>
              <p className="text-center text-[12.5px] text-(--nv-text-3)">Primeiro, confirmamos o teu e-mail.</p>
            </>
          )}

          {step === "manage" && (
            <>
              <p className="text-[13px] text-(--nv-text-3)">
                {status.recoveryLeft === 1 ? "Resta 1 código de recuperação." : `Restam ${status.recoveryLeft} códigos de recuperação.`}
              </p>
              <button type="button" onClick={() => go("renew")} className={secondaryBtn}>
                Criar novos códigos
              </button>
              <button type="button" onClick={() => go("disable")} className={`${secondaryBtn} !text-[#D70015] dark:!text-[#FF6961]`}>
                Desativar
              </button>
            </>
          )}

          {step === "app" && setup && (
            <>
              <Qr value={setup.uri} />
              <a href={setup.uri} className={`${secondaryBtn} sm:hidden`}>
                Abrir na app
              </a>
              <div className="sq rounded-[14px] bg-(--nv-fill) px-3.5 py-2.5 text-center">
                <p className="text-[12px] text-(--nv-text-3)">Ou escreve esta chave na app</p>
                <p className="mt-0.5 font-mono text-[13px] break-all select-all">{setup.secret.match(/.{1,4}/g)?.join(" ")}</p>
              </div>
            </>
          )}

          {(sixDigits || anyCode) && (
            <form
              className="flex flex-col gap-3"
              onSubmit={(e) => {
                e.preventDefault();
                if (ready) submit(code);
              }}
            >
              {sixDigits ? (
                <OtpInput
                  key={step}
                  value={code}
                  disabled={busy}
                  invalid={!!error}
                  onChange={(v) => {
                    setCode(v);
                    setError(null);
                    if (v.length === 6) submit(v);
                  }}
                />
              ) : (
                <Field
                  key={step}
                  label="Código"
                  value={code}
                  autoFocus
                  autoComplete="one-time-code"
                  spellCheck={false}
                  placeholder="123456 ou ABCDE-FGHIJ"
                  disabled={busy}
                  onChange={(e) => {
                    setCode(e.target.value);
                    setError(null);
                  }}
                />
              )}
              {error && <Notice>{error}</Notice>}
              <PrimaryButton type="submit" loading={busy} loadingText="A confirmar…" disabled={!ready}>
                {step === "disable" ? "Desativar" : step === "app" ? "Ativar" : "Confirmar"}
              </PrimaryButton>
              {step === "email" && (
                <button type="button" onClick={() => go("start")} disabled={busy} className={secondaryBtn}>
                  Pedir outro código
                </button>
              )}
            </form>
          )}

          {step === "codes" && (
            <>
              <ul className="sq grid grid-cols-2 gap-x-3 gap-y-2 rounded-[18px] bg-(--nv-fill) p-4 text-center font-mono text-[14px]">
                {codes.map((c) => (
                  <li key={c} className="select-all">
                    {c}
                  </li>
                ))}
              </ul>
              {error && <Notice>{error}</Notice>}
              <div className="grid grid-cols-2 gap-2">
                <button type="button" onClick={copy} className={`${secondaryBtn} !px-3 !text-[14px]`}>
                  <HugeiconsIcon icon={Copy01Icon} size={16} strokeWidth={1.9} />
                  {copied ? "Copiado" : "Copiar"}
                </button>
                <button type="button" onClick={download} className={`${secondaryBtn} !px-3 !text-[14px]`}>
                  <HugeiconsIcon icon={Download01Icon} size={16} strokeWidth={1.9} />
                  Descarregar
                </button>
              </div>
              <PrimaryButton type="button" onClick={onClose}>
                Já guardei
              </PrimaryButton>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
