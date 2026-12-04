import { brandRoute } from "@/lib/brand";
import { image, text } from "@/lib/clean";
import { query } from "@/lib/db";
import { planOfAccount } from "@/lib/plan";

/** A pessoa (nome e foto), o início do teste e o plano. Iguais em todas as empresas. */
export const GET = brandRoute({}, async ({ account }) => {
  const [{ rows }, plan] = await Promise.all([
    query<{ name: string | null; photo: string | null }>("select display_name as name, photo from nuvi.accounts where id = $1", [account.accountId]),
    planOfAccount(account.accountId),
  ]);
  const { name, photo } = rows[0];
  return {
    profile: name === null ? null : { name, photo },
    trialStartedAt: plan.trialStartedAt?.getTime() ?? null,
    plan: plan.plan,
    planUntil: plan.planUntil?.getTime() ?? null,
  };
});

export const PUT = brandRoute({ body: true }, async ({ account, body, ifAbsent }) => {
  await query(
    "update nuvi.accounts set display_name = $2, photo = $3 where id = $1 and (not $4 or display_name is null)",
    [account.accountId, text(body.name, 60), image(body.photo), ifAbsent]
  );
});
