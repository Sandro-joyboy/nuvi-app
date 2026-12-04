"use client";

// Liga os dados da marca ao servidor. O browser guarda uma cópia para a app responder logo
// e não perder alterações sem internet. O servidor é a versão final.
//
// Regra principal: nunca se aplica o que vem do servidor enquanto houver algo por enviar,
// nem se algo tiver mudado durante o pedido.
import {
  COMPANIES_KEY,
  activeCompany,
  companyKey,
  currentAccount,
  readCompanies,
  userKey,
  type Company,
} from "@/app/components/account-storage";
import { api, companyPath, type ApiResult } from "./api";
import { backupOnce } from "./backup";
import { DIRTY_EVENT, USER, changeSeq, clearDirty, listDirty, markDirty, type Dirty } from "./dirty";
import { refreshInbox, refreshOverview } from "./live";
import { notify, setProblem } from "./status";

const WAIT_AFTER_CHANGE_MS = 1_200;
const POLL_MS = 45_000;
const FULL_PULL_MS = 5 * 60_000;
const MAX_RETRY_MS = 2 * 60_000;

type Obj = Record<string, unknown>;
interface Item extends Obj {
  id: string;
}

/* ---------------- Ler do browser ---------------- */

const KEYS = {
  settings: "nuvi-workspace-settings",
  onboarding: "nuvi-campaign",
  draft: "nuvi-campaign-builder-draft",
  campaigns: "nuvi-campaigns",
  contacts: "nuvi-roster",
  conversations: "nuvi-messages",
} as const;
const DOCS = ["settings", "onboarding", "draft"] as const;
const SYNCED = "nuvi-synced";

function parse(key: string): unknown {
  try {
    return JSON.parse(localStorage.getItem(key) ?? "null");
  } catch {
    return null;
  }
}

const objectAt = (key: string): Obj | null => {
  const v = parse(key);
  return v && typeof v === "object" && !Array.isArray(v) ? (v as Obj) : null;
};
const listAt = (key: string): Item[] => {
  const v = parse(key);
  return Array.isArray(v) ? v.filter((x): x is Item => typeof x?.id === "string") : [];
};
const messagesOf = (c: Item | undefined): Item[] =>
  Array.isArray(c?.messages) ? (c.messages as Item[]).filter((m) => typeof m?.id === "string") : [];

/* ---------------- Enviar ---------------- */

interface Request {
  method: "PUT" | "DELETE";
  url: string;
  body?: unknown;
}

/** O pedido que põe o servidor igual ao browser. null = já não há nada a enviar. */
function requestFor(company: string, kind: string): Request | null {
  const [type, id = "", sub = ""] = kind.split("/");
  const at = (key: keyof typeof KEYS) => companyKey(KEYS[key], company);
  const url = (path: string) => companyPath(path, company);
  const put = (path: string, body: unknown): Request => ({ method: "PUT", url: url(path), body });
  const sync = (path: string, body: unknown): Request => (body ? put(path, body) : { method: "DELETE", url: url(path) });
  const find = (key: "campaigns" | "contacts" | "conversations") => listAt(at(key)).find((x) => x.id === id);

  switch (type) {
    case "profile": {
      const profile = objectAt(userKey("nuvi-profile"));
      return profile && { method: "PUT", url: "/api/brand/profile", body: profile };
    }
    case "trial": {
      const startedAt = Number(localStorage.getItem(userKey("nuvi-trial-start")));
      return startedAt > 0 ? { method: "PUT", url: "/api/brand/trial", body: { startedAt } } : null;
    }
    case "company": {
      const name = company ? readCompanies().find((c) => c.id === company)?.name : objectAt(at("settings"))?.companyName;
      return put("", { name: typeof name === "string" ? name : "" });
    }
    case "doc":
      return id in KEYS ? sync(`/docs/${id}`, objectAt(at(id as keyof typeof KEYS))) : null;
    case "campaign":
      return sync(`/campaigns/${id}`, find("campaigns"));
    case "contact":
      return sync(`/contacts/${id}`, find("contacts"));
    case "conversation": {
      const c = find("conversations");
      return sync(`/conversations/${id}`, c && { name: c.name, handle: c.handle });
    }
    case "message": {
      const m = messagesOf(find("conversations")).find((x) => x.id === sub);
      return m?.mine ? put(`/conversations/${id}/messages/${sub}`, { body: m.body, at: m.at }) : null;
    }
    case "read": {
      const received = messagesOf(find("conversations")).filter((m) => !m.mine).map((m) => Number(m.at) || 0);
      // +1: a hora do servidor tem mais precisão do que os milissegundos do browser.
      return received.length > 0 ? put(`/conversations/${id}/read`, { until: Math.max(...received) + 1 }) : null;
    }
    default:
      return null;
  }
}

