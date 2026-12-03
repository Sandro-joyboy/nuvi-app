"use client";

// Candidatos, pedidos e entregas. Os dados vêm do servidor e as decisões são enviadas por sync/live.ts.
import { useSyncExternalStore } from "react";
import type { PlatformId } from "@/app/components/campaigns/campaigns";

export interface Person {
  name: string;
  /** Sem "@". */
  handle: string;
  avatar?: string;
}

export interface CampaignRef {
  id: string;
  name: string;
}

export type Fit = "otimo" | "bom" | "razoavel";
export type ApplicantStatus = "pendente" | "aceite" | "recusado";

export interface Applicant {
  id: string;
  creator: Person;
  campaign: CampaignRef;
  /** Data ISO da candidatura. */
  appliedAt: string;
  location: string;
  platforms: PlatformId[];
  fit: Fit;
  status: ApplicantStatus;
  /** Até 3 imagens de vídeos do criador. */
  samples: string[];
  /** Data ISO de registo, só para quem é novo na Nuvi. */
  newSince?: string;
}

export type RequestStatus = "pendente" | "criador" | "aprovado" | "recusado";

export interface CreatorRequest {
  id: string;
  creator: Person;
  campaign: CampaignRef;
  brand: string;
  requestedAt: string;
  status: RequestStatus;
  /** Publicar com uma conta ou receber uma amostra do produto. */
  item: { kind: "conta"; platform: PlatformId; handle: string; notFound?: boolean } | { kind: "amostra"; product: string; place: string };
}

export type SubmissionStatus = "rever" | "criador" | "aprovada" | "recusada";

export interface VideoVersion {
  id: string;
  src: string;
  poster?: string;
}

export interface VideoComment {
  id: string;
  versionId: string;
  author: string;
  /** Escrito pela marca. */
  mine: boolean;
  /** Segundo do vídeo. */
  time: number;
  text: string;
  createdAt: string;
  resolved?: boolean;
}

export interface Submission {
  id: string;
  title: string;
  creator: Person;
  campaign: CampaignRef;
  submittedAt: string;
  status: SubmissionStatus;
  /** Da mais antiga para a mais recente; tem sempre pelo menos uma. */
  versions: [VideoVersion, ...VideoVersion[]];
  comments: VideoComment[];
  /** Depois de aprovado: onde o criador publicou e a nota que a marca deu (1 a 5). */
  postUrl?: string | null;
  postPlatform?: string | null;
  rating?: number | null;
}

/* ---------------- Listas partilhadas entre as páginas e o menu ---------------- */

export function createList<T extends { id: string }>(initial: T[]) {
  let items = initial;
  const listeners = new Set<() => void>();
  return {
    get: () => items,
    set: (next: T[]) => {
      items = next;
      listeners.forEach((cb) => cb());
    },
    subscribe: (cb: () => void) => {
      listeners.add(cb);
      return () => void listeners.delete(cb);
    },
    update: (ids: string[], change: (item: T) => Partial<T>) => {
      items = items.map((x) => (ids.includes(x.id) ? { ...x, ...change(x) } : x));
      listeners.forEach((cb) => cb());
    },
  };
}

export const applicants = createList<Applicant>([]);
export const requests = createList<CreatorRequest>([]);
export const submissions = createList<Submission>([]);

export function useList<T extends { id: string }>(list: ReturnType<typeof createList<T>>): T[] {
  return useSyncExternalStore(list.subscribe, list.get, list.get);
}

/** Quantos itens esperam por uma decisão da marca (números no menu). */
export function useInboxCounts(): { candidatos: number; pedidos: number; entregas: number } {
  return {
    candidatos: useList(applicants).filter((a) => a.status === "pendente").length,
    pedidos: useList(requests).filter((r) => r.status === "pendente").length,
    entregas: useList(submissions).filter((s) => s.status === "rever").length,
  };
}

/* ---------------- Datas (sempre na hora de Luanda) ---------------- */

const fmt = (options: Intl.DateTimeFormatOptions) => {
  const f = new Intl.DateTimeFormat("pt-PT", { timeZone: "Africa/Luanda", ...options });
  return (iso: string) => f.format(new Date(iso));
};
export const fmtDay = fmt({ day: "numeric", month: "short", year: "numeric" });
export const fmtShortDay = fmt({ day: "numeric", month: "short" });
export const fmtHour = fmt({ hour: "2-digit", minute: "2-digit" });
