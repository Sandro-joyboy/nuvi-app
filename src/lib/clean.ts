// Limpa o que vem do browser antes de guardar: só os campos conhecidos, do tipo certo e com tamanho limitado.
import { firstInvalidStep, REVIEW_STEP, reviveDraft, reviveForm, type CampaignForm } from "@/app/components/campaigns/campaign-model";
import { DEFAULT_SETTINGS } from "@/app/components/dashboard/settings-model";

type Obj = Record<string, unknown>;

export const asObj = (v: unknown): Obj => (v && typeof v === "object" && !Array.isArray(v) ? (v as Obj) : {});

/** Texto sem o caractere nulo, que o Postgres não aceita. */
export const text = (v: unknown, max: number): string =>
  typeof v === "string" ? v.replace(/\u0000/g, "").trim().slice(0, max) : "";

const IMAGE = /^data:image\/(png|jpeg|webp|gif);base64,[A-Za-z0-9+/]+={0,2}$/;

/** Imagem em data URL, ou null. SVG não: pode levar código. 2 MB em base64 são cerca de 2,8 milhões de caracteres. */
export const image = (v: unknown, max = 2_900_000): string | null =>
  typeof v === "string" && v.length <= max && IMAGE.test(v) ? v : null;

/** Data ISO válida e não futura, ou null. */
export function pastDate(v: unknown): string | null {
  const t = typeof v === "number" ? v : typeof v === "string" ? Date.parse(v) : NaN;
  return Number.isFinite(t) && t > 0 ? new Date(Math.min(t, Date.now())).toISOString() : null;
}

const list = <T>(v: unknown, max: number, f: (o: Obj) => T | null): T[] =>
  (Array.isArray(v) ? v : []).slice(0, max).flatMap((x) => f(asObj(x)) ?? []);

const strings = (v: unknown, maxItems: number, maxLen: number) =>
  (Array.isArray(v) ? v : []).slice(0, maxItems).map((x) => text(x, maxLen)).filter(Boolean);

/** Copia de `v` só o que existe no modelo, com o mesmo tipo. */
function fit(model: unknown, v: unknown): unknown {
  if (typeof model === "string") return text(v, 500);
  if (typeof model === "boolean") return typeof v === "boolean" ? v : model;
  if (model && typeof model === "object") {
    const o = asObj(v);
    return Object.fromEntries(Object.entries(model).map(([k, m]) => [k, fit(m, o[k])]));
  }
  return model;
}

const STAGES = ["", "inicio", "crescimento", "estabelecida", "agencia"];

export function cleanSettings(v: unknown) {
  const o = asObj(v);
  const { mocoStores, pixelSites, members, emailConnector, companyLogo, ...plain } = DEFAULT_SETTINGS;
  void [mocoStores, pixelSites, members, emailConnector, companyLogo];
  const base = fit(plain, o) as typeof plain;
  const email = asObj(o.emailConnector);
  const site = (s: Obj) => ({ id: text(s.id, 64), domain: text(s.domain, 253), connectedAt: text(s.connectedAt, 40) });
  return {
    ...base,
    companyStage: STAGES.includes(base.companyStage) ? base.companyStage : "",
    // Estas funções ainda não existem: o browser não as pode dar como feitas.
    twoFactor: false,
    verificationSubmitted: false,
    companyLogo: image(o.companyLogo),
    mocoStores: list(o.mocoStores, 50, (s) => (text(s.id, 64) ? { ...site(s), name: text(s.name, 120) } : null)),
    pixelSites: list(o.pixelSites, 50, (s) => (text(s.id, 64) ? site(s) : null)),
    members: list(o.members, 50, (m) =>
      text(m.id, 64) && text(m.email, 254)
        ? { id: text(m.id, 64), email: text(m.email, 254), role: m.role === "admin" ? "admin" : "gestor", status: "convidado" }
        : null
    ),
    emailConnector: text(email.address, 254)
      ? { address: text(email.address, 254), connectedAt: text(email.connectedAt, 40) }
      : null,
  };
}

const pick = (v: unknown, allowed: string[]) => (typeof v === "string" && allowed.includes(v) ? v : null);

export function cleanOnboarding(v: unknown) {
  const o = asObj(v);
  const posts = o.plannedPosts;
  return {
    goal: pick(o.goal, ["anuncios", "organico", "influenciadores"]),
    experience: pick(o.experience, ["primeira", "algumas", "regular"]),
    ages: strings(o.ages, 10, 20),
    gender: pick(o.gender, ["todos", "mulheres", "homens"]) ?? "todos",
    regions: strings(o.regions, 30, 60),
    brandName: text(o.brandName, 120),
    website: text(o.website, 300),
    instagram: text(o.instagram, 120),
    source: text(o.source, 40) || null,
    budget: pick(o.budget, ["ate-100", "100-500", "500-mais", "nao-sei"]),
    plannedPosts: typeof posts === "number" && Number.isInteger(posts) && posts >= 0 && posts <= 10_000 ? posts : null,
    createdAt: pastDate(o.createdAt) ?? new Date().toISOString(),
    justCreated: o.justCreated === true,
    invitedCreators: strings(o.invitedCreators, 500, 64),
    kind: pick(o.kind, ["site", "app"]) ?? "site",
    description: text(o.description, 500),
    niches: strings(o.niches, 5, 40),
    learned: o.learned === true,
  };
}

const MAX_TEXT: Partial<Record<keyof CampaignForm, number>> = { message: 10_000 };
const DATE = /^\d{4}-\d{2}-\d{2}$/;
const MAX_NUMBER = 1_000_000_000_000;

/** As mesmas regras do formulário, mais limites de tamanho. `ready` diz se está completa. */
export function cleanCampaign(v: unknown): { form: CampaignForm; ready: boolean } {
  const form = reviveForm(asObj(v));
  const out = form as unknown as Obj;
  for (const [k, value] of Object.entries(out)) {
    if (k === "cover") out[k] = image(value, 1_500_000) ?? "";
    else if ((k === "startsOn" || k === "endsOn") && !DATE.test(String(value))) out[k] = "";
    else if (typeof value === "string") out[k] = text(value, MAX_TEXT[k as keyof CampaignForm] ?? 300);
    else if (typeof value === "number") out[k] = Math.min(value, MAX_NUMBER);
    else if (Array.isArray(value)) out[k] = [...new Set(value)];
  }
  // A data de início pode já ter passado: ao editar, continua válida.
  return { form, ready: firstInvalidStep(form, form.startsOn) === REVIEW_STEP };
}

export function cleanDraft(v: unknown) {
  const draft = reviveDraft(asObj(v))!;
  return { step: draft.step, savedAt: pastDate(draft.savedAt) ?? new Date().toISOString(), form: cleanCampaign(draft.form).form };
}
