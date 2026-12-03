import { brandRoute } from "@/lib/brand";
import { inviteCreator } from "@/lib/directory";

/** Convida o criador para uma campanha aberta: { campaign }. */
export const POST = brandRoute<{ company: string; handle: string }>({ body: true }, ({ companyId, params, body }) =>
  inviteCreator(companyId, params.handle, body),
);
