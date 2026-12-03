"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { HugeiconsIcon } from "@hugeicons/react";
import { ArrowLeft01Icon, Cancel01Icon, CheckmarkCircle02Icon, Copy01Icon, InformationCircleIcon, Invoice01Icon } from "@hugeicons/core-free-icons";
import { fmtKz } from "@/app/components/campaigns/campaigns";
import { NumberField, TextField } from "@/app/components/campaigns/fields";
import { api, companyPath } from "@/app/components/sync/api";
import { refreshOverview } from "@/app/components/sync/live";
import PaymentMark from "./PaymentMark";
import { parsePhone } from "./payment-methods";
import { useDialog } from "./useDialog";

const PRESETS = [25_000, 50_000, 100_000, 250_000];

type Method = "express" | "referencia";

/** Um carregamento, como o servidor o devolve. */
export interface Charge {
  id: string;
  amountKz: number;
  method: Method;
  status: "pendente" | "pago" | "falhou" | "expirou";
  reference: { entity: string; number: string; dueDate: string | null } | null;
  detail: string;
  createdAt: string;
  paidAt: string | null;
}

type View = { id: "carregar" } | { id: "aguardar"; charge: Charge };

const card = "sq rounded-[18px] bg-(--nv-solid) shadow-[inset_0_0_0_1px_var(--nv-line-strong)]";
const ghost = "lg-control sq h-11 cursor-pointer rounded-full px-5 text-[14px] font-semibold text-(--nv-text)";

interface WalletModalProps {
  open: boolean;
  onClose: () => void;
  balance: number;
  owed: number;
}

/** Carregar a carteira pela AppyPay. Montado só quando aberto, para começar sempre no primeiro ecrã. */
export default function WalletModal({ open, ...props }: WalletModalProps) {
  return open ? <WalletBody {...props} /> : null;
}

