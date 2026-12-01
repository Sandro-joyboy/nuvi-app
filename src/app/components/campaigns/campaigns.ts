"use client";

// Campanhas criadas pela marca e o rascunho em curso (localStorage até existir API).
import { useSyncExternalStore } from "react";
import { accountKey } from "@/app/components/account-storage";

/* ---------------- Opções ---------------- */

export type CampaignType = "ugc" | "influencia" | "anuncios" | "visita";
export type PlatformId = "tiktok" | "instagram" | "facebook" | "youtube" | "whatsapp";
export type Destination = "nenhum" | "whatsapp" | "loja" | "fisica";
export type ProductAccess = "nenhum" | "entrega" | "levantamento" | "visita";
export type Duration = "15-30" | "30-60" | "60-90";
export type Language = "Português" | "Inglês";
export type Rights = "redes" | "anuncios-30" | "anuncios-90";
export type PayModel = "video" | "fixo" | "views" | "misto";
export type PayCycle = "aprovacao" | "quinzenal" | "mensal";
export type GlassName =
  | "bag" | "chat" | "clock" | "discovery" | "eye" | "graph" | "image" | "info"
  | "kwanza" | "megaphone" | "mix" | "pin" | "profile" | "tick" | "video" | "wallet";

type Option<T extends string> = { id: T; label: string };
type CardOption<T extends string> = { id: T; title: string; body: string };

/** `glass` é o ícone grande que aparece quando não há capa. */
export const TYPES: (CardOption<CampaignType> & { glass: GlassName })[] = [
  { id: "ugc", title: "Vídeos para a marca", body: "Tu publicas nas tuas redes.", glass: "video" },
  { id: "influencia", title: "Influenciadores", body: "Publicam na conta deles.", glass: "profile" },
  { id: "anuncios", title: "Anúncios pagos", body: "Vídeos para promoveres.", glass: "megaphone" },
  { id: "visita", title: "Visita ou evento", body: "Vão ao teu espaço e publicam.", glass: "pin" },
];

export const PAY_MODELS: (CardOption<PayModel> & { views?: boolean })[] = [
  { id: "video", title: "Por vídeo", body: "Um valor por vídeo aprovado." },
  { id: "fixo", title: "Valor fixo", body: "Um valor único por criador." },
  { id: "views", title: "Por visualizações", body: "Pagas pelo alcance, com limite.", views: true },
  { id: "misto", title: "Vídeo + visualizações", body: "Base garantida mais alcance.", views: true },
];

export const PLATFORMS: Option<PlatformId>[] = [
  { id: "tiktok", label: "TikTok" },
  { id: "instagram", label: "Instagram" },
  { id: "facebook", label: "Facebook" },
  { id: "youtube", label: "YouTube" },
  { id: "whatsapp", label: "WhatsApp" },
];

export const DESTINATIONS: (Option<Destination> & { field?: string; placeholder?: string })[] = [
  { id: "nenhum", label: "Nenhum" },
  { id: "whatsapp", label: "WhatsApp", field: "Número de WhatsApp", placeholder: "923 000 000" },
  { id: "loja", label: "Loja ou site", field: "Endereço da loja ou site", placeholder: "minhaloja.ao" },
  { id: "fisica", label: "Loja física", field: "Morada da loja", placeholder: "Bairro, rua e referência" },
];

export const PRODUCT_ACCESS: Option<ProductAccess>[] = [
  { id: "nenhum", label: "Sem produto" },
  { id: "entrega", label: "Entregamos" },
  { id: "levantamento", label: "O criador levanta" },
  { id: "visita", label: "Visita ao espaço" },
];

export const DURATIONS: Option<Duration>[] = [
  { id: "15-30", label: "15–30 s" },
  { id: "30-60", label: "30–60 s" },
  { id: "60-90", label: "60–90 s" },
];

export const LANGUAGES: Option<Language>[] = [
  { id: "Português", label: "Português" },
  { id: "Inglês", label: "Inglês" },
];

/** As 21 províncias da divisão administrativa em vigor desde 2025. */
export const PROVINCES = [
  "Bengo", "Benguela", "Bié", "Cabinda", "Cuando", "Cuanza Norte", "Cuanza Sul",
  "Cubango", "Cunene", "Huambo", "Huíla", "Icolo e Bengo", "Luanda", "Lunda Norte",
  "Lunda Sul", "Malanje", "Moxico", "Moxico Leste", "Namibe", "Uíge", "Zaire",
];

