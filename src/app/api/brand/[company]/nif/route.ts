import { brandRoute } from "@/lib/brand";
import { nifOf, submitNif } from "@/lib/nif";

type P = { company: string };

/** O NIF da empresa e o estado da verificação na AGT. */
export const GET = brandRoute<P>({}, async ({ companyId }) => nifOf(companyId));

/** Envia o NIF para verificação: { nif }. */
export const PUT = brandRoute<P>({ body: true }, async ({ companyId, body }) => submitNif(companyId, body.nif));