/** Primeiro o que os outros precisam: a empresa, depois as conversas e só então as mensagens. */
const rank = (kind: string) => (kind === "company" ? 0 : kind.startsWith("message/") ? 3 : kind.startsWith("read/") ? 4 : 1);

/** Quando a mensagem foi escrita: têm de chegar por essa ordem. */
function writtenAt({ company, kind }: Pick<Dirty, "company" | "kind">): number {
  const [type, id, sub] = kind.split("/");
  if (type !== "message") return 0;
  const c = listAt(companyKey(KEYS.conversations, company)).find((x) => x.id === id);
  return Number(messagesOf(c).find((m) => m.id === sub)?.at) || 0;
}

/** Interrompe a ronda. `retry`: volta a tentar sozinho. */
class Stop extends Error {
  constructor(
    readonly retry: boolean,
    readonly afterMs = 0
  ) {
    super("sync");
  }
}

/** Trata os erros que param tudo. Os outros ficam para quem fez o pedido. */
function checkStop(r: ApiResult<unknown>) {
  if (r.status === 401 || r.status === 403) {
    setProblem("signin");
    throw new Stop(false);
  }
  if (r.status === 412) {
    setProblem("account");
    throw new Stop(false);
  }
  if (r.status === 429) throw new Stop(true, Math.max(5, r.retryAfter) * 1000);
  if (r.status === 0 || r.status >= 500) {
    setProblem("offline");
    throw new Stop(true);
  }
}

/** Envia. Se a empresa ainda não existir no servidor, cria-a e tenta mais uma vez. */
async function send(company: string, kind: string, req: Request, ifAbsent: boolean): Promise<ApiResult<unknown>> {
  let r = await api(req.method, req.url, req.body, { ifAbsent });
  checkStop(r);
  if (r.status === 404 && company !== USER && kind !== "company") {
    const create = requestFor(company, "company")!;
    const made = await api(create.method, create.url, create.body, { ifAbsent: true });
    checkStop(made);
    if (made.ok) {
      r = await api(req.method, req.url, req.body, { ifAbsent });
      checkStop(r);
    }
  }
  return r;
}

/** Recusados pelo servidor: só se tentam outra vez depois de mudarem, ou a pedido. */
const rejected = new Map<string, string>();

/** Devolve true se o servidor já tem tudo. */
async function flush(): Promise<boolean> {
  const pending = listDirty()
    .map((d) => ({ d, at: writtenAt(d) }))
    .sort((a, b) => rank(a.d.kind) - rank(b.d.kind) || a.at - b.at);
  for (const { d } of pending) {
    if (rejected.get(d.key) === d.rev) continue;
    const req = requestFor(d.company, d.kind);
    const r = req && (await send(d.company, d.kind, req, false));
    if (!r || r.ok) {
      clearDirty(d);
      rejected.delete(d.key);
    } else if (req?.method === "DELETE") {
      // Não pode ser apagado (por exemplo, já tem candidaturas): volta a aparecer ao receber os dados.
      clearDirty(d);
      notify(d.kind.startsWith("campaign/") ? "Esta campanha já tem trabalho de criadores. Arquiva-a em vez de a eliminar." : r.error);
    } else {
      rejected.set(d.key, d.rev);
      notify(r.error);
    }
  }
  const left = listDirty();
  setProblem(left.some((d) => rejected.get(d.key) === d.rev) ? "rejected" : null);
  return left.length === 0;
}

/* ---------------- Primeira cópia ---------------- */

