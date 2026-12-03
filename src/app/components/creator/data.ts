"use client";

import { useCallback, useEffect, useState } from "react";
import { api } from "@/app/components/sync/api";
import type { CreatorProfileData, MyApplication, OpenCampaign, PortfolioData } from "@/lib/creator-model";

// Dados da área do criador. Vêm sempre do servidor: nada do perfil fica guardado no browser.

interface Loaded<T> {
  data: T | null;
  error: string;
  loading: boolean;
  reload: () => void;
}

/** GET a uma rota da área do criador. Recarrega quando volta ao separador. */
export function useCreatorApi<T>(url: string): Loaded<T> {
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

  return { ...state, reload };
}

export const useProfile = () => useCreatorApi<{ profile: CreatorProfileData | null }>("/api/creator/profile");
export const useOpenCampaigns = () => useCreatorApi<{ items: OpenCampaign[] }>("/api/creator/campaigns");
export const useApplications = () => useCreatorApi<{ items: MyApplication[] }>("/api/creator/applications");
export const useEarnings = () =>
  useCreatorApi<{
    paidKz: number;
    pendingKz: number;
    approvedVideos: number;
    streakDays: number;
    alerts: number;
  }>("/api/creator/overview");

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

export const applyTo = (campaignIds: string[]) => api<{ added: number }>("POST", "/api/creator/applications", { campaignIds });
