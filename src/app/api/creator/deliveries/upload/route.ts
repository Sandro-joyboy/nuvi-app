import { accountRoute } from "@/lib/account";
import { startUpload } from "@/lib/deliveries";

/** Pede um endereço para enviar um vídeo. { campaignId, submissionId?, type, size } */
export const POST = accountRoute(async ({ account, body }) => startUpload(account.accountId, body), {
  role: "criador",
  limit: { reads: 0, writes: 30, scope: "upload" },
  maxBody: 4_000,
});
