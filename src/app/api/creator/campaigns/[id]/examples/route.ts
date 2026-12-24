import type { NextRequest } from "next/server";
import { accountRoute } from "@/lib/account";
import { notFound } from "@/lib/brand";
import { getOpenCampaign } from "@/lib/creator";
import { exampleThumbs } from "@/lib/example-thumbs";

/** Miniaturas dos vídeos de exemplo de uma campanha. À parte do detalhe, para a janela abrir sem esperar pelas redes. */
export const GET = accountRoute(
  async ({ request, account }: { request: NextRequest; account: { accountId: string } }) => {
    const c = await getOpenCampaign(account.accountId, request.nextUrl.pathname.split("/").at(-2) ?? "");
    if (!c) throw notFound();
    return { items: await exampleThumbs(c.brief.examples) };
  },
  { role: "criador", limit: { reads: 300, writes: 0 } },
);
