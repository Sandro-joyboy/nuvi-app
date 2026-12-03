import { accountRoute } from "@/lib/account";
import { notFound } from "@/lib/brand";
import { saveCampaign } from "@/lib/creator";

const idOf = (path: string) => path.split("/").at(-2) ?? "";

/** Guarda a campanha (o coração em Explorar). */
export const PUT = accountRoute(
  async ({ request, account }) => {
    if (!(await saveCampaign(account.accountId, idOf(request.nextUrl.pathname), true))) throw notFound();
    return { saved: true };
  },
  { role: "criador", limit: { reads: 0, writes: 300 } },
);

/** Deixa de a guardar. */
export const DELETE = accountRoute(
  async ({ request, account }) => {
    await saveCampaign(account.accountId, idOf(request.nextUrl.pathname), false);
    return { saved: false };
  },
  { role: "criador", limit: { reads: 0, writes: 300 } },
);
