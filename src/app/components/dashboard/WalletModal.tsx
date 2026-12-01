"use client";

import { useEffect, useId, useRef, useState, type FormEvent, type ReactNode } from "react";
import { HugeiconsIcon } from "@hugeicons/react";
import {
  Add01Icon,
  ArrowDown01Icon,
  ArrowLeft01Icon,
  ArrowRight01Icon,
  Cancel01Icon,
  Delete02Icon,
  InformationCircleIcon,
  Tick02Icon,
} from "@hugeicons/core-free-icons";
import { PROVINCES, fmtKz } from "@/app/components/campaigns/campaigns";
import { NumberField, TextField } from "@/app/components/campaigns/fields";
import PaymentMark from "./PaymentMark";
import {
  PAYMENT_OPTIONS,
  addPaymentMethod,
  maskedAccount,
  optionOf,
  parseIban,
  parsePhone,
  removePaymentMethod,
  usePaymentMethods,
  type PaymentKind,
  type PaymentMethod,
} from "./payment-methods";
import { useWorkspaceSettings } from "./settings";
import { useDialog } from "./useDialog";

const PRESETS = [25_000, 50_000, 100_000, 250_000];

type View = { id: "carregar" | "opcoes" | "resumo" } | { id: "dados"; kind: PaymentKind };

const card = "sq rounded-[18px] bg-(--nv-solid) shadow-[inset_0_0_0_1px_var(--nv-line-strong)]";
const ghost = "lg-control sq h-11 cursor-pointer rounded-full px-5 text-[14px] font-semibold text-(--nv-text)";
const link = "cursor-pointer text-[13.5px] font-semibold text-[#0062C4] hover:underline dark:text-[#60B5FF]";

interface WalletModalProps {
  open: boolean;
  onClose: () => void;
  balance: number;
  owed: number;
}

/** Carregar a carteira. Montado só quando aberto, para começar sempre no primeiro ecrã. */
export default function WalletModal({ open, ...props }: WalletModalProps) {
  return open ? <WalletBody {...props} /> : null;
}

function WalletBody({ onClose, balance, owed }: Omit<WalletModalProps, "open">) {
  const methods = usePaymentMethods();
  const [view, setView] = useState<View>({ id: "carregar" });
  const [methodId, setMethodId] = useState<string | null>(methods.at(-1)?.id ?? null);
  const [preset, setPreset] = useState<number | null>(50_000);
  const [custom, setCustom] = useState(0);

  const panel = useRef<HTMLDivElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  useDialog(true, onClose, panel, heading);

  // Ao mudar de ecrã, o foco vai para o novo título e o painel volta ao topo.
  useEffect(() => {
    heading.current?.focus();
    panel.current?.scrollTo(0, 0);
  }, [view]);

  const method = methods.find((m) => m.id === methodId);
  const amount = preset ?? custom;

  const title =
    view.id === "carregar"
      ? "Carregar carteira"
      : view.id === "opcoes"
        ? "Escolhe como pagar"
        : view.id === "dados"
          ? optionOf(view.kind).label
          : "Resumo";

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
          <h2
            ref={heading}
            id="carteira-titulo"
            tabIndex={-1}
            className="pt-1 text-[22px] leading-tight font-bold tracking-[-0.025em] outline-none"
          >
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

              <MethodPicker methods={methods} selected={method} onSelect={setMethodId} />

              <button
                type="button"
                onClick={() => setView({ id: "opcoes" })}
                className={methods.length === 0 ? "nuvi-btn-sm sq mt-3 w-full" : `${ghost} mt-3 flex w-full items-center justify-center gap-2`}
              >
                <HugeiconsIcon icon={Add01Icon} size={17} strokeWidth={2.2} />
                Adicionar método
              </button>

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
                      className={`sq h-11 cursor-pointer rounded-[14px] px-2 text-[14px] font-semibold whitespace-nowrap tabular-nums ${
                        value === null ? "max-sm:col-span-2 sm:col-span-2" : ""
                      } ${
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

              <Footer>
                <button type="button" onClick={onClose} className={ghost}>
                  Cancelar
                </button>
                <button
                  type="button"
                  disabled={!method || amount <= 0}
                  onClick={() => setView({ id: "resumo" })}
                  className="nuvi-btn-sm sq"
                >
                  Continuar
                </button>
              </Footer>
            </>
          )}

          {view.id === "opcoes" && (
            <>
              <ul className="flex flex-col gap-2.5">
                {PAYMENT_OPTIONS.map((o) => (
                  <li key={o.id}>
                    <button
                      type="button"
                      onClick={() => setView({ id: "dados", kind: o.id })}
                      className={`flex w-full cursor-pointer items-center gap-3.5 p-3 text-left transition-shadow hover:shadow-[inset_0_0_0_1px_#4EA7EB] ${card}`}
                    >
                      <PaymentMark kind={o.id} />
                      <span className="min-w-0 flex-1">
                        <span className="block text-[14.5px] font-semibold">{o.label}</span>
                        <span className="block text-[12.5px] text-(--nv-text-2)">{o.body}</span>
                      </span>
                      <HugeiconsIcon icon={ArrowRight01Icon} size={18} strokeWidth={2} className="shrink-0 text-(--nv-text-2)" />
                    </button>
                  </li>
                ))}
              </ul>
              <Footer>
                <BackButton onClick={() => setView({ id: "carregar" })} />
              </Footer>
            </>
          )}

          {view.id === "dados" && (
            <MethodForm
              kind={view.kind}
              onBack={() => setView({ id: "opcoes" })}
              onSaved={(id) => {
                setMethodId(id);
                setView({ id: "carregar" });
              }}
            />
          )}

          {view.id === "resumo" && method && (
            <>
              <div className={`p-4 ${card}`}>
                <p className="text-[13px] text-(--nv-text-2)">Vais carregar</p>
                <p className="font-title mt-1 text-[32px] leading-none font-bold tracking-[-0.035em] tabular-nums">{fmtKz(amount)}</p>
                <div className="mt-4 flex items-center gap-3 border-t border-(--nv-line) pt-4">
                  <MethodLabel method={method} />
                </div>
                <p className="mt-3 text-[13px] text-(--nv-text-2)">{optionOf(method.kind).how}</p>
              </div>
              <p role="status" className="mt-3 flex gap-2.5 rounded-[18px] bg-(--nv-accent-soft) p-4 text-[13.5px] leading-snug">
                <HugeiconsIcon icon={InformationCircleIcon} size={18} strokeWidth={2} className="shrink-0 text-[#0076E8] dark:text-[#60B5FF]" />
                <span>
                  <strong className="font-semibold">Os carregamentos ainda não estão ativos.</strong> Nada foi cobrado e o teu saldo não mudou.
                </span>
              </p>
              <Footer>
                <BackButton onClick={() => setView({ id: "carregar" })} />
                <button type="button" onClick={onClose} className="nuvi-btn-sm sq">
                  Entendi
                </button>
              </Footer>
            </>
          )}
        </div>
      </div>
    </div>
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

