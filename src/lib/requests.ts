import "server-only";
import { PLATFORMS } from "@/app/components/campaigns/campaign-model";
import { ApiError, isUuid, notFound } from "./brand";
import { asObj, text } from "./clean";
import { query } from "./db";
import { activity, notifyCompany } from "./notify";

// Pedidos do criador à marca, numa campanha aceite: publicar com uma conta da marca ("conta")
// ou receber uma amostra do produto ("amostra"). A marca aprova, recusa ou devolve ("criador").

export type RequestItem = { kind: "conta"; platform: string; handle: string } | { kind: "amostra"; product: string; place: string };

export interface MyRequest {
  id: string;
  campaign: { id: string; name: string; brand: string };
  status: "pendente" | "criador" | "aprovado" | "recusado";
  item: RequestItem;
  requestedAt: string;
  decidedAt: string | null;
}

function cleanItem(v: unknown): RequestItem {
  const o = asObj(v);
  if (o.kind === "conta") {
    const platform = PLATFORMS.find((p) => p.id === o.platform)?.id;
    const handle = text(o.handle, 80).replace(/^@+/, "");
    if (!platform || !/^[\w.]{1,60}$/.test(handle)) throw new ApiError(400, "Escolhe a rede e escreve o @ da conta.");
    return { kind: "conta", platform, handle };
  }
  if (o.kind === "amostra") {
    const product = text(o.product, 120);
    const place = text(o.place, 200);
    if (!product || !place) throw new ApiError(400, "Diz qual o produto e onde o entregar.");
    return { kind: "amostra", product, place };
  }
  throw new ApiError(400, "Escolhe o tipo de pedido.");
}

const SELECT = `select r.id, json_build_object('id', ca.id, 'name', ca.form ->> 'name', 'brand', coalesce(nullif(ca.form ->> 'brand', ''), co.name)) as campaign,
    r.status, r.item, r.created_at as "requestedAt", r.decided_at as "decidedAt"
  from nuvi.creator_requests r join nuvi.campaigns ca on ca.id = r.campaign_id join nuvi.companies co on co.id = ca.company_id`;

export async function listRequests(accountId: string): Promise<MyRequest[]> {
  const { rows } = await query<MyRequest>(`${SELECT} where r.creator_id = $1 order by r.created_at desc limit 200`, [accountId]);
  return rows.map((r) => ({
    ...r,
    requestedAt: new Date(r.requestedAt).toISOString(),
    decidedAt: r.decidedAt && new Date(r.decidedAt).toISOString(),
  }));
}

export async function createRequest(accountId: string, body: Record<string, unknown>): Promise<MyRequest> {
  const campaignId = body.campaignId;
  if (!isUuid(campaignId)) throw new ApiError(400, "Pedido inválido.");
  const item = cleanItem(body.item);
  const { rows } = await query<{ id: string; company_id: string; name: string; creator: string }>(
    `select ca.id, ca.company_id, ca.form ->> 'name' as name, cr.name as creator
     from nuvi.applications a join nuvi.campaigns ca on ca.id = a.campaign_id join nuvi.creators cr on cr.id = a.creator_id
     where a.creator_id = $1 and a.campaign_id = $2 and a.status = 'aceite' and not ca.archived`,
    [accountId, campaignId],
  );
  const c = rows[0];
  if (!c) throw new ApiError(404, "Só podes fazer pedidos em campanhas em que foste aceite.");
  const open = await query<{ n: number }>(
    "select count(*)::int as n from nuvi.creator_requests where creator_id = $1 and campaign_id = $2 and status in ('pendente', 'criador')",
    [accountId, campaignId],
  );
  if (open.rows[0].n >= 5) throw new ApiError(409, "Já tens pedidos por decidir nesta campanha. Espera pela resposta da marca.");
  const made = await query<{ id: string }>("insert into nuvi.creator_requests (campaign_id, creator_id, item) values ($1, $2, $3) returning id", [
    campaignId,
    accountId,
    JSON.stringify(item),
  ]);
  const what = item.kind === "conta" ? "pediu uma conta para publicar" : "pediu uma amostra";
  void activity(c.company_id, "pedido", `${text(c.creator, 60)} ${what}`, text(c.name, 120));
  void notifyCompany(c.company_id, {
    title: "Novo pedido",
    body: `${text(c.creator, 60)} ${what} em ${text(c.name, 120) || "uma campanha"}.`,
    tag: "Pedido",
    href: "/painel/pedidos",
  });
  const list = await listRequests(accountId);
  return list.find((r) => r.id === made.rows[0].id)!;
}

/** O criador responde a um pedido devolvido pela marca: volta a "pendente" com o item corrigido. */
export async function updateRequest(accountId: string, id: string, body: Record<string, unknown>) {
  if (!isUuid(id)) throw notFound();
  const item = cleanItem(body.item);
  await mustOwn(accountId, id);
  const { rows } = await query<{ company_id: string; name: string; creator: string }>(
    `update nuvi.creator_requests r set item = $3, status = 'pendente', decided_at = null
     from nuvi.campaigns ca, nuvi.creators cr
     where ca.id = r.campaign_id and cr.id = r.creator_id and r.id = $1 and r.creator_id = $2 and r.status = 'criador'
     returning ca.company_id, ca.form ->> 'name' as name, cr.name as creator`,
    [id, accountId, JSON.stringify(item)],
  );
  if (!rows[0]) throw new ApiError(409, "Este pedido não está à tua espera.");
  void notifyCompany(rows[0].company_id, {
    title: "Pedido atualizado",
    body: `${text(rows[0].creator, 60)} respondeu ao pedido em ${text(rows[0].name, 120) || "uma campanha"}.`,
    tag: "Pedido",
    href: "/painel/pedidos",
  });
  return (await listRequests(accountId)).find((r) => r.id === id)!;
}

/** 404 quando o pedido não é deste criador: não se revela que existe. */
async function mustOwn(accountId: string, id: string) {
  const { rows } = await query("select 1 from nuvi.creator_requests where id = $1 and creator_id = $2", [id, accountId]);
  if (!rows[0]) throw notFound();
}

export async function cancelRequest(accountId: string, id: string) {
  if (!isUuid(id)) throw notFound();
  await mustOwn(accountId, id);
  const { rowCount } = await query("delete from nuvi.creator_requests where id = $1 and creator_id = $2 and status in ('pendente', 'criador')", [
    id,
    accountId,
  ]);
  if (rowCount !== 1) throw new ApiError(409, "Este pedido já foi decidido.");
}
