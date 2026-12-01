import { brandRoute } from "@/lib/brand";
import { decide, listApplicants } from "@/lib/brand-work";

type P = { company: string };

export const GET = brandRoute<P>({}, async ({ companyId }) => ({ items: await listApplicants(companyId) }));

/** Decide um ou vários: { ids, status }. */
export const PATCH = brandRoute<P>({ body: true }, ({ companyId, body }) => decide("applicants", companyId, body));