export const FOLLOWERS: { id: number; label: string }[] = [
  { id: 1_000, label: "1 000+" },
  { id: 5_000, label: "5 000+" },
  { id: 20_000, label: "20 000+" },
  { id: 100_000, label: "100 000+" },
];

export const RIGHTS: Option<Rights>[] = [
  { id: "redes", label: "Só nas redes" },
  { id: "anuncios-30", label: "30 dias" },
  { id: "anuncios-90", label: "90 dias" },
];

export const PAY_CYCLES: Option<PayCycle>[] = [
  { id: "aprovacao", label: "Ao aprovar" },
  { id: "quinzenal", label: "A cada 15 dias" },
  { id: "mensal", label: "A cada 30 dias" },
];

export const labelOf = <T extends string>(list: Option<T>[], id: T) => list.find((o) => o.id === id)?.label ?? "";
export const typeTitle = (t: CampaignType | null) => TYPES.find((x) => x.id === t)?.title ?? "";
export const payTitle = (m: PayModel) => PAY_MODELS.find((x) => x.id === m)?.title ?? "";

/** O criador publica na conta dele: só assim há seguidores, visualizações e #pub. */
export const creatorPublishes = (t: CampaignType | null) => t === "influencia" || t === "visita";
export const paysViews = (m: PayModel) => m === "views" || m === "misto";
/** Só estes casos precisam de um local. */
export const needsPlace = (f: CampaignForm) => f.access === "visita" || f.access === "levantamento";

/* ---------------- Formulário ---------------- */

export interface CampaignForm {
  type: CampaignType | null;
  name: string;
  brand: string;
  startsOn: string;
  endsOn: string;
  ongoing: boolean;

  platforms: PlatformId[];
  /** Vídeos por criador em cada rede. */
  posts: Record<PlatformId, number>;
  languages: Language[];
  duration: Duration;
  creators: number;
  nationwide: boolean;
  provinces: string[];
  access: ProductAccess;
  accessPlace: string;
  minFollowers: number;
  approveFirst: boolean;
  adLabel: boolean;
  rights: Rights;

  payModel: PayModel;
  payPerVideo: number;
  payPerCreator: number;
  payPer1000: number;
  /** Máximo a pagar por visualizações em cada vídeo. */
  viewsCap: number;
  bonusOn: boolean;
  bonusViews: number;
  bonusAmount: number;
  allowanceOn: boolean;
  allowance: number;
  payCycle: PayCycle;

  message: string;
  destination: Destination;
  destinationValue: string;
  /** Imagem já reduzida e cortada (data URL), ou vazio. */
  cover: string;
}

/** Data local em AAAA-MM-DD (toISOString usaria UTC e podia mudar o dia). */
export function isoDay(offset = 0): string {
  const d = new Date();
  d.setDate(d.getDate() + offset);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

// O formato "short" de pt-PT dá "08/12/2026"; aqui queremos "8 dez 2026".
const MONTHS = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];

export function fmtDate(iso: string): string {
  if (iso === isoDay()) return "Hoje";
  const [y, m, d] = iso.split("-").map(Number);
  if (!y || !m || !d) return "—";
  return `${d} ${MONTHS[m - 1]} ${y}`;
}

/** "10 000": agrupa sempre, também em números de 4 algarismos. */
export const fmtNum = (n: number) => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, "\u00a0");
export const fmtKz = (n: number) => `${fmtNum(n)}\u00a0Kz`;
export const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;
export const wordCount = (t: string) => t.trim().split(/\s+/).filter(Boolean).length;

export function emptyForm(): CampaignForm {
  return {
    type: "ugc",
    name: "",
    brand: "",
    startsOn: isoDay(),
    endsOn: isoDay(30),
    ongoing: true,
    platforms: ["tiktok", "instagram"],
    posts: { tiktok: 1, instagram: 1, facebook: 1, youtube: 1, whatsapp: 1 },
    languages: ["Português", "Inglês"],
    duration: "15-30",
    creators: 3,
    nationwide: true,
    provinces: ["Luanda"],
    access: "nenhum",
    accessPlace: "",
    minFollowers: 0,
    approveFirst: true,
    adLabel: true,
    rights: "redes",
    payModel: "video",
    payPerVideo: 0,
    payPerCreator: 0,
    payPer1000: 0,
    viewsCap: 0,
    bonusOn: false,
    bonusViews: 10_000,
    bonusAmount: 0,
    allowanceOn: false,
    allowance: 0,
    payCycle: "aprovacao",
    message: "",
    destination: "nenhum",
    destinationValue: "",
    cover: "",
  };
}

