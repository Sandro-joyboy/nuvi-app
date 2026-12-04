import { adminRoute } from "@/lib/admin";
import { decideNif } from "@/lib/nif";

/** { decision: "verificar", name } com o nome da AGT, ou { decision: "recusar", note }. */
export const PATCH = adminRoute(
  async ({ request, account, body }) => decideNif(account.email, request.nextUrl.pathname.split("/").at(-1) ?? "", body),
  { maxBody: 4_000 },
);
