import { ApiError, brandRoute } from "@/lib/brand";
import { text } from "@/lib/clean";
import { takeLimit } from "@/lib/limits";
import { readSite, SiteError } from "@/lib/site-reader";

/**
 * Lê o site ou a página da app que a marca cola no onboarding: { url, kind: "site" | "app" }.
 * Devolve nome, descrição, nichos prováveis e o logótipo. Só lê; não guarda nada.
 */
export const POST = brandRoute({ body: true, noCompany: true }, async ({ account, body }) => {
  const wait = await takeLimit([{ key: `site:${account.accountId}`, max: 20, windowMs: 10 * 60_000 }]);
  if (wait > 0) throw new ApiError(429, "Já leste muitos sites. Tenta daqui a pouco.");
  try {
    return await readSite(text(body.url, 500), body.kind === "app" ? "app" : "site");
  } catch (e) {
    if (e instanceof SiteError) throw new ApiError(422, e.message);
    console.error("[Nuvi] Ler site:", e instanceof Error ? e.message : e);
    throw new ApiError(422, "Não conseguimos ler esse site. Podes preencher à mão.");
  }
});
