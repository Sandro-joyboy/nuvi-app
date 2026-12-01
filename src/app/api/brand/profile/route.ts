import { brandRoute } from "@/lib/brand";
import { image, text } from "@/lib/clean";
import { query } from "@/lib/db";

/** A pessoa (nome e foto) e o início do teste. Iguais em todas as empresas. */
export const GET = brandRoute({}, async ({ account }) => {
  const { rows } = await query<{ name: string | null; photo: string | null; trial: Date | null }>(
    "select display_name as name, photo, trial_started_at as trial from nuvi.accounts where id = $1",
    [account.accountId]
  );
  const { name, photo, trial } = rows[0];
  return { profile: name === null ? null : { name, photo }, trialStartedAt: trial?.getTime() ?? null };
});

export const PUT = brandRoute({ body: true }, async ({ account, body, ifAbsent }) => {
  await query(
    "update nuvi.accounts set display_name = $2, photo = $3 where id = $1 and (not $4 or display_name is null)",
    [account.accountId, text(body.name, 60), image(body.photo), ifAbsent]
  );
});
