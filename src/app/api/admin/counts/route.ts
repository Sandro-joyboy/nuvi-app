import { adminRoute } from "@/lib/admin";
import { adminCounts } from "@/lib/moderation";

/** Os números dos separadores do /admin. */
export const GET = adminRoute(async () => adminCounts());
