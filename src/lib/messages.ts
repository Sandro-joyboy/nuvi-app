import "server-only";
import crypto from "crypto";
import { ApiError, isUuid, notFound } from "./brand";
import { text } from "./clean";
import { query, transaction } from "./db";
import { notifyCompany, notifyCreator } from "./notify";

// Mensagens do lado do criador. A tabela é a mesma da marca (nuvi.conversations/messages):
// a marca vê a conversa pela chave dela, o criador pelo id. Cada lado tem a sua hora de leitura.

export interface CreatorConversation {
  id: string;
  brand: { name: string; logo: string | null };
  campaign: { id: string; name: string } | null;
  last: { body: string; mine: boolean; at: string } | null;
  unread: number;
  updatedAt: string;
}

export interface CreatorMessage {
  id: string;
  body: string;
  mine: boolean;
  at: string;
}

const MAX_MESSAGE = 5000;

export async function listConversations(accountId: string): Promise<CreatorConversation[]> {
  const { rows } = await query<CreatorConversation>(
    `select c.id,
       json_build_object('name', co.name, 'logo', co.settings -> 'companyLogo') as brand,
       case when ca.id is null then null else json_build_object('id', ca.id, 'name', ca.form ->> 'name') end as campaign,
       (select json_build_object('body', m.body, 'mine', m.sender = 'criador', 'at', m.created_at)
          from nuvi.messages m where m.conversation_id = c.id order by m.created_at desc, m.key desc limit 1) as last,
       (select count(*)::int from nuvi.messages u
          where u.conversation_id = c.id and u.sender = 'marca' and u.created_at > c.creator_read_at) as unread,
       coalesce((select max(created_at) from nuvi.messages m where m.conversation_id = c.id), c.created_at) as "updatedAt"
     from nuvi.conversations c
     join nuvi.companies co on co.id = c.company_id
     left join nuvi.campaigns ca on ca.id = c.campaign_id
     where c.creator_id = $1 and c.creator_hidden_at is null
     order by "updatedAt" desc limit 200`,
    [accountId],
  );
  return rows.map((r) => ({
    ...r,
    brand: {
      name: text(r.brand.name, 80) || "Marca",
      logo: typeof r.brand.logo === "string" && r.brand.logo.startsWith("data:image/") ? r.brand.logo : null,
    },
    campaign: r.campaign && { id: r.campaign.id, name: text(r.campaign.name, 120) },
    last: r.last && { ...r.last, body: text(r.last.body, 200), at: new Date(r.last.at).toISOString() },
    updatedAt: new Date(r.updatedAt).toISOString(),
  }));
}

/** As mensagens de uma conversa (as 300 mais recentes). Marca como lida até agora. */
export async function getConversation(accountId: string, id: string) {
  if (!isUuid(id)) throw notFound();
  const head = await query<{ id: string; name: string; campaign_id: string | null; campaign: string | null }>(
    `select c.id, co.name, c.campaign_id, ca.form ->> 'name' as campaign
     from nuvi.conversations c join nuvi.companies co on co.id = c.company_id
     left join nuvi.campaigns ca on ca.id = c.campaign_id
     where c.id = $1 and c.creator_id = $2 and c.creator_hidden_at is null`,
    [id, accountId],
  );
  const c = head.rows[0];
  if (!c) throw notFound();
  const [messages] = await Promise.all([
    query<{ id: string; body: string; mine: boolean; at: Date }>(
      `select key as id, body, sender = 'criador' as mine, created_at as at
       from (select * from nuvi.messages where conversation_id = $1 order by created_at desc, key desc limit 300) x
       order by created_at, key`,
      [id],
    ),
    query("update nuvi.conversations set creator_read_at = now() where id = $1", [id]),
  ]);
  return {
    id: c.id,
    brand: { name: text(c.name, 80) || "Marca" },
    campaign: c.campaign_id ? { id: c.campaign_id, name: text(c.campaign, 120) } : null,
    messages: messages.rows.map((m): CreatorMessage => ({ id: m.id, body: m.body, mine: m.mine, at: m.at.toISOString() })),
  };
}

/**
 * Envia uma mensagem. Numa conversa existente (`conversationId`) ou para a marca de uma campanha
 * (`campaignId`) a que o criador se candidatou: só assim uma marca recebe mensagens de criadores.
 */
