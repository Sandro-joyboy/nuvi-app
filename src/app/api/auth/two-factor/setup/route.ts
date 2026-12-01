import { NextResponse } from "next/server";
import { accountRoute, tooMany } from "@/lib/account";
import { ApiError } from "@/lib/brand";
import { OTP_COOKIE_NAME, verifyChallenge } from "@/lib/otp";
import { sessionHash } from "@/lib/session";
import { beginSetup, confirmSetup, limitCodes, normalizeCode } from "@/lib/two-factor";

const codeOf = (v: unknown) => {
  const code = normalizeCode(v);
  if (!/^\d{6}$/.test(code)) throw new ApiError(400, "Escreve os 6 dígitos do código.");
  return code;
};

/**
 * 1. Confirma o código enviado por e-mail e devolve a chave para a app autenticadora.
 * Sem o e-mail, quem encontrasse uma sessão aberta podia ligar o telemóvel dele e bloquear a conta.
 */
export const POST = accountRoute(async ({ request, account, body }) => {
  const result = await verifyChallenge(request.cookies.get(OTP_COOKIE_NAME)?.value, account.email, codeOf(body.code));
  if (!result.valid) throw new ApiError(400, result.reason);
  const setup = await beginSetup(account.accountId, account.email);
  if (!setup) throw new ApiError(409, "A verificação em dois passos já está ativa.");
  const res = NextResponse.json(setup);
  res.cookies.delete({ name: OTP_COOKIE_NAME, path: "/api/auth" });
  return res;
});

/** 2. Confirma o primeiro código da app, ativa e devolve os códigos de recuperação. */
export const PUT = accountRoute(async ({ account, body }) => {
  const code = codeOf(body.code);
  const wait = await limitCodes(account.accountId);
  if (wait > 0) return tooMany(wait);
  const codes = await confirmSetup(account.accountId, sessionHash(account), code);
  if (!codes) throw new ApiError(400, "Código incorreto ou QR expirado. Tenta de novo.");
  return { codes };
});
