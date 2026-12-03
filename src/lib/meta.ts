import "server-only";
import crypto from "crypto";
import { ApiError } from "./brand";
import { query } from "./db";
import { getOtpSecret } from "./secret";

// Ligação das redes Meta (Instagram e Facebook) por OAuth. Guarda o nome da conta e os seguidores,
// para as marcas verem números reais. O token fica cifrado e só serve para atualizar os números.
//
// Ligação da app: META_APP_ID e META_APP_SECRET (Meta for Developers → a app da Nuvi). Opcionais:
// META_GRAPH_URL e META_DIALOG_URL (para testes). O redirecionamento tem de estar na app da Meta:
// <APP_URL>/api/creator/social/meta/callback

const VERSION = "v21.0";

export function metaConfig() {
  const appId = process.env.META_APP_ID?.trim();
  const appSecret = process.env.META_APP_SECRET?.trim();
  if (!appId || !appSecret) return null;
  return {
    appId,
    appSecret,
    graph: (process.env.META_GRAPH_URL?.trim() || `https://graph.facebook.com/${VERSION}`).replace(/\/+$/, ""),
    dialog: (process.env.META_DIALOG_URL?.trim() || `https://www.facebook.com/${VERSION}/dialog/oauth`).replace(/\/+$/, ""),
  };
}

export const metaEnabled = () => metaConfig() !== null;

export type SocialPlatform = "instagram" | "facebook";
export const isSocialPlatform = (v: unknown): v is SocialPlatform => v === "instagram" || v === "facebook";

/** Permissões por rede. Páginas e contas de empresa: é o que a Meta permite ler sem revisão da app em testes. */
const SCOPES: Record<SocialPlatform, string> = {
  instagram: "pages_show_list,instagram_basic,business_management",
  facebook: "pages_show_list,pages_read_engagement",
};

/* ---------------- Estado do pedido (anti-CSRF) ---------------- */

const stateKey = () => crypto.createHmac("sha256", getOtpSecret()).update("meta-state").digest();

/** O estado leva a conta e a rede, assinados: o callback só aceita o que a Nuvi começou. */
export function makeState(accountId: string, platform: SocialPlatform): string {
  const payload = Buffer.from(JSON.stringify({ a: accountId, p: platform, t: Date.now(), n: crypto.randomBytes(8).toString("hex") })).toString(
    "base64url",
  );
  const sig = crypto.createHmac("sha256", stateKey()).update(payload).digest("base64url");
  return `${payload}.${sig}`;
}

export function readState(state: string | null): { accountId: string; platform: SocialPlatform } | null {
  if (!state) return null;
  const [payload, sig] = state.split(".");
  if (!payload || !sig) return null;
  const good = crypto.createHmac("sha256", stateKey()).update(payload).digest("base64url");
  if (good.length !== sig.length || !crypto.timingSafeEqual(Buffer.from(good), Buffer.from(sig))) return null;
  try {
    const s = JSON.parse(Buffer.from(payload, "base64url").toString("utf8")) as { a: string; p: string; t: number };
    if (!isSocialPlatform(s.p) || Date.now() - s.t > 15 * 60_000) return null;
    return { accountId: s.a, platform: s.p };
  } catch {
    return null;
  }
}

export function authorizeUrl(platform: SocialPlatform, redirectUri: string, state: string): string {
  const c = metaConfig();
  if (!c) throw new ApiError(503, "A ligação com o Instagram e o Facebook ainda não está ativa.");
  const u = new URL(c.dialog);
  u.search = new URLSearchParams({ client_id: c.appId, redirect_uri: redirectUri, state, response_type: "code", scope: SCOPES[platform] }).toString();
  return u.toString();
}

/* ---------------- Cifra do token ---------------- */

const tokenKey = () => crypto.createHmac("sha256", getOtpSecret()).update("meta-token").digest();

export function encrypt(plain: string): string {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv("aes-256-gcm", tokenKey(), iv);
  const out = Buffer.concat([cipher.update(plain, "utf8"), cipher.final()]);
  return `${iv.toString("base64url")}.${out.toString("base64url")}.${cipher.getAuthTag().toString("base64url")}`;
}

export function decrypt(enc: string): string | null {
  try {
    const [iv, data, tag] = enc.split(".").map((p) => Buffer.from(p, "base64url"));
    const decipher = crypto.createDecipheriv("aes-256-gcm", tokenKey(), iv);
    decipher.setAuthTag(tag);
    return Buffer.concat([decipher.update(data), decipher.final()]).toString("utf8");
  } catch {
    return null;
  }
}

/* ---------------- Graph API ---------------- */

async function graph<T>(path: string, params: Record<string, string>): Promise<T> {
  const c = metaConfig()!;
  const u = new URL(`${c.graph}${path}`);
  u.search = new URLSearchParams(params).toString();
  const res = await fetch(u, { cache: "no-store", signal: AbortSignal.timeout(15_000) });
  const json = (await res.json().catch(() => null)) as (T & { error?: { message?: string } }) | null;
  if (!res.ok || !json || json.error) throw new Error(json?.error?.message ?? `Meta respondeu ${res.status}.`);
  return json;
}

