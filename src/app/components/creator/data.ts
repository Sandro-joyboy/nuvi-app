"use client";

import { useCallback, useEffect, useState } from "react";
import { api } from "@/app/components/sync/api";
import type { PlatformId } from "@/app/components/campaigns/campaign-model";
import type { CampaignBrief, CreatorProfileData, MyApplication, OpenCampaign, PortfolioData } from "@/lib/creator-model";

// Dados da área do criador. Vêm sempre do servidor: nada do perfil fica guardado no browser.

interface Loaded<T> {
  data: T | null;
  error: string;
  loading: boolean;
  reload: () => void;
}

/** GET a uma rota da área do criador. Recarrega quando volta ao separador e, com `every`, de x em x ms. */
export function useCreatorApi<T>(url: string, every = 0): Loaded<T> {
  const [state, setState] = useState<{
    data: T | null;
    error: string;
    loading: boolean;
  }>({ data: null, error: "", loading: true });
  const [version, setVersion] = useState(0);
  const reload = useCallback(() => setVersion((v) => v + 1), []);

  useEffect(() => {
    let live = true;
    api<T>("GET", url).then((r) => {
      if (live)
        setState((s) => ({
          data: r.ok ? r.data : s.data,
          error: r.ok ? "" : r.error,
          loading: false,
        }));
    });
    return () => {
      live = false;
    };
  }, [url, version]);

  useEffect(() => {
    const onShow = () => document.visibilityState === "visible" && reload();
    document.addEventListener("visibilitychange", onShow);
    return () => document.removeEventListener("visibilitychange", onShow);
  }, [reload]);

  useEffect(() => {
    if (!every) return;
    const t = setInterval(() => document.visibilityState === "visible" && reload(), every);
    return () => clearInterval(t);
  }, [every, reload]);

  return { ...state, reload };
}

export const useProfile = () => useCreatorApi<{ profile: CreatorProfileData | null }>("/api/creator/profile");
export const useOpenCampaigns = () => useCreatorApi<{ items: OpenCampaign[] }>("/api/creator/campaigns");
export const useCampaign = (id: string) => useCreatorApi<OpenCampaign & { brief: CampaignBrief }>(`/api/creator/campaigns/${encodeURIComponent(id)}`);
export const useExampleThumbs = (id: string) =>
  useCreatorApi<{ items: { url: string; thumb: string | null; author: string }[] }>(`/api/creator/campaigns/${encodeURIComponent(id)}/examples`);
export const useApplications = () => useCreatorApi<{ items: MyApplication[] }>("/api/creator/applications");

export interface TodoItem {
  kind: "entrega" | "alteracoes" | "link" | "pedido";
  campaignId: string;
  campaign: string;
  brand: string;
  cover: string;
}

export interface Earnings {
  paidKz: number;
  pendingKz: number;
  balanceKz: number;
  approvedVideos: number;
  streakDays: number;
  /** Dias (AAAA-MM-DD, hora de Luanda) com entregas nas últimas 6 semanas, hoje e o recorde. */
  streak: { today: string; days: string[]; best: number };
  alerts: number;
  unread: number;
  unreadMessages: number;
  toPublish: number;
  /** Convites de marcas ainda por responder. */
  invites: number;
  rating: number;
  ratings: number;
  todo: TodoItem[];
}

/** Ganhos, pendências e números do topo. Volta a ler de minuto a minuto. */
export const useEarnings = () => useCreatorApi<Earnings>("/api/creator/overview", 60_000);

export const usePortfolio = () => useCreatorApi<PortfolioData>("/api/creator/portfolio");

export interface ProfileInput {
  name: string;
  age: number;
  niches: string[];
  source?: string | null;
  province?: string;
  platforms?: string[];
  avatar?: string | null;
}

export const saveProfile = (input: ProfileInput) => api<{ profile: CreatorProfileData }>("PUT", "/api/creator/profile", input);
export const setEmailAlerts = (on: boolean) => api<null>("PUT", "/api/creator/alerts", { on });

export const applyTo = (campaignIds: string[]) => api<{ added: number }>("POST", "/api/creator/applications", { campaignIds });
export const saveCampaign = (id: string, saved: boolean) =>
  saved ? api<{ saved: boolean }>("PUT", `/api/creator/campaigns/${id}/save`, {}) : api<{ saved: boolean }>("DELETE", `/api/creator/campaigns/${id}/save`);
export const cancelApplication = (id: string) => api<null>("DELETE", `/api/creator/applications/${id}`);

/* ---------------- Avisos ---------------- */

export interface Notification {
  id: string;
  title: string;
  body: string;
  tag: string;
  href: string | null;
  createdAt: string;
  read: boolean;
}

