import { adminRoute } from "@/lib/admin";
import { listNifs } from "@/lib/nif";

/** NIF enviados pelas marcas: os por verificar primeiro, com a ligação para o portal da AGT. */
export const GET = adminRoute(async () => ({ items: await listNifs() }));
