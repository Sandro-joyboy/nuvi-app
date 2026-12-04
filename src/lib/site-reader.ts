import "server-only";
import dns from "node:dns/promises";
import http from "node:http";
import https from "node:https";
import net from "node:net";
import zlib from "node:zlib";
import { NICHES, type NicheId } from "./creator-model";

// Lê o site (ou a página da app na loja) que a marca cola no onboarding: nome, descrição, logótipo
// e nichos prováveis. Pedidos para fora a partir de um endereço escrito por alguém: à prova de SSRF.
// - Só http/https, portas 80/443, sem utilizador:senha no endereço.
// - Cada nome é resolvido e TODOS os IPs têm de ser públicos (nada de 127.x, 10.x, 169.254.x, ::1…);
//   a ligação usa o IP verificado (um DNS que muda a meio não engana).
// - Redireções verificadas uma a uma (máx. 4), tempo e tamanho limitados.

const BLOCK = new net.BlockList();
for (const [a, p] of [
  ["0.0.0.0", 8],
  ["10.0.0.0", 8],
  ["100.64.0.0", 10],
  ["127.0.0.0", 8],
  ["169.254.0.0", 16],
  ["172.16.0.0", 12],
  ["192.0.0.0", 24],
  ["192.0.2.0", 24],
  ["192.88.99.0", 24],
  ["192.168.0.0", 16],
  ["198.18.0.0", 15],
  ["198.51.100.0", 24],
  ["203.0.113.0", 24],
  ["224.0.0.0", 4],
  ["240.0.0.0", 4],
] as const)
  BLOCK.addSubnet(a, p, "ipv4");
for (const [a, p] of [
  // Sem ::ffff:0:0/96 aqui: no Node essa regra apanha também todos os IPv4. Os IPv4 dentro de IPv6 vão abaixo.
  ["::", 128],
  ["::1", 128],
  ["64:ff9b::", 96],
  ["100::", 64],
  ["2001::", 23],
  ["2001:db8::", 32],
  ["fc00::", 7],
  ["fe80::", 10],
  ["ff00::", 8],
] as const)
  BLOCK.addSubnet(a, p, "ipv6");

const publicIp = (ip: string) => {
  const v = net.isIP(ip);
  if (!v) return false;
  if (v === 4) return !BLOCK.check(ip, "ipv4");
  // IPv4 dentro de IPv6 (::ffff:10.0.0.1 ou ::ffff:a00:1): verifica a parte IPv4; forma estranha, recusa.
  const low = ip.toLowerCase();
  if (low.startsWith("::ffff:") || low.startsWith("0:0:0:0:0:ffff:")) {
    const tail = low.slice(low.lastIndexOf("ffff:") + 5);
    const dotted = /^\d+\.\d+\.\d+\.\d+$/.test(tail)
      ? tail
      : /^([0-9a-f]{1,4}):([0-9a-f]{1,4})$/.test(tail)
        ? (([a, b]) => [a >> 8, a & 255, b >> 8, b & 255].join("."))(tail.split(":").map((x) => parseInt(x, 16)))
        : null;
    return dotted !== null && net.isIP(dotted) === 4 && !BLOCK.check(dotted, "ipv4");
  }
  return !BLOCK.check(ip, "ipv6");
};

export class SiteError extends Error {}

/** Certificado com a cadeia incompleta: os browsers compensam, o Node não (e não se desliga a verificação). */
const CHAIN_ERRORS = new Set([
  "UNABLE_TO_VERIFY_LEAF_SIGNATURE",
  "UNABLE_TO_GET_ISSUER_CERT_LOCALLY",
  "UNABLE_TO_GET_ISSUER_CERT",
  "CERT_HAS_EXPIRED",
  "DEPTH_ZERO_SELF_SIGNED_CERT",
  "SELF_SIGNED_CERT_IN_CHAIN",
]);