function MethodLabel({ method }: { method: PaymentMethod }) {
  return (
    <>
      <PaymentMark kind={method.kind} size={36} />
      <span className="min-w-0 flex-1 text-left">
        <span className="block truncate text-[14px] font-semibold">{optionOf(method.kind).label}</span>
        <span className="block truncate text-[12.5px] text-(--nv-text-2) tabular-nums">{maskedAccount(method)}</span>
      </span>
    </>
  );
}

/** Método escolhido. Abre a lista para trocar e, em "Editar", para remover. */
function MethodPicker({
  methods,
  selected,
  onSelect,
}: {
  methods: PaymentMethod[];
  selected?: PaymentMethod;
  onSelect: (id: string) => void;
}) {
  const listId = useId();
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState(false);
  const toggleBtn = useRef<HTMLButtonElement>(null);
  const expanded = methods.length > 0 && (open || editing);

  return (
    <section aria-label="Método de pagamento" className="mt-5">
      <div className="mb-2 flex min-h-6 items-center justify-between gap-3">
        <h3 className="text-[14px] font-semibold">Método de pagamento</h3>
        {methods.length > 0 && (
          <button type="button" aria-pressed={editing} onClick={() => setEditing(!editing)} className={link}>
            {editing ? "Concluir" : "Editar"}
          </button>
        )}
      </div>

      <div className={card}>
        <button
          ref={toggleBtn}
          type="button"
          disabled={methods.length === 0 || editing}
          aria-expanded={expanded}
          aria-controls={listId}
          onClick={() => setOpen(!open)}
          className="flex min-h-14 w-full cursor-pointer items-center gap-3 rounded-[18px] px-3.5 py-2.5 text-left disabled:cursor-default"
        >
          {selected ? (
            <MethodLabel method={selected} />
          ) : (
            <span className="flex-1 text-[14px] text-(--nv-text-2)">
              {methods.length === 0 ? "Ainda não tens nenhum método" : "Escolhe um método"}
            </span>
          )}
          {methods.length > 0 && !editing && (
            <HugeiconsIcon
              icon={ArrowDown01Icon}
              size={18}
              strokeWidth={2}
              className={`shrink-0 text-(--nv-text-2) transition-transform motion-reduce:transition-none ${open ? "rotate-180" : ""}`}
            />
          )}
        </button>

        {expanded && (
          <ul id={listId} className="border-t border-(--nv-line) p-1.5">
            {methods.map((m) => {
              const name = `${optionOf(m.kind).label}, ${maskedAccount(m)}`;
              return (
                <li key={m.id}>
                  {editing ? (
                    <div className="flex items-center gap-3 p-2">
                      <MethodLabel method={m} />
                      <button
                        type="button"
                        aria-label={`Remover ${name}`}
                        title="Remover"
                        onClick={() => {
                          removePaymentMethod(m.id);
                          // Era o último: sai da edição, porque a lista e o "Editar" desaparecem.
                          if (methods.length === 1) {
                            setEditing(false);
                            setOpen(false);
                          }
                        }}
                        className="flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-full text-[#D70015] hover:bg-(--nv-fill) dark:text-[#FF6961]"
                      >
                        <HugeiconsIcon icon={Delete02Icon} size={17} strokeWidth={2} />
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      aria-pressed={m.id === selected?.id}
                      onClick={() => {
                        onSelect(m.id);
                        setOpen(false);
                        toggleBtn.current?.focus();
                      }}
                      className="flex w-full cursor-pointer items-center gap-3 rounded-[13px] p-2 hover:bg-(--nv-fill)"
                    >
                      <MethodLabel method={m} />
                      {m.id === selected?.id && (
                        <HugeiconsIcon icon={Tick02Icon} size={18} strokeWidth={2.4} className="mr-1 shrink-0 text-[#0076E8] dark:text-[#60B5FF]" />
                      )}
                    </button>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </section>
  );
}

function MethodForm({ kind, onBack, onSaved }: { kind: PaymentKind; onBack: () => void; onSaved: (id: string) => void }) {
  const settings = useWorkspaceSettings();
  const option = optionOf(kind);
  const provinceId = useId();
  const form = useRef<HTMLFormElement>(null);
  const [account, setAccount] = useState("");
  const [name, setName] = useState(settings.companyName);
  const [province, setProvince] = useState("Luanda");
  const [tried, setTried] = useState(false);

  const parsed = option.account === "iban" ? parseIban(account) : option.account === "telemovel" ? parsePhone(account) : "";
  const accountError =
    parsed !== null
      ? undefined
      : option.account === "iban"
        ? "Confirma o IBAN: AO seguido de 23 algarismos."
        : "Escreve os 9 algarismos, a começar por 9.";
  const nameError = name.trim() ? undefined : "Escreve o nome ou a empresa.";

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (parsed === null || nameError) {
      setTried(true);
      // Depois de os erros aparecerem, o foco vai para o primeiro.
      requestAnimationFrame(() => form.current?.querySelector<HTMLElement>("[data-error] input")?.focus());
      return;
    }
    onSaved(addPaymentMethod({ kind, account: parsed, name: name.trim(), province }));
  };

  return (
    <form ref={form} noValidate onSubmit={submit}>
      <div className="flex items-center gap-3.5">
        <PaymentMark kind={kind} size={52} />
        <p className="text-[13.5px] leading-snug text-(--nv-text-2)">{option.how}</p>
      </div>

      <div className="mt-5 flex flex-col gap-3">
        {option.account === "telemovel" && (
          <TextField
            label="Número de telemóvel"
            aside={<span className="text-[12.5px] text-(--nv-text-2)">Angola, +244</span>}
            type="tel"
            inputMode="tel"
            autoComplete="tel"
            maxLength={20}
            value={account}
            onChange={setAccount}
            placeholder="923 000 000"
            error={tried ? accountError : undefined}
          />
        )}
        {option.account === "iban" && (
          <TextField
            label="O teu IBAN"
            autoComplete="off"
            autoCapitalize="characters"
            spellCheck={false}
            maxLength={40}
            value={account}
            onChange={setAccount}
            placeholder="AO06 0000 0000 0000 0000 0000 0"
            error={tried ? accountError : undefined}
          />
        )}
        <TextField
          label="Nome ou empresa"
          autoComplete="name"
          maxLength={100}
          value={name}
          onChange={setName}
          placeholder="Como deve aparecer no recibo"
          error={tried ? nameError : undefined}
        />
        <div>
          <label htmlFor={provinceId} className="mb-1.5 flex min-h-[30px] items-center text-[13.5px] font-semibold">
            Província
          </label>
          <div className="relative">
            <select
              id={provinceId}
              value={province}
              onChange={(e) => setProvince(e.target.value)}
              className="sq h-12 w-full cursor-pointer appearance-none rounded-[14px] border border-(--nv-line-strong) bg-(--nv-solid) pr-10 pl-4 text-[15px] text-(--nv-text)"
            >
              {PROVINCES.map((p) => (
                <option key={p}>{p}</option>
              ))}
            </select>
            <HugeiconsIcon
              icon={ArrowDown01Icon}
              size={17}
              strokeWidth={2}
              className="pointer-events-none absolute top-1/2 right-4 -translate-y-1/2 text-(--nv-text-2)"
            />
          </div>
        </div>
      </div>

      <p className="mt-4 text-[12.5px] leading-snug text-(--nv-text-2)">
        Fica guardado só neste separador, até o fechares ou terminares sessão. Nunca pedimos o teu PIN.
      </p>

      <Footer>
        <BackButton onClick={onBack} />
        <button type="submit" className="nuvi-btn-sm sq">
          Guardar método
        </button>
      </Footer>
    </form>
  );
}
