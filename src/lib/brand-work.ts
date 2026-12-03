import { ApiError, idsOf, notFound } from "./brand";
import { asObj, text } from "./clean";
import { query, transaction } from "./db";
import { notifyCreator } from "./notify";

// Candidatos, pedidos e entregas: o que os criadores enviam e a marca decide.
// Todas as consultas passam pela campanha para confirmar que é desta empresa.

const PERSON = `json_build_object('name', cr.name, 'handle', cr.handle, 'avatar', cr.avatar)`;
const CAMPAIGN = `json_build_object('id', ca.key, 'name', ca.form ->> 'name')`;
const FROM = `join nuvi.campaigns ca on ca.id = w.campaign_id join nuvi.creators cr on cr.id = w.creator_id
  where ca.company_id = $1 order by w.created_at desc limit 500`;

export const listApplicants = async (companyId: string) =>
  (
    await query(
      `select w.id, ${PERSON} as creator, ${CAMPAIGN} as campaign, w.created_at as "appliedAt", cr.location,
         cr.platforms, w.fit, w.status, w.samples,
         case when cr.created_at > now() - interval '30 days' then cr.created_at end as "newSince"
       from nuvi.applications w ${FROM}`,
      [companyId],
    )
  ).rows;

export const listRequests = async (companyId: string) =>
  (
    await query(
      `select w.id, ${PERSON} as creator, ${CAMPAIGN} as campaign, coalesce(ca.form ->> 'brand', '') as brand,
         w.created_at as "requestedAt", w.status, w.item
       from nuvi.creator_requests w ${FROM}`,
      [companyId],
    )
  ).rows;

export const listSubmissions = async (companyId: string, accountId: string) =>
  (
    await query(
      `select w.id, w.title, ${PERSON} as creator, ${CAMPAIGN} as campaign, w.created_at as "submittedAt", w.status,
         w.post_url as "postUrl", w.post_platform as "postPlatform", w.rating,
         (select json_agg(json_build_object('id', v.id, 'src', v.src, 'poster', v.poster) order by v.created_at, v.id)
            from nuvi.submission_versions v where v.submission_id = w.id) as versions,
         coalesce((select json_agg(json_build_object(
              'id', c.id, 'versionId', c.version_id, 'mine', c.author_id = $2,
              'author', case when c.author_id = $2 then 'Tu' else cr.name end,
              'time', c.second, 'text', c.body, 'createdAt', c.created_at, 'resolved', c.resolved) order by c.created_at)
            from nuvi.submission_comments c where c.submission_id = w.id), '[]') as comments
       from nuvi.submissions w ${FROM}`,
      [companyId, accountId],
    )
  ).rows // Uma entrega sem vídeo ainda não está pronta para rever.
    .filter((s) => s.versions);

const WORK = {
  applicants: { table: "applications", allowed: ["pendente", "aceite", "recusado"] },
  requests: { table: "creator_requests", allowed: ["pendente", "criador", "aprovado", "recusado"] },
  submissions: { table: "submissions", allowed: ["rever", "criador", "aprovada", "recusada"] },
} as const;

interface Decided {
  id: string;
  creator_id: string;
  campaign_id: string;
  company_id: string;
  campaign: string;
  brand: string;
  form: Record<string, unknown>;
  title: string | null;
}

/** Quanto a marca paga por este vídeo aprovado, segundo a campanha. 0 = nada automático. */
function payFor(form: Record<string, unknown>, firstOfCreator: boolean): number {
  const n = (v: unknown) => (typeof v === "number" && Number.isFinite(v) && v > 0 ? Math.round(v) : 0);
  const model = form.payModel;
  if (model === "fixo") return firstOfCreator ? n(form.payPerCreator) : 0;
  if (model === "video" || model === "misto") return n(form.payPerVideo);
  return 0;
}

