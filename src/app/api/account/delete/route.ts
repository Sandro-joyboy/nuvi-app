import { NextResponse } from "next/server";
import { accountRoute, requireCode } from "@/lib/account";
import { ApiError } from "@/lib/brand";
import { deleteAccount } from "@/lib/delete-account";
import { clearSessionCookies } from "@/lib/session";
import { twoFactorStatus } from "@/lib/two-factor";

/** O que a pessoa tem de escrever para confirmar. */
const CONFIRM = "APAGAR";

/**
 * Apaga a conta desta sessão: { confirm: "APAGAR", code? }. Com os dois passos ativos, pede também
 * um código da app ou de recuperação. Depois fecha a sessão neste browser.
 */
export const POST = accountRoute(
  async ({ account, body }) => {
    if (typeof body.confirm !== "string" || body.confirm.trim().toUpperCase() !== CONFIRM) {
      throw new ApiError(400, `Escreve ${CONFIRM} para confirmar.`);
    }
    if ((await twoFactorStatus(account.accountId)).enabled) {
      const refused = await requireCode(account.accountId, body.code);
      if (refused) return refused;
    }
    await deleteAccount(account);
    const res = new NextResponse(null, { status: 204 });
    clearSessionCookies(res);
    return res;
  },
  { limit: { reads: 30, writes: 10, scope: "delete" }, maxBody: 2_000 },
);
