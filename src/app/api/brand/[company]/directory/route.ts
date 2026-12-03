import { brandRoute } from "@/lib/brand";
import { listDirectory } from "@/lib/directory";

/** Descobrir: criadores com perfil publicado, as campanhas abertas desta marca e os convites que ainda pode enviar hoje. */
export const GET = brandRoute<{ company: string }>({}, ({ companyId }) => listDirectory(companyId));
