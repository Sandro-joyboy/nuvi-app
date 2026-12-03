import "server-only";
import { query } from "./db";
import { sendEventEmail, type EmailFact } from "./email";

// Avisos dentro da Nuvi (o sino) e por e-mail, para marcas e criadores. Nunca falham o pedido
// que os origina: um aviso que não sai fica só nos registos do servidor.

export interface Notice {
  title: string;
  body: string;
  /** Etiqueta curta: "Candidatura", "Entrega", "Mensagem", "Pagamento"… */
  tag: string;
  /** Página da Nuvi para onde o aviso leva. */
  href?: string;
  /** Só para o e-mail: factos curtos (valor, campanha, marca). */
  facts?: EmailFact[];
}

/** Endereço do site para os e-mails. Sem APP_URL (desenvolvimento), usa o endereço local. */
export const appUrl = () => (process.env.APP_URL?.trim() || "http://localhost:3000").replace(/\/+$/, "");

const log = (what: string) => (error: unknown) => console.error(`[Nuvi] ${what} falhou:`, error instanceof Error ? error.message : error);

/** Aviso no sino do criador e, se ele quiser, por e-mail. */
export async function notifyCreator(accountId: string, n: Notice, email = true) {
  await query("insert into nuvi.notifications (account_id, title, body, tag, href) values ($1, $2, $3, $4, $5)", [
    accountId,
    n.title,
    n.body,
    n.tag,
    n.href ?? null,
  ]).catch(log("Aviso ao criador"));
  if (!email) return;
  const { rows } = await query<{ email: string; alerts: boolean }>(
    "select a.email, c.email_alerts as alerts from nuvi.accounts a join nuvi.creators c on c.id = a.id where a.id = $1",
    [accountId],
  ).catch(() => ({ rows: [] as { email: string; alerts: boolean }[] }));
  const to = rows[0];
  if (!to?.alerts) return;
  void sendEventEmail({
    email: to.email,
    title: n.title,
    lead: n.body,
    cta: "Abrir a Nuvi",
    url: `${appUrl()}${n.href ?? "/criador"}`,
    tag: n.tag,
    facts: n.facts,
  }).catch(log("E-mail ao criador"));
}

/** Que preferência da marca (Definições → Notificações) controla cada etiqueta. */
const PREF_OF: Record<string, string> = {
  Mensagem: "messages",
  Candidatura: "applicants",
  Pedido: "applicants",
  Entrega: "videoReview",
  Publicação: "videoReview",
  Pagamento: "payoutReceipts",
};

/** A marca quer este aviso neste canal? Sem preferências guardadas, sim. */
function wants(settings: unknown, channel: "email" | "app", tag: string) {
  // Decisões da equipa da Nuvi (campanha escondida, disputa decidida) chegam sempre.
  if (tag === "Nuvi") return true;
  const prefs = (settings as { notifications?: Record<string, Record<string, unknown>> } | null)?.notifications?.[channel];
  if (!prefs) return true;
  if (prefs.all === false) return false;
  const key = PREF_OF[tag];
  return !key || prefs[key] !== false;
}

/** Aviso no sino da marca e por e-mail à conta da empresa, como ela escolheu nas Definições. */
export async function notifyCompany(companyId: string, n: Notice, email = true) {
  const { rows } = await query<{ email: string; settings: unknown }>(
    "select a.email, co.settings from nuvi.companies co join nuvi.accounts a on a.id = co.account_id where co.id = $1",
    [companyId],
  ).catch(() => ({ rows: [] as { email: string; settings: unknown }[] }));
  const to = rows[0];
  if (!to || wants(to.settings, "app", n.tag)) {
    await query("insert into nuvi.notifications (company_id, title, body, tag, href) values ($1, $2, $3, $4, $5)", [
      companyId,
      n.title,
      n.body,
      n.tag,
      n.href ?? null,
    ]).catch(log("Aviso à marca"));
  }
  if (!email || !to || !wants(to.settings, "email", n.tag)) return;
  void sendEventEmail({
    email: to.email,
    title: n.title,
    lead: n.body,
    cta: "Abrir o painel",
    url: `${appUrl()}${n.href ?? "/painel"}`,
    tag: n.tag,
    facts: n.facts,
  }).catch(log("E-mail à marca"));
}

/** Linha na atividade do Início da marca. */
export const activity = (companyId: string, kind: "publicacao" | "candidato" | "pedido" | "entrega" | "pagamento", title: string, detail = "") =>
  query("insert into nuvi.activities (company_id, kind, title, detail) values ($1, $2, $3, $4)", [companyId, kind, title, detail]).catch(
    log("Atividade"),
  );
