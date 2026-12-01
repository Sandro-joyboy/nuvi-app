"use client";

// Formas de carregar a carteira em Angola. Até existir API, os métodos guardados ficam só em
// sessionStorage: têm telemóvel e IBAN, por isso não devem ficar no computador.
import { useSyncExternalStore } from "react";
import { accountKey } from "@/app/components/account-storage";
import { BankIcon, Invoice01Icon } from "@hugeicons/core-free-icons";
import type { AppId } from "@/app/components/AppIcon";

export type PaymentKind = "express" | "referencia" | "transferencia" | "unitel" | "afrimoney";

export interface PaymentOption {
  id: PaymentKind;
  label: string;
  body: string;
  /** O que identifica a conta de quem paga. A referência não precisa de nenhum. */
  account: "telemovel" | "iban" | null;
  /** Ícone oficial da app ou, sem app, um ícone de linha. */
  mark: { app: AppId } | { icon: typeof BankIcon };
  /** O que acontece ao pagar. */
  how: string;
}

export const PAYMENT_OPTIONS: PaymentOption[] = [
  { id: "express", label: "Multicaixa Express", body: "Confirmas na app", account: "telemovel", mark: { app: "multicaixa-express" }, how: "Vais confirmar o pagamento na app Multicaixa Express." },
  { id: "referencia", label: "Pagamento por referência", body: "Num Multicaixa ou na app do banco", account: null, mark: { icon: Invoice01Icon }, how: "Vais receber uma entidade e uma referência para pagar." },
  { id: "transferencia", label: "Transferência bancária", body: "A partir da tua conta em Kwanzas", account: "iban", mark: { icon: BankIcon }, how: "Vais receber os dados bancários da Nuvi para transferir." },
  { id: "unitel", label: "UNITEL Money", body: "Com o saldo da tua conta", account: "telemovel", mark: { app: "unitel-money" }, how: "Vais confirmar o pagamento com a tua conta UNITEL Money." },
  { id: "afrimoney", label: "Afrimoney", body: "Com o saldo da tua conta", account: "telemovel", mark: { app: "afrimoney" }, how: "Vais confirmar o pagamento com a tua conta Afrimoney." },
];

export const optionOf = (kind: PaymentKind) => PAYMENT_OPTIONS.find((o) => o.id === kind)!;

export interface PaymentMethod {
  id: string;
  kind: PaymentKind;
  /** Nome ou empresa, para o recibo. */
  name: string;
  province: string;
  /** Telemóvel (9 algarismos) ou IBAN, sem espaços; vazio na referência. */
  account: string;
}

/* ---------------- Telemóvel e IBAN angolanos ---------------- */

/** "+244 923 456 789" → "923456789"; null se não for um telemóvel angolano. */
export function parsePhone(text: string): string | null {
  const digits = text.replace(/\D/g, "").replace(/^(00)?244(?=\d{9}$)/, "");
  return /^9\d{8}$/.test(digits) ? digits : null;
}

/** IBAN angolano: AO, 2 algarismos de controlo e 21 da conta (confirma o controlo, módulo 97). */
export function parseIban(text: string): string | null {
  const iban = text.replace(/[\s.-]/g, "").toUpperCase();
  if (!/^AO\d{23}$/.test(iban)) return null;
  // A=10 e O=24; o país e o controlo passam para o fim.
  const digits = `${iban.slice(4)}1024${iban.slice(2, 4)}`;
  let rest = 0;
  for (const d of digits) rest = (rest * 10 + Number(d)) % 97;
  return rest === 1 ? iban : null;
}

/** Só os últimos algarismos, para não mostrar o número todo no ecrã. */
export const maskedAccount = (m: PaymentMethod) =>
  m.account ? `•••• ${m.account.slice(optionOf(m.kind).account === "iban" ? -4 : -3)}` : m.name;

/* ---------------- Métodos guardados nesta sessão ---------------- */

const KEY = "nuvi-payment-methods";
const NONE: PaymentMethod[] = [];
const listeners = new Set<() => void>();
let methods: PaymentMethod[] | null = null;

const isMethod = (m: unknown): m is PaymentMethod => {
  if (typeof m !== "object" || m === null) return false;
  const x = m as Record<string, unknown>;
  return (
    PAYMENT_OPTIONS.some((o) => o.id === x.kind) && ["id", "name", "province", "account"].every((k) => typeof x[k] === "string")
  );
};

function read(): PaymentMethod[] {
  if (methods) return methods;
  try {
    const saved: unknown = JSON.parse(sessionStorage.getItem(accountKey(KEY)) ?? "[]");
    methods = Array.isArray(saved) ? saved.filter(isMethod) : NONE;
  } catch {
    methods = NONE;
  }
  return methods;
}

function write(next: PaymentMethod[]) {
  methods = next;
  try {
    if (next.length > 0) sessionStorage.setItem(accountKey(KEY), JSON.stringify(next));
    else sessionStorage.removeItem(accountKey(KEY));
  } catch {
    /* armazenamento bloqueado: os métodos valem até a página recarregar */
  }
  listeners.forEach((cb) => cb());
}

const subscribe = (cb: () => void) => {
  listeners.add(cb);
  return () => void listeners.delete(cb);
};

export const usePaymentMethods = () => useSyncExternalStore(subscribe, read, () => NONE);

/** Guarda e devolve o id. A mesma conta no mesmo método é atualizada, não repetida. */
export function addPaymentMethod(data: Omit<PaymentMethod, "id">): string {
  const same = read().find((m) => m.kind === data.kind && m.account === data.account);
  const id = same?.id ?? crypto.randomUUID();
  write([...read().filter((m) => m.id !== id), { ...data, id }]);
  return id;
}

export const removePaymentMethod = (id: string) => write(read().filter((m) => m.id !== id));

/** Ao terminar sessão: apaga os métodos de todas as empresas. */
export function clearAllPaymentMethods() {
  clearPaymentMethods();
  try {
    Object.keys(sessionStorage)
      .filter((k) => k.startsWith(`${KEY}:`))
      .forEach((k) => sessionStorage.removeItem(k));
  } catch {
    /* armazenamento bloqueado: não há nada guardado */
  }
}

/** Ao apagar os dados desta empresa. */
export const clearPaymentMethods = () => write([]);