/** Endereço que a pessoa escreveu → URL http(s) normalizado, ou erro claro. */
export function normalizeUrl(input: string): URL {
  const raw = input.trim();
  if (!raw || raw.length > 500) throw new SiteError("Escreve o endereço do teu site, ex.: minhamarca.ao");
  let u: URL;
  try {
    u = new URL(/^https?:\/\//i.test(raw) ? raw : `https://${raw}`);
  } catch {
    throw new SiteError("Esse endereço não parece válido. Ex.: minhamarca.ao");
  }
  if (u.protocol !== "https:" && u.protocol !== "http:") throw new SiteError("Só endereços http ou https.");
  if (u.username || u.password) throw new SiteError("Esse endereço não parece válido.");
  if (u.port && u.port !== "80" && u.port !== "443") throw new SiteError("Esse endereço não parece válido.");
  const host = u.hostname.replace(/^\[|\]$/g, "");
  if (net.isIP(host) ? !publicIp(host) : !/^([a-z0-9-]+\.)+[a-z]{2,}$/i.test(host) || /\.(local|internal|localhost|lan|home|corp)$/i.test(host))
    throw new SiteError("Esse endereço não parece um site público.");
  u.hash = "";
  return u;
}

async function vettedAddress(host: string): Promise<{ address: string; family: number }> {
  const bare = host.replace(/^\[|\]$/g, "");
  if (net.isIP(bare)) {
    if (!publicIp(bare)) throw new SiteError("Esse endereço não parece um site público.");
    return { address: bare, family: net.isIP(bare) };
  }
  let all: { address: string; family: number }[];
  try {
    all = await dns.lookup(bare, { all: true, verbatim: true });
  } catch {
    throw new SiteError("Não encontrámos esse site. Confirma o endereço.");
  }
  if (!all.length || all.some((a) => !publicIp(a.address))) throw new SiteError("Esse endereço não parece um site público.");
  // IPv4 primeiro: muitas redes ainda não chegam a IPv6.
  return all.find((a) => a.family === 4) ?? all[0];
}

interface Got {
  url: URL;
  type: string;
  body: Buffer;
}

function once(
  url: URL,
  ip: { address: string; family: number },
  maxBytes: number,
  signal: AbortSignal,
): Promise<{ status: number; location?: string; type: string; body: Buffer }> {
  return new Promise((resolve, reject) => {
    const lib = url.protocol === "https:" ? https : http;
    const req = lib.request(
      url,
      {
        method: "GET",
        signal,
        headers: {
          "User-Agent": "Mozilla/5.0 (compatible; NuviBot/1.0; +https://nuvi-use.vercel.app)",
          Accept: "text/html,application/xhtml+xml,image/*;q=0.9,*/*;q=0.5",
          "Accept-Encoding": "gzip, deflate, br",
          "Accept-Language": "pt-PT,pt;q=0.9,en;q=0.6",
        },
        // Liga-se sempre ao IP já verificado.
        lookup: ((_h: string, opts: { all?: boolean }, cb: (...a: unknown[]) => void) =>
          opts?.all ? cb(null, [ip]) : cb(null, ip.address, ip.family)) as unknown as typeof dns.lookup,
      } as https.RequestOptions,
      (res) => {
        const status = res.statusCode ?? 0;
        if (status >= 300 && status < 400 && res.headers.location) {
          res.resume();
          return resolve({ status, location: res.headers.location, type: "", body: Buffer.alloc(0) });
        }
        const chunks: Buffer[] = [];
        let size = 0;
        res.on("data", (c: Buffer) => {
          size += c.length;
          if (size > maxBytes) {
            req.destroy();
            reject(new SiteError("O site é grande demais para ler."));
          } else chunks.push(c);
        });
        res.on("end", () => {
          try {
            let body = Buffer.concat(chunks);
            const enc = String(res.headers["content-encoding"] ?? "").toLowerCase();
            const lim = { maxOutputLength: maxBytes * 4 };
            if (enc === "gzip") body = zlib.gunzipSync(body, lim);
            else if (enc === "deflate") body = zlib.inflateSync(body, lim);
            else if (enc === "br") body = zlib.brotliDecompressSync(body, lim);
            resolve({ status, type: String(res.headers["content-type"] ?? "").toLowerCase(), body });
          } catch {
            reject(new SiteError("Não conseguimos ler o site."));
          }
        });
        res.on("error", reject);
      },
    );
    req.on("error", (e: NodeJS.ErrnoException) =>
      reject(
        e instanceof SiteError
          ? e
          : new SiteError(
              CHAIN_ERRORS.has(e.code ?? "")
                ? "O certificado de segurança desse site tem um problema, por isso não o lemos. Preenche à mão."
                : "Não conseguimos abrir o site.",
            ),
      ),
    );
    req.end();
  });
}

/** GET seguro: verifica cada salto, segue até 4 redireções. */
async function safeGet(start: URL, maxBytes: number, signal: AbortSignal): Promise<Got> {
  let url = start;
  for (let hop = 0; hop < 5; hop++) {
    const ip = await vettedAddress(url.hostname);
    const r = await once(url, ip, maxBytes, signal);
    if (r.location) {
      url = normalizeUrl(new URL(r.location, url).toString());
      continue;
    }
    if (r.status < 200 || r.status >= 300) throw new SiteError(`O site respondeu com erro (${r.status}).`);
    return { url, type: r.type, body: r.body };
  }
  throw new SiteError("O site redireciona demasiadas vezes.");
}

/* ---------------- Ler o HTML ---------------- */

const ENT: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ", "#39": "'" };
const decode = (s: string) =>
  s
    .replace(/&(#x[0-9a-f]+|#\d+|[a-z]+|#39);/gi, (m, e: string) => {
      const k = e.toLowerCase();
      if (k.startsWith("#x")) return String.fromCodePoint(parseInt(k.slice(2), 16) || 32);
      if (k.startsWith("#")) return String.fromCodePoint(parseInt(k.slice(1), 10) || 32);
      return ENT[k] ?? m;
    })
    .replace(/\s+/g, " ")
    .trim();

const attrs = (tag: string) => {
  const out: Record<string, string> = {};
  for (const m of tag.matchAll(/([a-z:_-]+)\s*=\s*("([^"]*)"|'([^']*)'|([^\s>]+))/gi)) out[m[1].toLowerCase()] = m[3] ?? m[4] ?? m[5] ?? "";
  return out;
};

function textOf(buf: Buffer, type: string): string {
  const head = buf.subarray(0, 4096).toString("latin1");
  const charset = /charset=["']?([\w-]+)/i.exec(type)?.[1] ?? /<meta[^>]+charset=["']?([\w-]+)/i.exec(head)?.[1] ?? "utf-8";
  try {
    return new TextDecoder(charset).decode(buf);
  } catch {
    return buf.toString("utf8");
  }
}

/** Palavras que apontam para cada nicho (em português e inglês). */
const HINTS: Partial<Record<NicheId, RegExp>> = {
  financas:
    /\b(banco|banc[aá]ri|finan|pagament|fatura|factura|invoice|contabil|cr[eé]dito|seguro|investiment|neg[oó]cio|empresa|pme|business|payment|fintech|wallet|carteira|kwanza)/i,
  tecnologia:
    /\b(software|app|aplica[cç]|plataforma|tecnolog|digital|online|internet|saas|cloud|telecom|telem[oó]vel|smartphone|computador|e-?commerce|loja online)/i,
  moda: /\b(moda|roupa|vestu[aá]rio|cal[cç]ado|sapat|beleza|cosm[eé]tic|maquilh|cabelo|perfume|skin ?care|fashion|beauty|boutique|acess[oó]rio)/i,
  comida:
    /\b(comida|restaurante|bebida|caf[eé]|pastelaria|padaria|delivery|entrega de comida|food|drink|cerveja|sumo|supermercado|mercearia|receita|cozinha|takeaway)/i,
  saude: /\b(sa[uú]de|cl[ií]nica|hospital|farm[aá]cia|m[eé]dic|gin[aá]sio|fitness|desporto|sport|treino|nutri|bem-estar|wellness)/i,
  educacao: /\b(escola|educa[cç]|curso|forma[cç]|universidade|ensino|aprender|learn|academy|academia|explica[cç])/i,
  viagens: /\b(viage|turismo|hotel|resort|voo|companhia a[eé]rea|travel|tour|alojamento|lodge)/i,
  entretenimento: /\b(entretenimento|cinema|filme|s[eé]rie|jogo|gaming|game|evento|festa|bilhete|streaming|show)/i,
  musica: /\b(m[uú]sica|music|dan[cç]a|kizomba|semba|kuduro|concerto|artista|est[uú]dio)/i,
  familia: /\b(casa|lar|fam[ií]lia|beb[eé]|crian[cç]a|m[oó]veis|decora[cç]|imobili|limpeza|electrodom[eé]stic|home)/i,
  foto: /\b(fotograf|v[ií]deo|c[aâ]mara|camera|produ[cç][aã]o audiovisual|film-?maker)/i,
  social: /\b(comunica[cç]|rede social|marketing|publicidade|ag[eê]ncia|m[eé]dia|media|not[ií]cia|jornal|r[aá]dio|televis)/i,
  estilo: /\b(estilo de vida|lifestyle|luxo|joia|j[oó]ia|rel[oó]gio|carro|autom[oó]v)/i,
};

export function guessNiches(text: string): NicheId[] {
  const scored = (Object.entries(HINTS) as [NicheId, RegExp][])
    .map(([id, re]) => [id, (text.match(new RegExp(re.source, "gi")) ?? []).length] as const)
    .filter(([, n]) => n > 0)
    .sort((a, b) => b[1] - a[1])
    .map(([id]) => id);
  return scored.slice(0, 3).filter((id) => NICHES.some((n) => n.id === id));
}

const STORE_SUFFIX =
  /\s*[-–—|·]\s*(apps on google play|aplica[cç][oõ]es no google play|apps no google play|google play)$|\s+(on|na) (the )?app store$/i;

export interface SiteFacts {
  url: string;
  domain: string;
  kind: "site" | "app";
  name: string;
  description: string;
  niches: NicheId[];
  /** data URL (png/jpeg/webp/gif/svg) do logótipo, para o browser ajustar. */
  logo: string | null;
}

function nameFrom(meta: Record<string, string>, title: string, host: string) {
  // Na loja de apps, o nome é o da app (og:title), não o da loja.
  const store = /(^|\.)(play\.google\.com|apps\.apple\.com)$/.test(host);
  const site = store ? "" : meta["og:site_name"] || meta["application-name"] || meta["apple-mobile-web-app-title"];
  if (site) return site;
  const t = (meta["og:title"] || title).replace(STORE_SUFFIX, "").replace(store ? /^App\s+/ : /^$/, "");
  const first = t.split(/\s+[|–—·:-]\s+/)[0]?.trim();
  if (first && first.length <= 60) return first;
  const base = host.replace(/^www\./, "").split(".")[0];
  return base.charAt(0).toUpperCase() + base.slice(1);
}

const sniff = (b: Buffer): string | null => {
  if (b.length > 8 && b.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return "image/png";
  if (b.length > 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return "image/jpeg";
  if (b.length > 6 && /^GIF8[79]a/.test(b.subarray(0, 6).toString("latin1"))) return "image/gif";
  if (b.length > 12 && b.subarray(0, 4).toString("latin1") === "RIFF" && b.subarray(8, 12).toString("latin1") === "WEBP") return "image/webp";
  const head = b.subarray(0, 512).toString("utf8").trimStart();
  if (/^(<\?xml[^>]*>\s*)?(<!--[\s\S]*?-->\s*)*(<!DOCTYPE svg[^>]*>\s*)?<svg[\s>]/i.test(head)) return "image/svg+xml";
  return null;
};

/** Lê tudo de uma vez: o site, depois o melhor logótipo que encontrar. */
export async function readSite(input: string, kind: "site" | "app"): Promise<SiteFacts> {
  const start = normalizeUrl(input);
  const signal = AbortSignal.timeout(12_000);
  let page: Got;
  try {
    page = await safeGet(start, 1_500_000, signal);
  } catch (e) {
    if (e instanceof SiteError) throw e;
    throw new SiteError("O site demorou demasiado a responder.");
  }
  if (!/html|xml/.test(page.type) && page.type) throw new SiteError("Esse endereço não é uma página de site.");
  const html = textOf(page.body, page.type);
  // Algumas páginas (Google Play) põem as etiquetas a meio de 1 MB de HTML: lê-se tudo (máx. 1,5 MB).
  const head = html;

  const meta: Record<string, string> = {};
  for (const m of head.matchAll(/<meta\b[^>]*>/gi)) {
    const a = attrs(m[0]);
    const k = (a.property || a.name || a.itemprop || "").toLowerCase();
    if (k && a.content && !(k in meta)) meta[k] = decode(a.content).slice(0, 1000);
  }
  const title = decode(/<title[^>]*>([\s\S]*?)<\/title>/i.exec(head)?.[1] ?? "").slice(0, 200);
  const host = page.url.hostname;
  const name = nameFrom(meta, title, host).slice(0, 80);
  const description = (meta["og:description"] || meta.description || meta["twitter:description"] || "").slice(0, 500);

  // Logótipo: ícone da app (apple-touch-icon), o logo do JSON-LD, o maior ícone, e só no fim a imagem de partilha.
  const cands: { url: string; score: number }[] = [];
  const add = (href: string | undefined, score: number) => {
    if (!href || href.startsWith("data:")) return;
    try {
      cands.push({ url: new URL(decode(href), page.url).toString(), score });
    } catch {
      /* endereço partido */
    }
  };
  for (const m of head.matchAll(/<link\b[^>]*>/gi)) {
    const a = attrs(m[0]);
    const rel = (a.rel || "").toLowerCase();
    const size = Math.max(0, ...(a.sizes || "").split(/\s+/).map((s) => parseInt(s, 10) || 0));
    if (/apple-touch-icon/.test(rel)) add(a.href, 300 + size);
    else if (/\bicon\b/.test(rel) && !/mask-icon/.test(rel) && !/\.ico(\?|$)/i.test(a.href || ""))
      add(a.href, 100 + size + (/svg/.test(a.type || a.href || "") ? 150 : 0));
  }
  for (const m of head.matchAll(/<script[^>]+application\/ld\+json[^>]*>([\s\S]*?)<\/script>/gi)) {
    const logo = /"logo"\s*:\s*(?:"([^"]+)"|\{[^}]*?"url"\s*:\s*"([^"]+)")/.exec(m[1]);
    add(logo?.[1] ?? logo?.[2], 350);
  }
  if (kind === "app" || /play\.google\.com|apps\.apple\.com/.test(host)) add(meta["og:image"], 500);
  add(meta["og:image"] || meta["twitter:image"], 50);
  if (!cands.some((c) => c.score >= 300)) add("/apple-touch-icon.png", 200);

  let logo: string | null = null;
  for (const c of cands.sort((a, b) => b.score - a.score).slice(0, 5)) {
    try {
      const img = await safeGet(normalizeUrl(c.url), 2_000_000, signal);
      const t = sniff(img.body);
      if (!t) continue;
      logo = `data:${t};base64,${img.body.toString("base64")}`;
      break;
    } catch {
      /* tenta o próximo */
    }
  }

  const bag = [name, title, description, meta.keywords ?? "", meta["og:title"] ?? ""].join(" ");
  return {
    url: page.url.toString(),
    domain: host.replace(/^www\./, ""),
    kind: /play\.google\.com|apps\.apple\.com/.test(host) ? "app" : kind,
    name,
    description,
    niches: guessNiches(bag),
    logo,
  };
}
