// Perfil do criador: opções e regras. Sem browser nem base de dados, por isso o servidor
// valida exatamente com as mesmas listas que o ecrã mostra.
import type { NicheIconKey } from "@/app/components/onboarding/creators";
import { fmtKz, type CampaignType, type PayModel, type PlatformId } from "@/app/components/campaigns/campaign-model";

export const MIN_AGE = 16;
export const MAX_AGE = 65;
export const MAX_NICHES = 5;

/** `icon` é o ícone que as marcas veem em Descobrir. */
export const NICHES = [
  { id: "social", label: "Social e comunicação", icon: "phone" },
  { id: "financas", label: "Finanças e negócios", icon: "money" },
  { id: "entretenimento", label: "Entretenimento", icon: "film" },
  { id: "musica", label: "Música e dança", icon: "music" },
  { id: "saude", label: "Saúde e desporto", icon: "heart" },
  { id: "educacao", label: "Educação", icon: "sparkles" },
  { id: "viagens", label: "Viagens e lugares", icon: "camera" },
  { id: "estilo", label: "Estilo de vida", icon: "sparkles" },
  { id: "tecnologia", label: "Tecnologia", icon: "phone" },
  { id: "foto", label: "Foto e vídeo", icon: "camera" },
  { id: "comida", label: "Comida e bebida", icon: "bag" },
  { id: "familia", label: "Casa e família", icon: "heart" },
  { id: "moda", label: "Moda e beleza", icon: "bag" },
  { id: "outros", label: "Outros", icon: "sparkles" },
] as const satisfies readonly { id: string; label: string; icon: NicheIconKey }[];

export type NicheId = (typeof NICHES)[number]["id"];

export const SOURCES = [
  { id: "tiktok", label: "TikTok" },
  { id: "instagram", label: "Instagram" },
  { id: "facebook", label: "Facebook" },
  { id: "youtube", label: "YouTube" },
  { id: "whatsapp", label: "WhatsApp" },
  { id: "amigo", label: "Um amigo" },
  { id: "marca", label: "Uma marca" },
  { id: "google", label: "Google" },
  { id: "evento", label: "Evento" },
  { id: "outro", label: "Outro" },
] as const;

export type SourceId = (typeof SOURCES)[number]["id"];

export interface CreatorProfileData {
  name: string;
  handle: string;
  age: number | null;
  niches: NicheId[];
  province: string;
  platforms: PlatformId[];
  avatar: string | null;
  onboarded: boolean;
}

/** Quanto do perfil está feito, para o cartão "Completa o teu perfil". */
export function profileSteps(p: CreatorProfileData) {
  return [
    { id: "foto", label: "Foto de perfil", done: Boolean(p.avatar) },
    { id: "nichos", label: "Nichos", done: p.niches.length > 0 },
    { id: "idade", label: "Idade", done: p.age !== null },
    { id: "provincia", label: "Província", done: Boolean(p.province) },
    { id: "redes", label: "Redes sociais", done: p.platforms.length > 0 },
  ];
}

/* ---------------- Campanhas, como o criador as vê ---------------- */

export interface OpenCampaign {
  id: string;
  name: string;
  brand: string;
  type: CampaignType | null;
  cover: string;
  platforms: PlatformId[];
  payModel: PayModel;
  payPerVideo: number;
  payPerCreator: number;
  payPer1000: number;
  message: string;
  where: string;
  applied: boolean;
}

/** O valor principal e a unidade: "10 000 Kz" + "por vídeo". Sem valor definido, "A combinar". */
export function payOf(c: Pick<OpenCampaign, "payModel" | "payPerVideo" | "payPerCreator" | "payPer1000">) {
  if (c.payModel === "fixo" && c.payPerCreator > 0) return { value: fmtKz(c.payPerCreator), unit: "por campanha" };
  if (c.payModel === "views" && c.payPer1000 > 0) return { value: fmtKz(c.payPer1000), unit: "por 1000 visualizações" };
  if ((c.payModel === "video" || c.payModel === "misto") && c.payPerVideo > 0) {
    return { value: fmtKz(c.payPerVideo), unit: c.payModel === "misto" ? "por vídeo + visualizações" : "por vídeo" };
  }
  return { value: "A combinar", unit: "" };
}

export type ApplicationStatus = "pendente" | "aceite" | "recusado";

export interface MyApplication {
  id: string;
  status: ApplicationStatus;
  appliedAt: string;
  campaign: Pick<OpenCampaign, "id" | "name" | "brand" | "cover" | "type" | "payModel" | "payPerVideo" | "payPerCreator" | "payPer1000">;
}

export const STATUS_LABEL: Record<ApplicationStatus, string> = {
  pendente: "Em análise",
  aceite: "Aceite",
  recusado: "Não selecionado",
};
