// Definições da empresa: formato e valores por omissão. Sem browser, por isso o servidor também o usa.

export type CompanyStage = "" | "inicio" | "crescimento" | "estabelecida" | "agencia";
export type NotifyChannel = "email" | "app" | "whatsapp";

export interface NotificationPrefs {
  all: boolean;
  messages: boolean;
  applicants: boolean;
  videoReview: boolean;
  payoutReceipts: boolean;
  pendingPayouts: boolean;
  weeklySummary: boolean;
}

export interface MocoStore {
  id: string;
  name: string;
  domain: string;
  connectedAt: string;
}

export interface PixelSite {
  id: string;
  domain: string;
  connectedAt: string;
}

export interface TeamMember {
  id: string;
  email: string;
  role: "admin" | "gestor";
  status: "ativo" | "convidado";
}

/** Conector de e-mail: para onde a Nuvi envia avisos e resumos. */
export interface EmailConnector {
  address: string;
  connectedAt: string;
}

export interface WorkspaceSettings {
  email: string;
  twoFactor: boolean;
  companyName: string;
  companyLogo: string | null;
  /** O que a marca faz, em poucas linhas (os criadores veem). */
  companyAbout: string;
  companyStage: CompanyStage;
  website: string;
  phone: string;
  address: string;
  instagram: string;
  tiktok: string;
  linkedin: string;
  whatsapp: string;
  nif: string;
  verificationSubmitted: boolean;
  notifications: Record<NotifyChannel, NotificationPrefs>;
  mocoStores: MocoStore[];
  pixelSites: PixelSite[];
  members: TeamMember[];
  emailConnector: EmailConnector | null;
}

const DEFAULT_CHANNEL: NotificationPrefs = {
  all: true,
  messages: true,
  applicants: true,
  videoReview: true,
  payoutReceipts: true,
  pendingPayouts: false,
  weeklySummary: false,
};

export const DEFAULT_SETTINGS: WorkspaceSettings = {
  email: "",
  twoFactor: false,
  companyName: "",
  companyLogo: null,
  companyAbout: "",
  companyStage: "",
  website: "",
  phone: "",
  address: "",
  instagram: "",
  tiktok: "",
  linkedin: "",
  whatsapp: "",
  nif: "",
  verificationSubmitted: false,
  notifications: {
    email: { ...DEFAULT_CHANNEL },
    app: { ...DEFAULT_CHANNEL },
    whatsapp: {
      all: false,
      messages: true,
      applicants: false,
      videoReview: true,
      payoutReceipts: true,
      pendingPayouts: false,
      weeklySummary: false,
    },
  },
  mocoStores: [],
  pixelSites: [],
  members: [],
  emailConnector: null,
};
