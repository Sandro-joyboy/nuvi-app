import { brandRoute } from "@/lib/brand";
import { listApplicants, listRequests, listSubmissions } from "@/lib/brand-work";
import { query } from "@/lib/db";

/** Tudo o que pode chegar de novo, num só pedido. É o que o painel consulta de tempos a tempos. */
export const GET = brandRoute<{ company: string }>({}, async ({ companyId, account }) => {
  const [applicants, requests, submissions, notifications] = await Promise.all([
    listApplicants(companyId),
    listRequests(companyId),
    listSubmissions(companyId, account.accountId),
    query(
      `select id, title, body, tag, href, read_at is not null as read from nuvi.notifications
       where company_id = $1 order by created_at desc limit 100`,
      [companyId],
    ),
  ]);
  return { applicants, requests, submissions, notifications: notifications.rows };
});
