import { accountRoute } from "@/lib/account";
import { finishUpload, getDeliveries } from "@/lib/deliveries";

const options = { role: "criador", limit: { reads: 600, writes: 60 }, maxBody: 600_000 } as const;

/** As entregas deste criador numa campanha aceite: ?campaign=<id>. */
export const GET = accountRoute(
  async ({ request, account }) => getDeliveries(account.accountId, request.nextUrl.searchParams.get("campaign") ?? ""),
  options,
);

/** Depois de enviar o vídeo para o Storage: cria a entrega ou a nova versão. { uploadId, title?, poster? } */
export const POST = accountRoute(async ({ account, body }) => finishUpload(account.accountId, body), options);
