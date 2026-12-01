import { brandRoute, notFound } from "@/lib/brand";
import { cleanDraft, cleanOnboarding, cleanSettings } from "@/lib/clean";
import { query } from "@/lib/db";

type P = { company: string; kind: string };

const DOCS = { settings: cleanSettings, onboarding: cleanOnboarding, draft: cleanDraft };

/** O nome da coluna vem sempre desta lista, nunca do pedido. */
function columnOf(kind: string): keyof typeof DOCS {
  if (!Object.hasOwn(DOCS, kind)) throw notFound();
  return kind as keyof typeof DOCS;
}

/** Guarda as definições, as respostas do primeiro acesso ou o rascunho. */
export const PUT = brandRoute<P>({ body: true }, async ({ companyId, params, body, ifAbsent }) => {
  const column = columnOf(params.kind);
  // O nome da empresa acompanha as definições, para a lista de empresas noutros dispositivos.
  await query(
    `update nuvi.companies
     set ${column} = $2::jsonb, name = coalesce(nullif($2::jsonb ->> 'companyName', ''), name)
     where id = $1 and (not $3 or ${column} is null)`,
    [companyId, JSON.stringify(DOCS[column](body)), ifAbsent]
  );
});

export const DELETE = brandRoute<P>({}, async ({ companyId, params }) => {
  await query(`update nuvi.companies set ${columnOf(params.kind)} = null where id = $1`, [companyId]);
});
