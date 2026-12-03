import { brandRoute } from "@/lib/brand";
import { creatorForBrand } from "@/lib/directory";

/** O perfil completo de um criador, para a marca decidir. */
export const GET = brandRoute<{ company: string; handle: string }>({}, ({ companyId, params }) => creatorForBrand(companyId, params.handle));
