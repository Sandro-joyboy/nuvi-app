import "server-only";
import { cacheLife } from "next/cache";
import { exampleOf, type ExampleVideo } from "@/app/components/campaigns/campaign-model";
import { metaConfig } from "./meta";

// Miniaturas dos vídeos de exemplo das campanhas. O servidor pergunta à rede (oEmbed) qual é a
// imagem do vídeo e devolve só o endereço; o browser carrega-a direto do CDN da rede, que a CSP
// deixa passar (next.config.ts, img-src). Só devolvemos endereços desses CDNs: outro qualquer seria
// bloqueado pela CSP e o cartão ficaria vazio em vez de mostrar a cor da rede.
//
// TikTok e YouTube não pedem chave. O oEmbed do TikTok deixou de trazer a miniatura (dez. 2026):
// quando falta, lemos a capa ("cover") da página pública do vídeo. Pode deixar de funcionar se o
// TikTok mudar a página ou bloquear o servidor; nesse caso o cartão fica com a cor da rede. Instagram e Facebook usam o oEmbed da Meta com o token da app
// (META_APP_ID|META_APP_SECRET), que precisa da funcionalidade "oEmbed Read" aprovada na app.
// Sem isso, esses cartões mostram a cor da rede, como antes.

export interface ExampleThumb {
  url: string;
  /** Endereço https da imagem, num dos CDNs aceites, ou null. */
  thumb: string | null;
  /** Nome da conta, quando a rede o dá. */
  author: string;
}

const THUMB_HOST = /(^|\.)(tiktokcdn\.com|tiktokcdn-us\.com|tiktokcdn-eu\.com|cdninstagram\.com|fbcdn\.net)$|^i\.ytimg\.com$/;
const TIMEOUT = 4000;

function safeThumb(v: unknown): string | null {
  if (typeof v !== "string" || v.length > 2000) return null;
  try {
    const u = new URL(v);
    return u.protocol === "https:" && THUMB_HOST.test(u.hostname) ? u.toString() : null;
  } catch {
    return null;
  }
}

async function getJson(url: string): Promise<Record<string, unknown>> {
  const r = await fetch(url, { signal: AbortSignal.timeout(TIMEOUT), headers: { Accept: "application/json" }, cache: "no-store" });
  if (!r.ok) throw new Error(`oEmbed ${r.status}`);
  const j: unknown = await r.json();
  if (!j || typeof j !== "object") throw new Error("oEmbed vazio");
  return j as Record<string, unknown>;
}

/** Os links curtos do TikTok (vm./vt.) não funcionam no oEmbed: segue o redirecionamento uma vez. */
async function longTikTok(url: string): Promise<string> {
  const r = await fetch(url, { redirect: "manual", signal: AbortSignal.timeout(TIMEOUT), cache: "no-store" });
  const to = r.headers.get("location");
  const e = to ? exampleOf(new URL(to, url).toString()) : null;
  return e?.platform === "tiktok" ? e.url : url;
}

const BROWSER_UA = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130 Safari/537.36";

/** A capa que a página pública do vídeo do TikTok traz nos dados da página. */
async function tiktokPageCover(url: string): Promise<string | null> {
  const r = await fetch(url, { signal: AbortSignal.timeout(TIMEOUT), headers: { "User-Agent": BROWSER_UA, Accept: "text/html", "Accept-Language": "pt-PT,pt;q=0.9,en;q=0.8" }, cache: "no-store" });
  if (!r.ok) return null;
  const html = await r.text();
  const m = /"cover":"(https:[^"]{10,1500})"/.exec(html);
  if (!m) return null;
  try {
    return safeThumb(JSON.parse(`"${m[1]}"`));
  } catch {
    return null;
  }
}

function youtubeId(url: string): string | null {
  const u = new URL(url);
  if (u.hostname === "youtu.be") return u.pathname.split("/")[1] || null;
  const [first, second] = u.pathname.split("/").filter(Boolean);
  if (first === "watch") return u.searchParams.get("v");
  if (first === "shorts" || first === "live" || first === "embed") return second ?? null;
  return null;
}

/** Pergunta à rede. Atira um erro quando falha, para a falha não ficar guardada na cache. */
async function lookup(e: ExampleVideo): Promise<{ thumb: string | null; author: string }> {
  "use cache";
  // Os endereços assinados do TikTok expiram: nunca guardar mais de umas horas.
  cacheLife({ stale: 300, revalidate: 1800, expire: 6 * 3600 });

  const author = (j: Record<string, unknown>) => (typeof j.author_name === "string" ? j.author_name.slice(0, 80) : "");

  if (e.platform === "youtube") {
    const id = youtubeId(e.url);
    const fallback = id && /^[\w-]{6,20}$/.test(id) ? `https://i.ytimg.com/vi/${id}/hqdefault.jpg` : null;
    try {
      const j = await getJson(`https://www.youtube.com/oembed?format=json&url=${encodeURIComponent(e.url)}`);
      return { thumb: safeThumb(j.thumbnail_url) ?? fallback, author: author(j) };
    } catch {
      if (fallback) return { thumb: fallback, author: "" };
      throw new Error("YouTube sem miniatura");
    }
  }

  if (e.platform === "tiktok") {
    const url = /^https:\/\/(vm|vt)\.tiktok\.com\//.test(e.url) ? await longTikTok(e.url) : e.url;
    const j = await getJson(`https://www.tiktok.com/oembed?url=${encodeURIComponent(url)}`).catch(() => ({}) as Record<string, unknown>);
    const unique = typeof j.author_unique_id === "string" ? `@${j.author_unique_id.slice(0, 60)}` : "";
    const thumb = safeThumb(j.thumbnail_url) ?? (await tiktokPageCover(url));
    if (!thumb) throw new Error("TikTok sem miniatura");
    return { thumb, author: unique || author(j) };
  }

  const meta = metaConfig();
  if (!meta) throw new Error("Meta por configurar");
  const endpoint = e.platform === "instagram" ? "instagram_oembed" : "oembed_video";
  const token = `${meta.appId}|${meta.appSecret}`;
  const j = await getJson(`${meta.graph}/${endpoint}?url=${encodeURIComponent(e.url)}&fields=thumbnail_url,author_name&access_token=${encodeURIComponent(token)}`);
  return { thumb: safeThumb(j.thumbnail_url), author: author(j) };
}

/** As miniaturas de todos os exemplos, em paralelo. Um que falhe fica sem imagem; os outros não esperam por ele. */
export async function exampleThumbs(items: ExampleVideo[]): Promise<ExampleThumb[]> {
  return Promise.all(
    items.map(async (e) => {
      try {
        return { url: e.url, ...(await lookup(e)) };
      } catch {
        return { url: e.url, thumb: null, author: "" };
      }
    }),
  );
}
