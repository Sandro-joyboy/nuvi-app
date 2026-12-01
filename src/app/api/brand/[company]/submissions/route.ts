import { brandRoute } from "@/lib/brand";
import { decide, listSubmissions } from "@/lib/brand-work";

type P = { company: string };

export const GET = brandRoute<P>({}, async ({ companyId, account }) => ({
  items: await listSubmissions(companyId, account.accountId),
}));

/** Decide uma ou várias: { ids, status }. */
export const PATCH = brandRoute<P>({ body: true }, ({ companyId, body }) => decide("submissions", companyId, body));
