import "server-only";
import { ApiError } from "./brand";
import type { Connected } from "./meta";

// Ligação oficial do TikTok (Login Kit) e do YouTube (Google OAuth, só leitura do canal).
// O criador autoriza no ecrã da própria rede; a Nuvi só lê o nome da conta e os seguidores.
//
// TikTok: TIKTOK_CLIENT_KEY e TIKTOK_CLIENT_SECRET (TikTok for Developers → a app da Nuvi, Login Kit
//   com user.info.basic, user.info.profile e user.info.stats). Redirecionamento na app do TikTok:
//   <APP_URL>/api/creator/social/connect/callback
// YouTube: as credenciais Google do login (GOOGLE_CLIENT_ID/SECRET) e YOUTUBE_CONNECT=1, depois de
//   ativar a YouTube Data API v3, juntar o âmbito youtube.readonly ao ecrã de consentimento e o mesmo
//   redirecionamento ao cliente OAuth.
// Para testes: TIKTOK_AUTH_URL, TIKTOK_API_URL, GOOGLE_AUTH_URL, GOOGLE_TOKEN_URL e YOUTUBE_API_URL.

export type OAuthPlatform = "tiktok" | "youtube";
export const isOAuthPlatform = (v: unknown): v is OAuthPlatform => v === "tiktok" || v === "youtube";

const trim = (v: string | undefined) => v?.trim() || "";
const base = (v: string | undefined, fallback: string) => (trim(v) || fallback).replace(/\/+$/, "");

function tiktok() {
  const key = trim(process.env.TIKTOK_CLIENT_KEY);
  const secret = trim(process.env.TIKTOK_CLIENT_SECRET);
  if (!key || !secret) return null;
  return {
    key,
    secret,
    auth: base(process.env.TIKTOK_AUTH_URL, "https://www.tiktok.com/v2/auth/authorize"),
    api: base(process.env.TIKTOK_API_URL, "https://open.tiktokapis.com"),
  };
}

function youtube() {
  const id = trim(process.env.GOOGLE_CLIENT_ID);
  const secret = trim(process.env.GOOGLE_CLIENT_SECRET);
  if (!id || !secret || trim(process.env.YOUTUBE_CONNECT) !== "1") return null;
  return {
    id,
    secret,
    auth: base(process.env.GOOGLE_AUTH_URL, "https://accounts.google.com/o/oauth2/v2/auth"),
    token: base(process.env.GOOGLE_TOKEN_URL, "https://oauth2.googleapis.com/token"),
    api: base(process.env.YOUTUBE_API_URL, "https://www.googleapis.com/youtube/v3"),
  };
}

/** A rede já tem a app oficial configurada? Sem ela, o botão diz "Brevemente". */
export const oauthEnabled = (p: OAuthPlatform) => (p === "tiktok" ? tiktok() : youtube()) !== null;

const off = () => new ApiError(503, "A ligação com esta rede ainda não está ativa.");

export function oauthAuthorizeUrl(platform: OAuthPlatform, redirectUri: string, state: string): string {
  if (platform === "tiktok") {
    const c = tiktok();
    if (!c) throw off();
    const u = new URL(`${c.auth}/`);
    u.search = new URLSearchParams({
      client_key: c.key,
      response_type: "code",
      scope: "user.info.basic,user.info.profile,user.info.stats",
      redirect_uri: redirectUri,
      state,
    }).toString();
    return u.toString();
  }
  const c = youtube();
  if (!c) throw off();
  const u = new URL(c.auth);
  u.search = new URLSearchParams({
    client_id: c.id,
    redirect_uri: redirectUri,
    response_type: "code",
    scope: "https://www.googleapis.com/auth/youtube.readonly",
    access_type: "online",
    prompt: "select_account consent",
    state,
  }).toString();
  return u.toString();
}

async function call<T>(url: string, init: RequestInit): Promise<T> {
  const res = await fetch(url, { ...init, cache: "no-store", signal: AbortSignal.timeout(15_000) });
  const json = (await res.json().catch(() => null)) as T | null;
  if (!res.ok || !json) throw new Error(`A rede respondeu ${res.status}.`);
  return json;
}

const form = (v: Record<string, string>) => ({
  method: "POST",
  headers: { "Content-Type": "application/x-www-form-urlencoded" },
  body: new URLSearchParams(v).toString(),
});

/** Troca o código pelo token e lê a conta (nome e seguidores). */
export async function oauthExchange(platform: OAuthPlatform, code: string, redirectUri: string): Promise<Connected> {
  if (platform === "tiktok") {
    const c = tiktok();
    if (!c) throw off();
    const t = await call<{ access_token?: string; expires_in?: number; open_id?: string; error?: string }>(
      `${c.api}/v2/oauth/token/`,
      form({ client_key: c.key, client_secret: c.secret, code, grant_type: "authorization_code", redirect_uri: redirectUri }),
    );
    if (!t.access_token || t.error) throw new Error("O TikTok recusou o código.");
    const me = await call<{
      data?: { user?: { open_id?: string; username?: string; display_name?: string; follower_count?: number } };
      error?: { code?: string };
    }>(`${c.api}/v2/user/info/?fields=open_id,username,display_name,follower_count`, { headers: { Authorization: `Bearer ${t.access_token}` } });
    const u = me.data?.user;
    if (!u?.open_id || (me.error?.code && me.error.code !== "ok")) throw new Error("O TikTok não devolveu a conta.");
    return {
      providerUserId: u.open_id,
      username: u.username || u.display_name || "TikTok",
      followers: Math.max(0, Math.floor(Number(u.follower_count) || 0)),
      token: t.access_token,
      expiresAt: t.expires_in ? new Date(Date.now() + t.expires_in * 1000) : null,
    };
  }
  const c = youtube();
  if (!c) throw off();
  const t = await call<{ access_token?: string; expires_in?: number }>(
    c.token,
    form({ client_id: c.id, client_secret: c.secret, code, grant_type: "authorization_code", redirect_uri: redirectUri }),
  );
  if (!t.access_token) throw new Error("O Google recusou o código.");
  const ch = await call<{
    items?: { id: string; snippet?: { title?: string; customUrl?: string }; statistics?: { subscriberCount?: string; hiddenSubscriberCount?: boolean } }[];
  }>(`${c.api}/channels?part=snippet,statistics&mine=true`, { headers: { Authorization: `Bearer ${t.access_token}` } });
  const it = ch.items?.[0];
  if (!it) throw new ApiError(409, "Não encontrámos um canal de YouTube nesta conta Google.");
  return {
    providerUserId: it.id,
    username: (it.snippet?.customUrl || it.snippet?.title || "YouTube").replace(/^@/, ""),
    followers: it.statistics?.hiddenSubscriberCount ? 0 : Math.max(0, Math.floor(Number(it.statistics?.subscriberCount) || 0)),
    token: t.access_token,
    expiresAt: t.expires_in ? new Date(Date.now() + t.expires_in * 1000) : null,
  };
}
