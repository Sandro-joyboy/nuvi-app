import { adminRoute } from "@/lib/admin";
import { decideWithdrawal } from "@/lib/payments";

/** A equipa decide um levantamento: { status: "processamento" | "pago" | "recusado", note? }. */
export const PATCH = adminRoute(async ({ request, body }) => decideWithdrawal(request.nextUrl.pathname.split("/").at(-1) ?? "", body), {
  maxBody: 4_000,
});