/** Tudo o que este browser tem de uma empresa. */
function everything(company: string): string[] {
  const at = (key: keyof typeof KEYS) => companyKey(KEYS[key], company);
  const chats = listAt(at("conversations"));
  return [
    "company",
    ...DOCS.filter((d) => objectAt(at(d))).map((d) => `doc/${d}`),
    ...listAt(at("campaigns")).map((c) => `campaign/${c.id}`),
    ...listAt(at("contacts")).map((c) => `contact/${c.id}`),
    ...chats.map((c) => `conversation/${c.id}`),
    ...chats.flatMap((c) => messagesOf(c).filter((m) => m.mine).map((m) => `message/${c.id}/${m.id}`)),
  ];
}

/**
 * Na primeira vez neste browser, junta ao servidor o que só existe aqui, sem substituir nada.
 * Antes faz uma cópia dos originais: sem ela, não avança.
 */
async function firstCopy() {
  const todo: { mark: string; company: string; kinds: string[] }[] = [];
  if (!localStorage.getItem(userKey(`${SYNCED}-user`))) {
    todo.push({ mark: userKey(`${SYNCED}-user`), company: USER, kinds: ["profile", "trial"] });
  }
  for (const company of ["", ...readCompanies().map((c) => c.id)]) {
    const mark = companyKey(SYNCED, company);
    if (!localStorage.getItem(mark)) todo.push({ mark, company, kinds: everything(company) });
  }
  if (todo.length === 0) return;
  if (!(await backupOnce())) {
    setProblem("backup");
    throw new Stop(true, MAX_RETRY_MS);
  }
  for (const { mark, company, kinds } of todo) {
    for (const kind of kinds) {
      const req = requestFor(company, kind);
      if (!req || req.method === "DELETE") continue;
      const r = await send(company, kind, req, true);
      if (r.ok) continue;
      // Recusado: fica marcado como por enviar, para os dados do servidor não o apagarem daqui.
      markDirty(kind, company);
      const d = listDirty().find((x) => x.company === company && x.kind === kind);
      if (d) rejected.set(d.key, d.rev);
      notify(r.error);
    }
    localStorage.setItem(mark, new Date().toISOString());
  }
}

/* ---------------- Receber ---------------- */

async function get<T>(url: string): Promise<T> {
  const r = await api<T>("GET", url);
  checkStop(r);
  if (!r.data) throw new Stop(true);
  return r.data;
}

/** Guarda tudo ou nada: se faltar espaço, volta ao que estava. */
function apply(values: Record<string, string | null>) {
  const changed = Object.entries(values).filter(([k, v]) => localStorage.getItem(k) !== v);
  if (changed.length === 0) return;
  const before = changed.map(([k]) => [k, localStorage.getItem(k)] as const);
  const write = (k: string, v: string | null) => (v === null ? localStorage.removeItem(k) : localStorage.setItem(k, v));
  try {
    // Primeiro o que liberta espaço.
    for (const [k, v] of changed) if (v === null) write(k, v);
    for (const [k, v] of changed) if (v !== null) write(k, v);
  } catch {
    for (const [k] of changed) localStorage.removeItem(k);
    for (const [k, v] of before) write(k, v);
    setProblem("full");
    return;
  }
  // As listas do painel já ouvem este evento (é o mesmo de outro separador).
  window.dispatchEvent(new StorageEvent("storage"));
}

const json = (v: unknown) => (v === null || v === undefined ? null : JSON.stringify(v));

/** Aplica o que `load` trouxer, se entretanto nada tiver mudado neste browser. */
async function pull(load: () => Promise<Record<string, string | null>>) {
  const before = changeSeq();
  if (listDirty().length > 0) return;
  const values = await load();
  if (changeSeq() === before && listDirty().length === 0) apply(values);
}

async function loadConversations(company: string) {
  const { items } = await get<{ items: Item[] }>(companyPath("/conversations", company));
  return { [companyKey(KEYS.conversations, company)]: json(items) };
}