function WalletBody({ onClose, balance, owed }: Omit<WalletModalProps, "open">) {
  const [view, setView] = useState<View>({ id: "carregar" });
  const [enabled, setEnabled] = useState<boolean | null>(null);
  const [recent, setRecent] = useState<Charge[]>([]);
  const [method, setMethod] = useState<Method>("express");
  const [phone, setPhone] = useState("");
  const [preset, setPreset] = useState<number | null>(50_000);
  const [custom, setCustom] = useState(0);
  const [busy, setBusy] = useState(false);
  const [fail, setFail] = useState("");

  const panel = useRef<HTMLDivElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  useDialog(true, onClose, panel, heading);

  useEffect(() => {
    heading.current?.focus();
    panel.current?.scrollTo(0, 0);
  }, [view.id]);

  useEffect(() => {
    let live = true;
    api<{ enabled: boolean; items: Charge[] }>("GET", companyPath("/payments/charges")).then((r) => {
      if (!live) return;
      setEnabled(r.ok ? r.data!.enabled : false);
      setRecent(r.data?.items ?? []);
    });
    return () => {
      live = false;
    };
  }, []);

  const amount = preset ?? custom;
  const pendingRef = recent.find((c) => c.status === "pendente" && c.method === "referencia" && c.reference);
  const phoneOk = method !== "express" || parsePhone(phone) !== null;

  const start = async () => {
    setBusy(true);
    setFail("");
    const r = await api<Charge>("POST", companyPath("/payments/topup"), {
      amountKz: amount,
      method,
      phone: method === "express" ? phone : undefined,
    });
    setBusy(false);
    if (!r.ok || !r.data) return setFail(r.error);
    setView({ id: "aguardar", charge: r.data });
  };

  const title =
    view.id === "carregar"
      ? "Carregar carteira"
      : view.charge.status === "pago"
        ? "Carregamento confirmado"
        : view.charge.method === "express"
          ? "Confirma na app"
          : "Paga com a referência";

  return (
    <div
      className="fixed inset-0 z-[60] flex items-end justify-center bg-(--nv-scrim) backdrop-blur-[3px] sm:items-center sm:p-4"
      onPointerDown={(e) => e.target === e.currentTarget && onClose()}
    >
      <div
        ref={panel}
        role="dialog"
        aria-modal="true"
        aria-labelledby="carteira-titulo"
        className="sq max-h-[94dvh] w-full max-w-[540px] overflow-y-auto overscroll-contain rounded-t-[28px] bg-(--nv-panel) p-5 text-(--nv-text) shadow-[0_0_0_0.5px_var(--nv-line),0_30px_80px_-20px_var(--nv-shadow)] sm:rounded-[28px] sm:p-6"
      >
        <div className="flex items-start justify-between gap-3">
          <h2 ref={heading} id="carteira-titulo" tabIndex={-1} className="pt-1 text-[22px] leading-tight font-bold tracking-[-0.025em] outline-none">
            {title}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar"
            title="Fechar"
            className="lg-control flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-full text-(--nv-text-2)"
          >
            <HugeiconsIcon icon={Cancel01Icon} size={16} strokeWidth={2} />
          </button>
        </div>

        <div key={view.id} className="nuvi-step mt-5">
          {view.id === "carregar" && (
            <>
              <dl className={`grid grid-cols-2 divide-x divide-(--nv-line) ${card}`}>
                <Figure label="Saldo atual" value={balance} />
                <Figure label="Total por pagar" value={owed} />
              </dl>

              {enabled === false && (
                <p role="status" className="mt-4 flex gap-2.5 rounded-[18px] bg-(--nv-accent-soft) p-4 text-[13.5px] leading-snug">
                  <HugeiconsIcon icon={InformationCircleIcon} size={18} strokeWidth={2} className="shrink-0 text-[#0076E8] dark:text-[#60B5FF]" />
                  <span>
                    <strong className="font-semibold">Os carregamentos abrem muito em breve.</strong> A ligação à AppyPay está pronta e aguarda a
                    ativação da conta de comerciante. Nada foi cobrado.
                  </span>
                </p>
              )}

              {pendingRef && (
                <button
                  type="button"
                  onClick={() => setView({ id: "aguardar", charge: pendingRef })}
                  className={`mt-4 flex w-full cursor-pointer items-center gap-3 p-3 text-left ${card}`}
                >
                  <PaymentMark kind="referencia" />
                  <span className="min-w-0 flex-1">
                    <span className="block text-[14px] font-semibold">Tens uma referência por pagar</span>
                    <span className="block text-[12.5px] text-(--nv-text-2)">
                      {fmtKz(pendingRef.amountKz)} · referência {pendingRef.reference!.number}
                    </span>
                  </span>
                </button>
              )}

              <h3 className="mt-5 text-[14px] font-semibold">Como pagar</h3>
              <div role="group" aria-label="Como pagar" className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-2">
                {(
                  [
                    { id: "express", label: "Multicaixa Express", body: "Confirmas na app, em segundos" },
                    { id: "referencia", label: "Referência", body: "Num Multicaixa ou na app do banco" },
                  ] as { id: Method; label: string; body: string }[]
                ).map((o) => (
                  <button
                    key={o.id}
                    type="button"
                    aria-pressed={method === o.id}
                    onClick={() => setMethod(o.id)}
                    className={`flex cursor-pointer items-center gap-3 p-3 text-left ${card} ${method === o.id ? "!shadow-[inset_0_0_0_2px_#4EA7EB] bg-(--nv-accent-soft)" : "hover:shadow-[inset_0_0_0_1px_#4EA7EB]"}`}
                  >
                    <PaymentMark kind={o.id} />
                    <span className="min-w-0 flex-1">
                      <span className="block text-[14px] font-semibold">{o.label}</span>
                      <span className="block text-[12.5px] text-(--nv-text-2)">{o.body}</span>
                    </span>
                  </button>
                ))}
              </div>
              {method === "express" && (
                <div className="nuvi-step mt-3">
                  <TextField
                    label="Telemóvel com Multicaixa Express"
                    aside={<span className="text-[12.5px] text-(--nv-text-2)">Angola, +244</span>}
                    type="tel"
                    inputMode="tel"
                    autoComplete="tel"
                    maxLength={20}
                    value={phone}
                    onChange={setPhone}
                    placeholder="923 000 000"
                    error={phone && !phoneOk ? "Escreve os 9 algarismos, a começar por 9." : undefined}
                  />
                </div>
              )}

              <h3 className="mt-5 text-[14px] font-semibold">Valor</h3>
              <div role="group" aria-label="Valor" className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-3">
                {[...PRESETS, null].map((value) => {
                  const sel = preset === value;
                  return (
                    <button
                      key={value ?? "outro"}
                      type="button"
                      aria-pressed={sel}
                      onClick={() => setPreset(value)}
                      className={`sq h-11 cursor-pointer rounded-[14px] px-2 text-[14px] font-semibold whitespace-nowrap tabular-nums ${value === null ? "max-sm:col-span-2 sm:col-span-2" : ""} ${
                        sel
                          ? "bg-(--nv-accent-soft) shadow-[inset_0_0_0_2px_#4EA7EB]"
                          : "bg-(--nv-solid) shadow-[inset_0_0_0_1px_var(--nv-line-strong)] hover:shadow-[inset_0_0_0_1px_#4EA7EB]"
                      }`}
                    >
                      {value === null ? "Outro valor" : fmtKz(value)}
                    </button>
                  );
                })}
              </div>
              {preset === null && (
                <div className="nuvi-step mt-3">
                  <NumberField label="Quanto queres carregar" value={custom} onChange={setCustom} placeholder="0" />
                </div>
              )}

              {fail && (
                <p role="alert" className="mt-3 text-[13px] font-medium text-[#D70015] dark:text-[#FF6961]">
                  {fail}
                </p>
              )}

              <Footer>
                <button type="button" onClick={onClose} className={ghost}>
                  Cancelar
                </button>
                <button type="button" disabled={!enabled || busy || amount < 1000 || !phoneOk} onClick={start} className="nuvi-btn-sm sq">
                  {busy ? "A preparar…" : method === "express" ? `Pagar ${fmtKz(amount)}` : "Gerar referência"}
                </button>
              </Footer>
            </>
          )}

          {view.id === "aguardar" && (
            <Waiting
              charge={view.charge}
              onUpdate={(c) => setView({ id: "aguardar", charge: c })}
              onBack={() => setView({ id: "carregar" })}
              onClose={onClose}
            />
          )}
        </div>
      </div>
    </div>
  );
}

