"use client";

// Números, atividade, dinheiro e avisos. Vêm do servidor (sync/live.ts). Enquanto estão vazios,
// os cartões mostram o estado vazio.
import type { PlatformId } from "@/app/components/campaigns/campaigns";
import { createList, useList, type Person } from "./inbox";

export interface DailyStats {
  /** Dia, em AAAA-MM-DD. */
  id: string;
  views: number;
  engagement: number;
  likes: number;
  comments: number;
  shares: number;
}

export interface TopPost {
  id: string;
  title: string;
  /** Sem "@". */
  handle: string;
  platform: PlatformId;
  views: number;
  thumb?: string;
}

export type ActivityKind = "publicacao" | "candidato" | "pedido" | "entrega" | "pagamento";

export interface Activity {
  id: string;
  kind: ActivityKind;
  /** Ex.: "@ana publicou no TikTok". */
  title: string;
  /** Ex.: o nome da campanha. */
  detail: string;
  /** Data ISO. */
  at: string;
}

export const dailyStats = createList<DailyStats>([]);
export const topPosts = createList<TopPost>([]);
export const activities = createList<Activity>([]);

/** Valores em kwanzas. Só o servidor os muda. */
export interface Wallet {
  id: "wallet";
  available: number;
  reserved: number;
  processing: number;
  /** Total e número de pagamentos por fazer. */
  owed: number;
  owedCount: number;
  paidThisMonth: number;
  paidCount: number;
}

export interface Payout {
  id: string;
  creator: Person;
  title: string;
  amount: number;
  bonus: boolean;
  status: "pendente" | "processamento" | "pago" | "disputa" | "cancelado";
  /** O que a marca escreveu ao contestar; e o que a equipa da Nuvi decidiu. */
  disputeReason?: string | null;
  resolution?: string | null;
  dueAt: string | null;
  createdAt: string;
  paidAt: string | null;
}

export interface ServerNotification {
  id: string;
  title: string;
  body: string;
  tag: string;
  href?: string | null;
  read: boolean;
}

const NO_MONEY: Wallet = {
  id: "wallet",
  available: 0,
  reserved: 0,
  processing: 0,
  owed: 0,
  owedCount: 0,
  paidThisMonth: 0,
  paidCount: 0,
};
export const wallet = createList<Wallet>([NO_MONEY]);
export const useWallet = (): Wallet => useList(wallet)[0] ?? NO_MONEY;
export const payouts = createList<Payout>([]);
export const serverNotifications = createList<ServerNotification>([]);

/** 950 → "950", 45 800 → "45,8 mil", 37 900 000 → "37,9 M". */
export function fmtCompact(n: number): string {
  const short = (v: number) => v.toLocaleString("pt-PT", { maximumFractionDigits: 1 });
  // A partir de 999 950, o arredondamento daria "1000 mil".
  if (n >= 999_950) return `${short(n / 1_000_000)} M`;
  if (n >= 1_000) return `${short(n / 1_000)} mil`;
  return short(n);
}

/** "agora", "há 8 h", "há 2 dias". */
export function timeAgo(iso: string): string {
  const min = Math.max(0, Math.floor((Date.now() - Date.parse(iso)) / 60_000));
  if (!Number.isFinite(min)) return "";
  if (min < 1) return "agora";
  if (min < 60) return `há ${min} min`;
  if (min < 24 * 60) return `há ${Math.floor(min / 60)} h`;
  const days = Math.floor(min / (24 * 60));
  return days === 1 ? "há 1 dia" : `há ${days} dias`;
}