/** Formulário novo com a marca e as províncias que já conhecemos. */
export function formFor(brand: string, regions: string[]): CampaignForm {
  const base = emptyForm();
  const known = regions.filter((r) => PROVINCES.includes(r));
  return {
    ...base,
    brand,
    nationwide: known.length === 0 || regions.includes("Todo o país"),
    provinces: known.length > 0 ? known : base.provinces,
  };
}

/** Mudar o tipo acerta só o que deixaria de fazer sentido. */
export function withType(f: CampaignForm, type: CampaignType): CampaignForm {
  const publishes = creatorPublishes(type);
  return {
    ...f,
    type,
    access: type === "visita" ? "visita" : f.access === "visita" ? "nenhum" : f.access,
    rights: type === "anuncios" && f.rights === "redes" ? "anuncios-30" : f.rights,
    payModel: !publishes && paysViews(f.payModel) ? "video" : f.payModel,
    bonusOn: publishes && f.bonusOn,
    minFollowers: publishes ? f.minFollowers : 0,
  };
}

/** As visualizações só se contam no fim de um período, nunca no momento de aprovar. */
export const withPayModel = (f: CampaignForm, payModel: PayModel): CampaignForm => ({
  ...f,
  payModel,
  payCycle: paysViews(payModel) && f.payCycle === "aprovacao" ? "quinzenal" : f.payCycle,
});

/* ---------------- Resumos ---------------- */

export const videosOf = (f: CampaignForm) => f.platforms.reduce((n, p) => n + f.posts[p], 0);

export const regionsText = (f: CampaignForm) =>
  f.nationwide ? "Todo o país" : f.provinces.length > 3 ? plural(f.provinces.length, "província", "províncias") : f.provinces.join(", ");

/** Valor principal e a que se refere, ex.: { value: "20 000 Kz", unit: "por vídeo" }. */
export function payHeadline(f: CampaignForm): { value: string; unit: string } {
  const kz = (n: number) => (n > 0 ? fmtKz(n) : "—");
  if (f.payModel === "fixo") return { value: kz(f.payPerCreator), unit: "por criador" };
  if (f.payModel === "views") return { value: kz(f.payPer1000), unit: "por 1\u00a0000 visualizações" };
  if (f.payModel === "misto")
    return { value: kz(f.payPerVideo), unit: `por vídeo + ${kz(f.payPer1000)} por 1\u00a0000 visualizações` };
  return { value: kz(f.payPerVideo), unit: "por vídeo" };
}

export function budgetOf(f: CampaignForm) {
  const perCreator = videosOf(f);
  const videos = f.creators * perCreator;
  const perVideo = f.payModel === "video" || f.payModel === "misto";
  const base = f.payModel === "fixo" ? f.creators * f.payPerCreator : perVideo ? videos * f.payPerVideo : 0;
  const views = paysViews(f.payModel) ? videos * f.viewsCap : 0;
  const bonus = f.bonusOn && creatorPublishes(f.type) ? videos * f.bonusAmount : 0;
  const allowance = f.allowanceOn ? f.creators * f.allowance : 0;
  // Sem os valores principais, somar só os extras daria um custo enganador: 0 = por definir.
  const ready = (base > 0 || f.payModel === "views") && (views > 0 || !paysViews(f.payModel));
  return { videos, base, views, bonus, allowance, total: ready ? base + views + bonus + allowance : 0 };
}

/** Quanto um vídeo rende ao criador com estas visualizações (sem bónus nem ajudas). */
export const earnedPerVideo = (f: CampaignForm, views: number) =>
  (f.payModel === "misto" ? f.payPerVideo : 0) + Math.min(f.viewsCap, Math.floor((views / 1000) * f.payPer1000));

/* ---------------- Validação ---------------- */

export const STEPS = ["Campanha", "Requisitos", "Pagamento", "Briefing", "Rever"] as const;
export const REVIEW_STEP = STEPS.length - 1;

export type Errors = Partial<Record<keyof CampaignForm, string>>;