/** Espera pela confirmação. Express: pergunta ao servidor de 4 em 4 s. Referência: mostra os dados e "Já paguei". */
function Waiting({ charge, onUpdate, onBack, onClose }: { charge: Charge; onUpdate: (c: Charge) => void; onBack: () => void; onClose: () => void }) {
  const [checking, setChecking] = useState(false);
  const [copied, setCopied] = useState(false);
  const pending = charge.status === "pendente";

  const check = async () => {
    setChecking(true);
    const r = await api<Charge>("GET", companyPath(`/payments/charges/${charge.id}`));
    setChecking(false);
    if (r.ok && r.data) {
      if (r.data.status !== charge.status) onUpdate(r.data);
      if (r.data.status === "pago") void refreshOverview();
    }
  };

  useEffect(() => {
    if (!pending || charge.method !== "express") return;
    const t = setInterval(() => void check(), 4000);
    return () => clearInterval(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [charge.id, charge.status]);

  const copy = async () => {
    if (!charge.reference) return;
    await navigator.clipboard
      .writeText(`Entidade ${charge.reference.entity} · Referência ${charge.reference.number} · ${fmtKz(charge.amountKz)}`)
      .catch(() => {});
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  if (charge.status === "pago")
    return (
      <>
        <div className={`flex flex-col items-center p-6 text-center ${card}`}>
          <span className="flex h-14 w-14 items-center justify-center rounded-full bg-(--nv-success-soft) text-[#34C759]">
            <HugeiconsIcon icon={CheckmarkCircle02Icon} size={28} strokeWidth={2} />
          </span>
          <p className="font-title mt-4 text-[32px] leading-none font-bold tracking-[-0.035em] tabular-nums">{fmtKz(charge.amountKz)}</p>
          <p className="mt-2 text-[13.5px] text-(--nv-text-2)">Já está na tua carteira. Podes pagar os criadores.</p>
        </div>
        <Footer>
          <button type="button" onClick={onClose} className="nuvi-btn-sm sq">
            Fechar
          </button>
        </Footer>
      </>
    );

  if (!pending)
    return (
      <>
        <p
          role="alert"
          className="flex gap-2.5 rounded-[18px] bg-[#FFF1F0] p-4 text-[13.5px] leading-snug text-[#8A1C1C] dark:bg-[#3A1414] dark:text-[#FFB3AD]"
        >
          <HugeiconsIcon icon={InformationCircleIcon} size={18} strokeWidth={2} className="shrink-0" />
          <span>
            <strong className="font-semibold">{charge.status === "expirou" ? "Este pagamento expirou." : "O pagamento não foi concluído."}</strong>{" "}
            {charge.detail || "Nada foi cobrado."} Podes tentar outra vez.
          </span>
        </p>
        <Footer>
          <BackButton onClick={onBack} />
        </Footer>
      </>
    );

  return (
    <>
      <div className={`p-4 ${card}`}>
        <p className="text-[13px] text-(--nv-text-2)">Vais carregar</p>
        <p className="font-title mt-1 text-[32px] leading-none font-bold tracking-[-0.035em] tabular-nums">{fmtKz(charge.amountKz)}</p>
        <div className="mt-4 flex items-center gap-3 border-t border-(--nv-line) pt-4">
          <PaymentMark kind={charge.method} size={36} />
          {charge.method === "express" ? (
            <p className="text-[13.5px] leading-snug text-(--nv-text-2)">
              Abre a app <strong className="font-semibold text-(--nv-text)">Multicaixa Express</strong> e confirma o pagamento à Nuvi. Esta janela
              atualiza-se sozinha.
            </p>
          ) : (
            <p className="text-[13.5px] leading-snug text-(--nv-text-2)">
              Paga num Multicaixa ou na app do teu banco, em “Pagamentos por referência”.
            </p>
          )}
        </div>
        {charge.method === "referencia" && charge.reference && (
          <dl className="mt-4 grid grid-cols-2 gap-3 rounded-[14px] bg-(--nv-fill) p-3.5">
            <div>
              <dt className="text-[12px] text-(--nv-text-2)">Entidade</dt>
              <dd className="font-title text-[20px] font-bold tabular-nums">{charge.reference.entity}</dd>
            </div>
            <div>
              <dt className="text-[12px] text-(--nv-text-2)">Referência</dt>
              <dd className="font-title text-[20px] font-bold tabular-nums">{charge.reference.number.replace(/(\d{3})(?=\d)/g, "$1 ")}</dd>
            </div>
            <div>
              <dt className="text-[12px] text-(--nv-text-2)">Valor</dt>
              <dd className="text-[15px] font-bold tabular-nums">{fmtKz(charge.amountKz)}</dd>
            </div>
            {charge.reference.dueDate && (
              <div>
                <dt className="text-[12px] text-(--nv-text-2)">Válida até</dt>
                <dd className="text-[15px] font-bold tabular-nums">{new Date(charge.reference.dueDate).toLocaleDateString("pt-PT")}</dd>
              </div>
            )}
            <button
              type="button"
              onClick={copy}
              className="col-span-2 mt-1 flex h-10 items-center justify-center gap-2 rounded-full bg-(--nv-solid) text-[13px] font-semibold shadow-[inset_0_0_0_1px_var(--nv-line-strong)]"
            >
              <HugeiconsIcon icon={copied ? CheckmarkCircle02Icon : Copy01Icon} size={15} strokeWidth={2} />
              {copied ? "Copiado" : "Copiar dados"}
            </button>
          </dl>
        )}
        {charge.method === "referencia" && !charge.reference && (
          <p className="mt-3 flex items-center gap-2 text-[13px] text-(--nv-text-2)">
            <HugeiconsIcon icon={Invoice01Icon} size={16} strokeWidth={2} />A referência está a ser gerada. Carrega em “Verificar” daqui a instantes.
          </p>
        )}
      </div>
      <p className="mt-3 text-[12.5px] leading-snug text-(--nv-text-2)">O saldo entra assim que a AppyPay confirmar. Nunca pedimos o teu PIN.</p>
      <Footer>
        <BackButton onClick={onBack} />
        <button type="button" disabled={checking} onClick={check} className="nuvi-btn-sm sq">
          {checking ? "A verificar…" : charge.method === "express" ? "Verificar agora" : "Já paguei"}
        </button>
      </Footer>
    </>
  );
}

/* ---------------- Peças ---------------- */

function Footer({ children }: { children: ReactNode }) {
  return <div className="mt-6 flex justify-end gap-2.5">{children}</div>;
}

function BackButton({ onClick }: { onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} className={`${ghost} flex items-center gap-2`}>
      <HugeiconsIcon icon={ArrowLeft01Icon} size={16} strokeWidth={2} />
      Voltar
    </button>
  );
}

function Figure({ label, value }: { label: string; value: number }) {
  return (
    <div className="min-w-0 px-4 py-3">
      <dt className="text-[12.5px] text-(--nv-text-2)">{label}</dt>
      <dd className="font-title mt-0.5 text-[20px] font-bold tracking-[-0.02em] tabular-nums">{fmtKz(value)}</dd>
    </div>
  );
}
