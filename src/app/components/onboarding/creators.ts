import { fmtCompact } from "@/app/components/dashboard/home-data";
import { createList } from "@/app/components/dashboard/inbox";

export type NicheIconKey = "film" | "money" | "bag" | "phone" | "heart" | "camera" | "music" | "sparkles";
export type DiscoverCategory = "criadores" | "influenciadores";

export interface CreatorReel {
  caption: string;
  tag: string;
  views: string;
  gradient: string;
  accent: string;
}

export interface CreatorExperience {
  brand: string;
  monogram: string;
  bg: string;
  instagram?: string;
  tiktok?: string;
  platformOnly?: "Instagram" | "TikTok";
}

export interface CreatorProfile {
  id: string;
  name: string;
  handle: string;
  initials: string;
  avatarBg: string;
  flag: string;
  location: string;
  regionKey: string;
  categories: DiscoverCategory[];
  topCreator: boolean;
  verified: boolean;
  rating?: number;
  reviewsCount?: number;
  newToNuvi?: string;
  platforms: ("instagram" | "tiktok" | "youtube")[];
  views: string;
  viewsNum: number;
  engagement: string;
  engagementNum: number;
  cpm: string;
  cpmNum: number;
  niches: { label: string; icon: NicheIconKey }[];
  reels: [CreatorReel, CreatorReel, CreatorReel];
  experiences: CreatorExperience[];
  moreExperiences: number;
  audienceSource: string;
  ages: { label: string; pct: number }[];
  gender: { female: number; male: number; unknown: number };
  countries: { flag: string; code: string; pct: number }[];
}

/** Criadores que publicaram o perfil. Vêm do servidor (sync/live.ts). */
export const creators = createList<CreatorProfile>([]);

export interface CreatorRow {
  id: string;
  name: string;
  handle: string;
  location: string;
  region: string;
  platforms: string[];
  /** Escrito pelo criador: só se usam os campos conhecidos, e nunca como CSS. */
  card: unknown;
}

const PLATFORMS = ["instagram", "tiktok", "youtube"] as const;
const CATEGORIES = ["criadores", "influenciadores"] as const;
const NICHE_ICONS: NicheIconKey[] = ["film", "money", "bag", "phone", "heart", "camera", "music", "sparkles"];

/** Passa a linha do servidor para o cartão de Descobrir. O que faltar fica vazio ou a zero, nunca inventado. */
export function toCreatorProfile(row: CreatorRow): CreatorProfile {
  const card = (row.card && typeof row.card === "object" ? row.card : {}) as Record<string, unknown>;
  const num = (v: unknown) => (typeof v === "number" && Number.isFinite(v) && v >= 0 ? v : 0);
  const str = (v: unknown) => (typeof v === "string" ? v.slice(0, 120) : "");
  const arr = (v: unknown) => (Array.isArray(v) ? (v as unknown[]) : []);
  const obj = (v: unknown) => (v && typeof v === "object" ? (v as Record<string, unknown>) : {});
  const [views, engagement, cpm] = [num(card.views), num(card.engagement), num(card.cpm)];
  const reel = (i: number): CreatorReel => ({
    caption: str(obj(arr(card.reels)[i]).caption),
    tag: str(obj(arr(card.reels)[i]).tag),
    views: fmtCompact(num(obj(arr(card.reels)[i]).views)),
    gradient: "linear-gradient(160deg, #A9D5F7, #4EA7EB)",
    accent: "#0076E8",
  });
  const categories = CATEGORIES.filter((c) => arr(card.categories).includes(c));
  const gender = obj(card.gender);
  return {
    id: row.id,
    name: row.name,
    handle: `@${row.handle}`,
    initials: row.name.trim().charAt(0).toUpperCase(),
    avatarBg: "linear-gradient(180deg, #5DB6F5, #0076E8)",
    flag: "",
    location: row.location,
    regionKey: row.region,
    categories: categories.length > 0 ? categories : ["criadores"],
    // A Nuvi ainda não verifica nem destaca criadores: o perfil não o pode dizer por eles.
    topCreator: false,
    verified: false,
    platforms: PLATFORMS.filter((p) => row.platforms.includes(p)),
    views: fmtCompact(views),
    viewsNum: views,
    engagement: `${engagement.toLocaleString("pt-PT", { maximumFractionDigits: 1 })}%`,
    engagementNum: engagement,
    cpm: `${fmtCompact(cpm)} Kz`,
    cpmNum: cpm,
    niches: arr(card.niches)
      .slice(0, 8)
      .map(obj)
      .filter((n) => str(n.label))
      .map((n) => ({ label: str(n.label), icon: NICHE_ICONS.find((i) => i === n.icon) ?? "sparkles" })),
    reels: [reel(0), reel(1), reel(2)],
    experiences: [],
    moreExperiences: 0,
    audienceSource: str(card.audienceSource),
    ages: arr(card.ages).slice(0, 8).map(obj).map((a) => ({ label: str(a.label), pct: Math.min(100, num(a.pct)) })),
    gender: { female: num(gender.female), male: num(gender.male), unknown: num(gender.unknown) },
    countries: [],
  };
}

/** Top criadores usados na seleção pós-onboarding. */
export const TOP_CREATORS: CreatorProfile[] = [];
