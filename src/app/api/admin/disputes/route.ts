import { adminRoute } from "@/lib/admin";
import { listDisputes } from "@/lib/moderation";

/** Pagamentos contestados pelas marcas: os abertos primeiro. */
export const GET = adminRoute(async () => ({ items: await listDisputes() }));