async function loadAll(company: string): Promise<Record<string, string | null>> {
  const campaigns: Item[] = [];
  const loadCampaigns = async () => {
    let after: string | null = null;
    do {
      const page: { items: Item[]; next: string | null } = await get(
        companyPath(`/campaigns${after ? `?after=${encodeURIComponent(after)}` : ""}`, company)
      );
      campaigns.push(...page.items);
      after = page.next;
    } while (after);
  };
  const [me, all, docs, contacts, conversations] = await Promise.all([
    get<{ profile: Obj | null; trialStartedAt: number | null; plan?: string | null; planUntil?: number | null }>("/api/brand/profile"),
    get<{ companies: Company[] }>("/api/brand/companies"),
    get<Record<(typeof DOCS)[number], Obj | null>>(companyPath("", company)),
    get<{ items: Item[] }>(companyPath("/contacts", company)),
    loadConversations(company),
    loadCampaigns(),
  ]);
  return {
    [userKey("nuvi-profile")]: json(me.profile),
    [userKey("nuvi-trial-start")]: me.trialStartedAt === null ? null : String(me.trialStartedAt),
    [userKey("nuvi-plan")]: me.plan === "vitalicio" ? "vitalicio" : me.plan === "pro" && me.planUntil ? `pro:${me.planUntil}` : null,
    [userKey(COMPANIES_KEY)]: json(all.companies.filter((c) => c.id !== "main")),
    ...Object.fromEntries(DOCS.map((d) => [companyKey(KEYS[d], company), json(docs[d])])),
    [companyKey(KEYS.campaigns, company)]: json(campaigns),
    [companyKey(KEYS.contacts, company)]: json(contacts.items),
    ...conversations,
  };
}

/* ---------------- Rondas ---------------- */

/** Só um separador de cada vez. Sem `locks` (http na rede local), os pedidos podem repetir-se, mas não duplicam nada. */
async function alone(run: () => Promise<void>) {
  if (navigator.locks) await navigator.locks.request(`nuvi-sync:${currentAccount()}`, run);
  else await run();
}

let started = 0;
let running = false;
let again = false;
let failures = 0;
let lastFull = 0;
let timer: ReturnType<typeof setTimeout> | undefined;

function schedule(ms: number) {
  clearTimeout(timer);
  timer = setTimeout(() => void round(), ms);
}

async function round() {
  if (!started || !currentAccount()) return;
  if (running) {
    again = true;
    return;
  }
  running = true;
  again = false;
  clearTimeout(timer);
  let next = POLL_MS;
  try {
    await alone(async () => {
      await firstCopy();
      if (!(await flush())) return;
      const company = activeCompany() ?? "";
      if (Date.now() - lastFull >= FULL_PULL_MS) {
        await pull(() => loadAll(company));
        lastFull = Date.now();
        void refreshOverview();
      } else {
        await pull(() => loadConversations(company));
      }
    });
    // Fora da vez: os pedidos que só leem não atrasam os outros separadores.
    await refreshInbox();
    failures = 0;
  } catch (error) {
    failures++;
    if (!(error instanceof Stop)) setProblem("offline");
    const retry = !(error instanceof Stop) || error.retry;
    const wait = error instanceof Stop ? error.afterMs : 0;
    next = retry ? wait || Math.min(MAX_RETRY_MS, 3_000 * 2 ** Math.min(failures, 6)) : 0;
  } finally {
    running = false;
  }
  if (again && failures === 0) schedule(WAIT_AFTER_CHANGE_MS);
  // Escondida e sem nada por enviar, a página não faz pedidos: continua quando voltar a ser vista.
  else if (next > 0 && (document.visibilityState === "visible" || listDirty().length > 0)) schedule(next);
}

/** Tenta já, incluindo o que foi recusado. */
export function syncNow() {
  rejected.clear();
  failures = 0;
  lastFull = 0;
  void round();
}

/** Começa a sincronizar. Devolve a função que para. */
export function startSync(): () => void {
  const onChange = () => {
    if (running) again = true;
    else if (failures === 0) schedule(WAIT_AFTER_CHANGE_MS);
  };
  const onBack = () => {
    if (document.visibilityState === "visible" && !running) schedule(500);
  };
  // Perder a rede mostra logo o aviso, sem esperar pela próxima tentativa falhada.
  const onLost = () => setProblem("offline");
  started++;
  if (started === 1) void round();
  window.addEventListener(DIRTY_EVENT, onChange);
  window.addEventListener("online", onBack);
  window.addEventListener("offline", onLost);
  document.addEventListener("visibilitychange", onBack);
  return () => {
    started--;
    if (started === 0) clearTimeout(timer);
    window.removeEventListener(DIRTY_EVENT, onChange);
    window.removeEventListener("online", onBack);
    window.removeEventListener("offline", onLost);
    document.removeEventListener("visibilitychange", onBack);
  };
}