export const useNotifications = () => useCreatorApi<{ items: Notification[] }>("/api/creator/notifications");
export const readNotifications = (ids: string[]) => api<null>("PATCH", "/api/creator/notifications", { ids });
export const readAllNotifications = () => api<null>("PATCH", "/api/creator/notifications", { all: true });

/* ---------------- Mensagens ---------------- */

export interface Conversation {
  id: string;
  brand: { name: string; logo: string | null };
  campaign: { id: string; name: string } | null;
  last: { body: string; mine: boolean; at: string } | null;
  unread: number;
  updatedAt: string;
}

export interface Message {
  id: string;
  body: string;
  mine: boolean;
  at: string;
}

export interface ConversationPage {
  id: string;
  brand: { name: string };
  campaign: { id: string; name: string } | null;
  messages: Message[];
}

export const useConversations = () => useCreatorApi<{ items: Conversation[] }>("/api/creator/messages", 30_000);
export const useConversation = (id: string) => useCreatorApi<ConversationPage>(`/api/creator/messages/${encodeURIComponent(id)}`, 15_000);
export const sendMessage = (to: { conversationId: string } | { campaignId: string }, body: string) =>
  api<{ conversationId: string; created: boolean; message: Message }>("POST", "/api/creator/messages", { ...to, body });
export const hideConversation = (id: string) => api<null>("DELETE", `/api/creator/messages/${id}`);

/* ---------------- Pedidos à marca ---------------- */

export type RequestItem = { kind: "conta"; platform: PlatformId; handle: string } | { kind: "amostra"; product: string; place: string };

export interface MyRequest {
  id: string;
  campaign: { id: string; name: string; brand: string };
  status: "pendente" | "criador" | "aprovado" | "recusado";
  item: RequestItem;
  requestedAt: string;
  decidedAt: string | null;
}

export const useRequests = () => useCreatorApi<{ items: MyRequest[] }>("/api/creator/requests");
export const createRequest = (campaignId: string, item: RequestItem) => api<MyRequest>("POST", "/api/creator/requests", { campaignId, item });
export const updateRequest = (id: string, item: RequestItem) => api<MyRequest>("PUT", `/api/creator/requests/${id}`, { item });
export const cancelRequest = (id: string) => api<null>("DELETE", `/api/creator/requests/${id}`);

/* ---------------- Entregas ---------------- */

export const setPostLink = (submissionId: string, url: string) =>
  api<{ url: string | null; platform: PlatformId | null }>("PUT", `/api/creator/deliveries/${submissionId}/post`, { url });

/* ---------------- Dinheiro ---------------- */

export type PayoutKind = "express" | "unitel" | "afrimoney" | "transferencia";

export interface PayoutMethodView {
  kind: PayoutKind;
  name: string;
  /** Só os últimos algarismos. */
  account: string;
}

export interface Withdrawal {
  id: string;
  amountKz: number;
  status: "pedido" | "processamento" | "pago" | "recusado";
  method: PayoutMethodView;
  note: string;
  createdAt: string;
  decidedAt: string | null;
}

export const useWallet = () => useCreatorApi<{ method: PayoutMethodView | null; withdrawals: Withdrawal[] }>("/api/creator/wallet");
export const savePayoutMethod = (method: { kind: PayoutKind; name: string; phone?: string; iban?: string } | null) =>
  api<{ method: PayoutMethodView | null }>("PUT", "/api/creator/wallet/method", { method });
export const requestWithdrawal = (amountKz: number) => api<Withdrawal>("POST", "/api/creator/wallet/withdrawals", { amountKz });
export const cancelWithdrawal = (id: string) => api<null>("DELETE", `/api/creator/wallet/withdrawals/${id}`);

/* ---------------- Redes ligadas ---------------- */

export interface SocialAccount {
  platform: "instagram" | "facebook" | "tiktok" | "youtube";
  username: string;
  followers: number;
  connectedAt: string;
  refreshedAt: string;
}

export const useSocial = () =>
  useCreatorApi<{ meta: boolean; available: Record<SocialAccount["platform"], boolean>; items: SocialAccount[] }>("/api/creator/social");
/** Uma publicação do Instagram ligado (lida da Meta, nunca guardada). */
export interface SocialPost {
  id: string;
  kind: "imagem" | "video" | "album";
  image: string | null;
  url: string;
  caption: string;
  at: string;
  likes: number | null;
  comments: number | null;
}
export const usePosts = () => useCreatorApi<{ meta: boolean; connected: boolean; items: SocialPost[] }>("/api/creator/social/posts");
export const disconnectSocial = (platform: string) => api<null>("DELETE", `/api/creator/social/${platform}`);
