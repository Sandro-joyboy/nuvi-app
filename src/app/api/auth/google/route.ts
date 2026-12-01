import crypto from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { appOrigin, redirectInside } from "@/lib/request";
import { safeNext } from "@/lib/routes";
import { GOOGLE_STATE_COOKIE } from "@/lib/session";

/** Início do login com Google: redireciona para o ecrã de consentimento. */
export function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams;
  const intent = params.get("intent") === "signup" ? "signup" : "login";
  const role = params.get("role") === "criador" ? "criador" : "marca";
  const from = intent === "signup" ? `/cadastro/${role}` : "/entrar";
  const clientId = process.env.GOOGLE_CLIENT_ID?.trim();

  if (!clientId || !process.env.GOOGLE_CLIENT_SECRET?.trim()) {
    return redirectInside(`${from}?erro=google-indisponivel`);
  }

  const state = crypto.randomBytes(24).toString("base64url");
  const next =
    intent === "login"
      ? safeNext(params.get("next"), role)
      : role === "criador"
        ? "/criador?conta=criada"
        : safeNext(params.get("next"), role, "/onboarding");

  const url = new URL("https://accounts.google.com/o/oauth2/v2/auth");
  url.searchParams.set("client_id", clientId);
  url.searchParams.set("redirect_uri", `${appOrigin(request)}/api/auth/google/callback`);
  url.searchParams.set("response_type", "code");
  url.searchParams.set("scope", "openid email profile");
  url.searchParams.set("state", state);
  url.searchParams.set("prompt", "select_account");

  const res = NextResponse.redirect(url);
  res.cookies.set(GOOGLE_STATE_COOKIE, JSON.stringify({ state, next, intent, role }), {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/api/auth/google",
    maxAge: 10 * 60,
  });
  return res;
}