/** Decide um ou vários. Ou muda todos, ou nenhum: basta um não ser desta empresa para recusar. */
export async function decide(kind: keyof typeof WORK, companyId: string, body: Record<string, unknown>) {
  const { table, allowed } = WORK[kind];
  const ids = idsOf(body.ids);
  const status = allowed.find((s) => s === body.status);
  if (!status) throw new ApiError(400, "Escolhe uma decisão válida.");
  // `table` vem da lista acima, nunca do pedido. Um pedido que espera pelo criador só muda do lado dele.
  const waiting = kind === "requests" ? "and w.status <> 'criador'" : "";
  // Quanto cada vídeo aprovado paga, para o e-mail ao criador.
  const amounts = new Map<string, number>();
  const rows = await transaction(async (q) => {
    const { rows } = await q<Decided>(
      `with mine as (
         select w.id from nuvi.${table} w join nuvi.campaigns ca on ca.id = w.campaign_id
         where ca.company_id = $1 and w.id = any($2::uuid[]) ${waiting}
         for update of w
       ), changed as (
         update nuvi.${table} w
         set status = $3, decided_at = case when $3 in ('pendente', 'rever') then null else now() end
         from mine where w.id = mine.id and (select count(*) from mine) = $4
         returning w.id, w.creator_id, w.campaign_id
       )
       select c.id, c.creator_id, c.campaign_id, ca.company_id, coalesce(ca.form ->> 'name', '') as campaign,
         coalesce(nullif(ca.form ->> 'brand', ''), co.name) as brand, ca.form,
         ${kind === "submissions" ? "s.title" : "null"} as title
       from changed c join nuvi.campaigns ca on ca.id = c.campaign_id join nuvi.companies co on co.id = ca.company_id
       ${kind === "submissions" ? "join nuvi.submissions s on s.id = c.id" : ""}`,
      [companyId, ids, status, ids.length],
    );
    if (rows.length !== ids.length) throw notFound();

    if (kind === "submissions") {
      for (const r of rows) {
        if (status === "aprovada") {
          amounts.set(r.id, 0);
          // Um pagamento por vídeo aprovado, uma só vez.
          const first = await q<{ n: number }>(
            `select count(*)::int as n from nuvi.payouts p join nuvi.submissions s on s.id = p.submission_id
             where s.campaign_id = $1 and p.creator_id = $2 and not p.bonus`,
            [r.campaign_id, r.creator_id],
          );
          const amount = payFor(asObj(r.form), first.rows[0].n === 0);
          amounts.set(r.id, amount);
          if (amount > 0) {
            await q(
              `insert into nuvi.payouts (company_id, creator_id, submission_id, amount_kz, due_at)
               values ($1, $2, $3, $4, now() + interval '7 days') on conflict do nothing`,
              [companyId, r.creator_id, r.id, amount],
            );
          }
        } else {
          // Voltou atrás: um pagamento ainda por fazer deixa de ser devido.
          await q("delete from nuvi.payouts where submission_id = $1 and status = 'pendente' and not bonus", [r.id]);
        }
      }
    }
    return rows;
  });

  // Avisos ao criador, depois de a decisão estar gravada.
  for (const r of rows) {
    const campaign = text(r.campaign, 120) || "a campanha";
    const brand = text(r.brand, 80) || "A marca";
    const n = noticeFor(kind, status, r, campaign, brand, amounts.get(r.id) ?? 0);
    if (n) void notifyCreator(r.creator_id, n);
  }
}

function noticeFor(kind: keyof typeof WORK, status: string, r: Decided, campaign: string, brand: string, amount: number) {
  const title = text(r.title, 80) || "o teu vídeo";
  const facts = [
    { label: "Campanha", value: campaign },
    { label: "Marca", value: brand },
  ];
  if (kind === "applicants") {
    if (status === "aceite")
      return {
        title: "Foste aceite!",
        body: `${brand} aceitou-te em ${campaign}. Já podes entregar o teu vídeo.`,
        tag: "Candidatura",
        href: `/criador/campanhas/${r.campaign_id}`,
        facts,
      };
    if (status === "recusado")
      return {
        title: "Candidatura não selecionada",
        body: `${brand} escolheu outros criadores para ${campaign}. Há mais campanhas em Explorar.`,
        tag: "Candidatura",
        href: "/criador/explorar",
      };
  }
  if (kind === "submissions") {
    const href = `/criador/campanhas/${r.campaign_id}`;
    if (status === "aprovada")
      return {
        title: "Vídeo aprovado",
        body: `${brand} aprovou ${title} em ${campaign}. Publica-o e cola o link do post.`,
        tag: "Entrega",
        href,
        facts: [
          { label: "Vídeo", value: title },
          ...facts,
          ...(amount > 0 ? [{ label: "Valor", value: `${amount.toLocaleString("pt-PT")} Kz` }] : []),
        ],
      };
    if (status === "criador")
      return {
        title: "A marca pediu alterações",
        body: `${brand} deixou comentários em ${title}. Vê o que mudar e envia a nova versão.`,
        tag: "Entrega",
        href,
      };
    if (status === "recusada") return { title: "Vídeo não aprovado", body: `${brand} não aprovou ${title} em ${campaign}.`, tag: "Entrega", href };
  }
  if (kind === "requests") {
    const href = `/criador/campanhas/${r.campaign_id}`;
    if (status === "aprovado") return { title: "Pedido aprovado", body: `${brand} aprovou o teu pedido em ${campaign}.`, tag: "Pedido", href };
    if (status === "recusado") return { title: "Pedido recusado", body: `${brand} não aprovou o teu pedido em ${campaign}.`, tag: "Pedido", href };
    if (status === "criador")
      return { title: "Pedido devolvido", body: `${brand} pede-te para rever o teu pedido em ${campaign}.`, tag: "Pedido", href };
  }
  return null;
}
