import { ApiError, brandRoute } from "@/lib/brand";
import { query } from "@/lib/db";
import { createInvite, INVITE_DAYS } from "@/lib/invite";
import { takeLimit } from "@/lib/limits";
import { appOrigin } from "@/lib/request";

type P = { company: string };

/** Convites ainda válidos. O link só é mostrado quando se cria. */
export const GET = brandRoute<P>({}, async ({ companyId }) => {
  const { rows } = await query(
    `select i.id, i.created_at as "createdAt", i.expires_at as "expiresAt",
       (select count(*)::int from nuvi.invite_uses u where u.invite_id = i.id) as uses
     from nuvi.invites i where i.company_id = $1 and i.revoked_at is null and i.expires_at > now()
     order by i.created_at desc limit 100`,
    [companyId]
  );
  return { items: rows };
});

/** Cria um link de convite: { days }. */
export const POST = brandRoute<P>({ body: true }, async ({ companyId, account, body, request }) => {
  const days = INVITE_DAYS.find((d) => d === body.days);
  if (!days) throw new ApiError(400, "Escolhe uma validade da lista.");
  if ((await takeLimit([{ key: `invite:${account.accountId}`, max: 30, windowMs: 60 * 60_000 }])) > 0) {
    throw new ApiError(429, "Criaste muitos links. Tenta de novo mais tarde.");
  }
  const { id, token } = await createInvite(companyId, days);
  return { id, url: `${appOrigin(request)}/convite/${token}` };
});