export interface Connected {
  providerUserId: string;
  username: string;
  followers: number;
  token: string;
  expiresAt: Date | null;
}

/** Troca o código por um token longo e lê a conta: a página do Facebook ou a conta Instagram ligada a ela. */
export async function exchangeCode(code: string, redirectUri: string, platform: SocialPlatform): Promise<Connected> {
  const c = metaConfig();
  if (!c) throw new ApiError(503, "A ligação com o Instagram e o Facebook ainda não está ativa.");
  const short = await graph<{ access_token: string }>("/oauth/access_token", {
    client_id: c.appId,
    client_secret: c.appSecret,
    redirect_uri: redirectUri,
    code,
  });
  const long = await graph<{ access_token: string; expires_in?: number }>("/oauth/access_token", {
    grant_type: "fb_exchange_token",
    client_id: c.appId,
    client_secret: c.appSecret,
    fb_exchange_token: short.access_token,
  });
  const token = long.access_token;
  const expiresAt = long.expires_in ? new Date(Date.now() + long.expires_in * 1000) : null;
  const account = await readAccount(token, platform);
  return { ...account, token, expiresAt };
}

/** Os números atuais. Para o Instagram, a conta de empresa ligada à primeira página que a tiver. */
export async function readAccount(token: string, platform: SocialPlatform): Promise<Omit<Connected, "token" | "expiresAt">> {
  const pages = await graph<{
    data: { id: string; name: string; fan_count?: number; followers_count?: number; instagram_business_account?: { id: string } }[];
  }>("/me/accounts", { access_token: token, fields: "id,name,fan_count,followers_count,instagram_business_account" });
  if (platform === "facebook") {
    const p = pages.data[0];
    if (!p) throw new ApiError(409, "Não encontrámos nenhuma página do Facebook nesta conta.");
    return { providerUserId: p.id, username: p.name, followers: p.followers_count ?? p.fan_count ?? 0 };
  }
  const ig = pages.data.find((p) => p.instagram_business_account)?.instagram_business_account;
  if (!ig) throw new ApiError(409, "Liga a tua conta Instagram a uma página do Facebook (conta profissional) e tenta de novo.");
  const me = await graph<{ id: string; username: string; followers_count?: number }>(`/${ig.id}`, {
    access_token: token,
    fields: "id,username,followers_count",
  });
  return { providerUserId: me.id, username: me.username, followers: me.followers_count ?? 0 };
}

/* ---------------- Guardar e listar ---------------- */

export interface SocialAccount {
  platform: SocialPlatform;
  username: string;
  followers: number;
  connectedAt: string;
  refreshedAt: string;
}

export async function saveConnection(accountId: string, platform: SocialPlatform, c: Connected) {
  await query(
    `insert into nuvi.social_accounts (creator_id, platform, provider_user_id, username, followers, token_enc, token_expires_at)
     values ($1, $2, $3, $4, $5, $6, $7)
     on conflict (creator_id, platform) do update set provider_user_id = excluded.provider_user_id, username = excluded.username,
       followers = excluded.followers, token_enc = excluded.token_enc, token_expires_at = excluded.token_expires_at, refreshed_at = now()`,
    [accountId, platform, c.providerUserId, c.username.slice(0, 80), c.followers, encrypt(c.token), c.expiresAt],
  );
  // A rede passa a contar no perfil.
  await query("update nuvi.creators set platforms = array(select distinct unnest(platforms || $2::text[])), updated_at = now() where id = $1", [
    accountId,
    [platform],
  ]);
}

export async function listConnections(accountId: string): Promise<SocialAccount[]> {
  const { rows } = await query<{ platform: SocialPlatform; username: string; followers: string; connected_at: Date; refreshed_at: Date }>(
    "select platform, username, followers, connected_at, refreshed_at from nuvi.social_accounts where creator_id = $1 order by platform",
    [accountId],
  );
  return rows.map((r) => ({
    platform: r.platform,
    username: r.username,
    followers: Number(r.followers),
    connectedAt: r.connected_at.toISOString(),
    refreshedAt: r.refreshed_at.toISOString(),
  }));
}

export async function removeConnection(accountId: string, platform: SocialPlatform) {
  await query("delete from nuvi.social_accounts where creator_id = $1 and platform = $2", [accountId, platform]);
}

/** Volta a ler os seguidores (no máximo uma vez por hora por rede). */
export async function refreshConnection(accountId: string, platform: SocialPlatform) {
  const { rows } = await query<{ token_enc: string | null; refreshed_at: Date }>(
    "select token_enc, refreshed_at from nuvi.social_accounts where creator_id = $1 and platform = $2",
    [accountId, platform],
  );
  const r = rows[0];
  if (!r?.token_enc || Date.now() - r.refreshed_at.getTime() < 3600_000) return;
  const token = decrypt(r.token_enc);
  if (!token) return;
  try {
    const a = await readAccount(token, platform);
    await query("update nuvi.social_accounts set username = $3, followers = $4, refreshed_at = now() where creator_id = $1 and platform = $2", [
      accountId,
      platform,
      a.username.slice(0, 80),
      a.followers,
    ]);
  } catch (error) {
    console.error("[Nuvi] Meta não atualizou:", (error as Error).message);
  }
}