const URL_RE = /^(https?:\/\/)?([\w-]+\.)+[a-z]{2,}(\/\S*)?$/i;
/** Telemóvel angolano: 9 algarismos a começar por 9, com ou sem +244. */
const PHONE_RE = /^(?:(?:\+|00)?244)?9\d{8}$/;

/** `minDate` permite manter a data original ao editar uma campanha antiga. */
export function errorsFor(step: number, f: CampaignForm, minDate = isoDay()): Errors {
  const e: Errors = {};
  if (step === 0) {
    if (f.name.trim().length < 3) e.name = "Dá um nome à campanha.";
    if (f.brand.trim().length < 2) e.brand = "Escreve a marca.";
    if (!f.type) e.type = "Escolhe o tipo.";
    if (!f.startsOn || f.startsOn < minDate) e.startsOn = "Escolhe hoje ou depois.";
    if (!f.ongoing && (!f.endsOn || f.endsOn <= f.startsOn)) e.endsOn = "Tem de ser depois do início.";
  }
  if (step === 1) {
    if (f.platforms.length === 0) e.platforms = "Escolhe pelo menos uma rede.";
    else if (videosOf(f) === 0) e.posts = "Pede pelo menos um vídeo.";
    if (f.languages.length === 0) e.languages = "Escolhe pelo menos uma.";
    if (!f.nationwide && f.provinces.length === 0) e.provinces = "Escolhe pelo menos uma província.";
    if (needsPlace(f) && f.accessPlace.trim().length < 5) e.accessPlace = "Escreve o local.";
  }
  if (step === 2) {
    if (f.payModel === "fixo" && f.payPerCreator <= 0) e.payPerCreator = "Define o valor.";
    if ((f.payModel === "video" || f.payModel === "misto") && f.payPerVideo <= 0) e.payPerVideo = "Define o valor.";
    if (paysViews(f.payModel)) {
      if (f.payPer1000 <= 0) e.payPer1000 = "Define o valor.";
      if (f.viewsCap <= 0) e.viewsCap = "Define o limite.";
      else if (f.viewsCap < f.payPer1000) e.viewsCap = "Tem de cobrir 1\u00a0000 visualizações.";
    }
    if (f.bonusOn && creatorPublishes(f.type)) {
      if (f.bonusViews <= 0) e.bonusViews = "Define a meta.";
      if (f.bonusAmount <= 0) e.bonusAmount = "Define o bónus.";
    }
    if (f.allowanceOn && f.allowance <= 0) e.allowance = "Define o valor.";
  }
  if (step === 3) {
    // Os títulos e traços de "Usar estrutura" não contam como texto.
    const written = f.message.replace(/^(Mostrar|Dizer|Evitar):[ \t]*$/gm, "").replace(/[-\s]+/g, " ").trim();
    if (written.length < 20) e.message = "Explica a ideia em pelo menos 20 caracteres.";
    const v = f.destinationValue.trim();
    if (f.destination === "whatsapp" && !PHONE_RE.test(v.replace(/[\s()-]/g, ""))) e.destinationValue = "Número inválido. Ex.: 923 000 000";
    if (f.destination === "loja" && !URL_RE.test(v)) e.destinationValue = "Endereço inválido. Ex.: minhaloja.ao";
    if (f.destination === "fisica" && v.length < 5) e.destinationValue = "Escreve a morada.";
  }
  return e;
}

export const stepValid = (step: number, f: CampaignForm, minDate?: string) =>
  Object.keys(errorsFor(step, f, minDate)).length === 0;

/** Primeiro passo com algo em falta (ou o passo Rever, se estiver tudo certo). */
export function firstInvalidStep(f: CampaignForm, minDate?: string): number {
  for (let i = 0; i < REVIEW_STEP; i++) if (!stepValid(i, f, minDate)) return i;
  return REVIEW_STEP;
}

/* ---------------- Modelos ---------------- */

export const BRIEF_OUTLINE = "Mostrar:\n- \n\nDizer:\n- \n\nEvitar:\n- ";