export async function sendMessage(accountId: string, body: Record<string, unknown>) {
  const message = text(body.body, MAX_MESSAGE);
  if (!message) throw new ApiError(400, "Escreve a mensagem.");
  const conversationId = body.conversationId;
  const campaignId = body.campaignId;

  return transaction(async (q) => {
    let id: string;
    let companyId: string;
    let created = false;
    if (isUuid(conversationId)) {
      const { rows } = await q<{ id: string; company_id: string }>(
        "select id, company_id from nuvi.conversations where id = $1 and creator_id = $2 for update",
        [conversationId, accountId],
      );
      if (!rows[0]) throw notFound();
      ({ id, company_id: companyId } = rows[0]);
      await q("update nuvi.conversations set creator_hidden_at = null where id = $1", [id]);
    } else if (isUuid(campaignId)) {
      const { rows } = await q<{ company_id: string; name: string; handle: string }>(
        `select ca.company_id, cr.name, cr.handle from nuvi.applications a
         join nuvi.campaigns ca on ca.id = a.campaign_id join nuvi.creators cr on cr.id = a.creator_id
         where a.creator_id = $1 and a.campaign_id = $2 and a.status = 'aceite'`,
        [accountId, campaignId],
      );
      const a = rows[0];
      if (!a) throw new ApiError(404, "Só podes falar com marcas das campanhas em que foste aceite.");
      companyId = a.company_id;
      const existing = await q<{ id: string }>("select id from nuvi.conversations where company_id = $1 and creator_id = $2 for update", [
        companyId,
        accountId,
      ]);
      if (existing.rows[0]) {
        id = existing.rows[0].id;
        await q(
          "update nuvi.conversations set creator_hidden_at = null, brand_hidden_at = null, campaign_id = coalesce(campaign_id, $2) where id = $1",
          [id, campaignId],
        );
      } else {
        const made = await q<{ id: string }>(
          `insert into nuvi.conversations (company_id, key, creator_id, campaign_id, name, handle, brand_read_at)
           values ($1, $2, $3, $4, $5, $6, to_timestamp(0)) returning id`,
          [companyId, crypto.randomUUID(), accountId, campaignId, a.name, `@${a.handle}`],
        );
        id = made.rows[0].id;
        created = true;
      }
    } else {
      throw new ApiError(400, "Pedido inválido.");
    }

    const unreadBefore = await q<{ n: number }>(
      `select count(*)::int as n from nuvi.messages m join nuvi.conversations c on c.id = m.conversation_id
       where c.id = $1 and m.sender = 'criador' and m.created_at > c.brand_read_at`,
      [id],
    );
    const key = crypto.randomUUID();
    const { rows } = await q<{ at: Date }>(
      "insert into nuvi.messages (conversation_id, key, sender, body) values ($1, $2, 'criador', $3) returning created_at as at",
      [id, key, message],
    );
    const name = (await q<{ name: string }>("select name from nuvi.creators where id = $1", [accountId])).rows[0]?.name ?? "Um criador";
    // E-mail só quando a marca não tinha nada por ler: uma troca rápida não enche a caixa de entrada.
    void notifyCompany(
      companyId,
      {
        title: "Nova mensagem",
        body: `${text(name, 60)} enviou-te uma mensagem.`,
        tag: "Mensagem",
        href: "/painel/mensagens",
        facts: [{ label: "De", value: text(name, 60) }],
      },
      unreadBefore.rows[0].n === 0,
    );
    return { conversationId: id, created, message: { id: key, body: message, mine: true, at: rows[0].at.toISOString() } as CreatorMessage };
  });
}

/** Tira a conversa da lista do criador. As mensagens ficam, porque também são da marca. */
export async function hideConversation(accountId: string, id: string) {
  if (!isUuid(id)) throw notFound();
  await query("update nuvi.conversations set creator_hidden_at = now() where id = $1 and creator_id = $2", [id, accountId]);
}

/** Mensagens por ler, para o número no menu. */
export async function unreadFor(accountId: string): Promise<number> {
  const { rows } = await query<{ n: number }>(
    `select count(*)::int as n from nuvi.messages m join nuvi.conversations c on c.id = m.conversation_id
     where c.creator_id = $1 and c.creator_hidden_at is null and m.sender = 'marca' and m.created_at > c.creator_read_at`,
    [accountId],
  );
  return rows[0].n;
}

/** Depois de a marca enviar: avisa o criador da conversa, se houver. */
export async function tellCreatorAboutMessage(companyId: string, key: string, hadUnread: boolean) {
  const { rows } = await query<{ id: string; creator_id: string | null; name: string }>(
    "select c.id, c.creator_id, co.name from nuvi.conversations c join nuvi.companies co on co.id = c.company_id where c.company_id = $1 and c.key = $2",
    [companyId, key],
  );
  const c = rows[0];
  if (!c?.creator_id) return;
  await notifyCreator(
    c.creator_id,
    {
      title: "Nova mensagem",
      body: `${text(c.name, 80) || "Uma marca"} enviou-te uma mensagem.`,
      tag: "Mensagem",
      href: `/criador/mensagens/${c.id}`,
      facts: [{ label: "De", value: text(c.name, 80) || "Uma marca" }],
    },
    !hadUnread,
  );
}
