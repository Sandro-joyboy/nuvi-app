import { adminRoute } from "@/lib/admin";
import { decidePlanPayment } from "@/lib/plan-payments";

/** { decision: "confirmar" } depois de ver a transferência no extrato, ou { decision: "recusar", note }. */
export const PATCH = adminRoute(
  async ({ request, account, body }) => decidePlanPayment(account.email, request.nextUrl.pathname.split("/").at(-1) ?? "", body),
  { maxBody: 4_000 },
);