export const TEMPLATES: { id: string; title: string; tag: string; desc: string; type: CampaignType; patch: Partial<CampaignForm> }[] = [
  {
    id: "lancamento",
    title: "Lançar um produto",
    tag: "5 criadores · 2 vídeos cada",
    desc: "Demonstração, com o produto entregue ao criador.",
    type: "ugc",
    patch: {
      creators: 5,
      access: "entrega",
      message: "Mostrar:\n- Abrir o produto\n- Como se usa\n\nDizer:\n- O preço e como encomendar",
    },
  },
  {
    id: "whatsapp",
    title: "Vender pelo WhatsApp",
    tag: "3 criadores · 2 vídeos cada",
    desc: "Anúncios que levam o cliente direto à conversa.",
    type: "anuncios",
    patch: {
      creators: 3,
      destination: "whatsapp",
      message: "Mostrar:\n- O produto nos primeiros 3 segundos\n\nDizer:\n- O preço em Kwanzas\n- Para mandar mensagem no WhatsApp",
    },
  },
  {
    id: "espaco",
    title: "Encher a loja ou o restaurante",
    tag: "4 criadores · 2 vídeos cada",
    desc: "Criadores da tua zona mostram a experiência.",
    type: "visita",
    patch: {
      creators: 4,
      nationwide: false,
      destination: "fisica",
      message: "Mostrar:\n- A entrada e o ambiente\n- Um produto ou prato\n\nDizer:\n- Como chegar, com um ponto de referência",
    },
  },
];

/* ---------------- Armazenamento ---------------- */

export interface SavedCampaign {
  id: string;
  createdAt: string;
  archived: boolean;
  form: CampaignForm;
}

export interface Draft {
  step: number;
  savedAt: string;
  form: CampaignForm;
}

const LIST_KEY = "nuvi-campaigns";
const DRAFT_KEY = "nuvi-campaign-builder-draft";
const EVENT = "nuvi-campaigns-change";

