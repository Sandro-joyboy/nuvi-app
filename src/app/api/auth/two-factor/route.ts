import { NextResponse } from "next/server";
import { accountRoute, requireCode } from "@/lib/account";
import { disableTwoFactor, twoFactorStatus } from "@/lib/two-factor";

/** Os dois passos estão ativos? `email` é onde chega o código para os ativar. */
export const GET = accountRoute(async ({ account }) => ({
  ...(await twoFactorStatus(account.accountId)),
  email: account.email,
}));

/** Desativa. Pede um código: ter a sessão aberta não chega. */
export const DELETE = accountRoute(async ({ account, body }) => {
  const refused = await requireCode(account.accountId, body.code);
  if (refused) return refused;
  await disableTwoFactor(account.accountId);
  return new NextResponse(null, { status: 204 });
});