function parse(raw: string | null): unknown {
  try {
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

const ids = <T extends string>(list: { id: T }[]) => list.map((o) => o.id) as string[];

/** Campos que só aceitam valores de uma lista. */
const ALLOWED: Partial<Record<keyof CampaignForm, string[]>> = {
  type: ids(TYPES),
  platforms: ids(PLATFORMS),
  languages: ids(LANGUAGES),
  duration: ids(DURATIONS),
  provinces: PROVINCES,
  access: ids(PRODUCT_ACCESS),
  rights: ids(RIGHTS),
  payModel: ids(PAY_MODELS),
  payCycle: ids(PAY_CYCLES),
  destination: ids(DESTINATIONS),
};

/** Campanhas da primeira versão do formulário (tinham `applyBy`): passa tudo para os campos atuais. */
function upgrade(old: Record<string, unknown>): Record<string, unknown> {
  if (typeof old.applyBy !== "string") return old;
  const text = (k: string) => (typeof old[k] === "string" ? (old[k] as string).trim() : "");
  const platforms = Array.isArray(old.platforms) ? old.platforms : [];
  const message = [
    text("message"),
    text("product") && `Produto: ${text("product")}`,
    text("mustShow") && `Mostrar:\n${text("mustShow")}`,
    text("avoid") && `Evitar:\n${text("avoid")}`,
    text("hashtags"),
    text("reference") && `Referência: ${text("reference")}`,
  ];
  return {
    ...old,
    startsOn: old.applyBy,
    endsOn: old.deliverBy,
    ongoing: false,
    // Antes, o mesmo vídeo servia para todas as redes: fica tudo na primeira, para o custo não mudar.
    posts: Object.fromEntries(platforms.map((p, i) => [p, i === 0 ? old.videos : 0])),
    destination: old.destination === "site" ? "loja" : old.destination,
    access: old.access === "visita" && old.type !== "visita" ? "levantamento" : old.access,
    message: message.filter(Boolean).join("\n\n"),
  };
}

/** Junta o que foi guardado aos valores por omissão e ignora o que não for válido. */
function reviveForm(v: unknown): CampaignForm {
  const base = emptyForm();
  if (!v || typeof v !== "object") return base;
  const saved = upgrade(v as Record<string, unknown>);
  const out: Record<string, unknown> = { ...base };
  for (const [key, def] of Object.entries(base)) {
    const val = saved[key];
    const allowed = ALLOWED[key as keyof CampaignForm];
    if (Array.isArray(def)) {
      if (Array.isArray(val)) out[key] = val.filter((x) => allowed?.includes(x));
    } else if (key === "posts") {
      const posts = (val && typeof val === "object" ? val : {}) as Record<string, unknown>;
      out.posts = Object.fromEntries(
        Object.entries(base.posts).map(([p, n]) => {
          const x = posts[p];
          return [p, typeof x === "number" && Number.isInteger(x) && x >= 0 && x <= 30 ? x : n];
        })
      );
    } else if (allowed) {
      if (typeof val === "string" && allowed.includes(val)) out[key] = val;
    } else if (typeof def === "number") {
      if (typeof val === "number" && Number.isFinite(val) && val >= 0) out[key] = val;
    } else if (typeof val === typeof def) {
      out[key] = val;
    }
  }
  if (!String(out.cover).startsWith("data:image/")) out.cover = "";
  return out as unknown as CampaignForm;
}

function reviveList(v: unknown): SavedCampaign[] {
  if (!Array.isArray(v)) return [];
  return v
    .filter((c) => c && typeof c.id === "string")
    .map((c) => ({ id: c.id, createdAt: String(c.createdAt ?? ""), archived: c.archived === true, form: reviveForm(c.form) }));
}

function reviveDraft(v: unknown): Draft | null {
  if (!v || typeof v !== "object") return null;
  const d = v as Partial<Draft>;
  const step = typeof d.step === "number" ? Math.min(REVIEW_STEP, Math.max(0, Math.trunc(d.step))) : 0;
  return { step, savedAt: String(d.savedAt ?? ""), form: reviveForm(d.form) };
}

/** Leitor com cache: o snapshot só muda quando o texto guardado muda. */
function cached<T>(key: string, revive: (v: unknown) => T) {
  let raw: string | null | undefined;
  let value: T;
  return () => {
    let next: string | null = null;
    try {
      next = localStorage.getItem(accountKey(key));
    } catch {
      /* armazenamento indisponível */
    }
    if (next !== raw) {
      raw = next;
      value = revive(parse(next));
    }
    return value;
  };
}

const readList = cached(LIST_KEY, reviveList);
export const readDraft = cached(DRAFT_KEY, reviveDraft);

/** Devolve false se o browser não deixar guardar. */
function write(key: string, value: unknown): boolean {
  try {
    if (value === null) localStorage.removeItem(accountKey(key));
    else localStorage.setItem(accountKey(key), JSON.stringify(value));
  } catch {
    return false;
  }
  window.dispatchEvent(new Event(EVENT));
  return true;
}

function subscribe(cb: () => void) {
  window.addEventListener("storage", cb);
  window.addEventListener(EVENT, cb);
  return () => {
    window.removeEventListener("storage", cb);
    window.removeEventListener(EVENT, cb);
  };
}

const NO_CAMPAIGNS: SavedCampaign[] = [];
export const useCampaigns = () => useSyncExternalStore(subscribe, readList, () => NO_CAMPAIGNS);
export const useDraft = () => useSyncExternalStore(subscribe, readDraft, () => null);

export const findCampaign = (id: string) => readList().find((c) => c.id === id) ?? null;

let draftFailed = false;
/** true se a última gravação do rascunho falhou (ex.: armazenamento cheio). */
export const useDraftFailed = () => useSyncExternalStore(subscribe, () => draftFailed, () => false);

export function saveDraft(form: CampaignForm, step: number) {
  const ok = write(DRAFT_KEY, { form, step, savedAt: new Date().toISOString() } satisfies Draft);
  if (draftFailed === ok) {
    draftFailed = !ok;
    window.dispatchEvent(new Event(EVENT));
  }
}

export function clearDraft() {
  draftFailed = false;
  write(DRAFT_KEY, null);
}

/** Devolve o id da campanha nova, ou null se o browser não deixar guardar. */
export function addCampaign(form: CampaignForm): string | null {
  // getRandomValues também existe em http (ex.: testar no telemóvel pela rede local).
  const id = Array.from(crypto.getRandomValues(new Uint8Array(8)), (b) => b.toString(16).padStart(2, "0")).join("");
  const ok = write(LIST_KEY, [{ id, createdAt: new Date().toISOString(), archived: false, form }, ...readList()]);
  return ok ? id : null;
}

/** Apaga de vez. Devolve false se o browser não deixar guardar a alteração. */
export const deleteCampaign = (id: string) => write(LIST_KEY, readList().filter((c) => c.id !== id));

export const updateCampaign = (id: string, patch: Partial<Pick<SavedCampaign, "form" | "archived">>) =>
  write(LIST_KEY, readList().map((c) => (c.id === id ? { ...c, ...patch } : c)));
