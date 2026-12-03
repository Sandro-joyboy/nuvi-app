import crypto from "crypto";
import { NextRequest, after } from "next/server";
import { sendWelcomeEmail } from "@/lib/email";
import { isEmail } from "@/lib/email-address";
import { appOrigin, redirectInside } from "@/lib/request";
import { isRole, safeNext, type Role } from "@/lib/routes";
import { GOOGLE_STATE_COOKIE, blockedLogin, startLogin } from "@/lib/session";

interface GoogleIdToken {
  aud: string;
  iss: string;
  email?: string;
  email_verified?: boolean;
  name?: string;
  picture?: string;
  exp: number;
}

interface SavedState {
  state: string;
  next: string;
  intent: "login" | "signup";
  role: Role;
}

/** O cookie pode vir alterado: só é aceite se tiver tudo o que guardámos. */
function readState(raw: string | undefined): SavedState | null {
  try {
    const s = JSON.parse(raw ?? "null") as Partial<SavedState> | null;
    const ok =
      typeof s?.state === "string" &&
      s.state.length >= 32 &&
      typeof s.next === "string" &&
      (s.intent === "login" || s.intent === "signup") &&
      isRole(s.role);
    return ok ? (s as SavedState) : null;
  } catch {
    return null;
  }
}

/** Compara sem revelar diferenças pelo tempo e sem falhar com tamanhos diferentes. */
const sameText = (a: string, b: string) => {
  const hash = (v: string) => crypto.createHash("sha256").update(v).digest();
  return crypto.timingSafeEqual(hash(a), hash(b));
};

/** Regresso do Google: valida o state, troca o código e cria a sessão. */
export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams;
  const saved = readState(request.cookies.get(GOOGLE_STATE_COOKIE)?.value);
  const from = saved?.intent === "signup" ? `/cadastro/${saved.role}` : "/entrar";
  const fail = (code: string) => {
    const res = redirectInside(`${from}?erro=${code}`);
    res.cookies.delete({ name: GOOGLE_STATE_COOKIE, path: "/api/auth/google" });
    return res;
  };

  if (params.get("error")) return fail("google-cancelado");

  const code = params.get("code");
  if (!saved || !code || !sameText(params.get("state") ?? "", saved.state)) return fail("google-falhou");

  const clientId = process.env.GOOGLE_CLIENT_ID?.trim();
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET?.trim();
  if (!clientId || !clientSecret) return fail("google-indisponivel");

  try {
    const tokenRes = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        code,
        client_id: clientId,
        client_secret: clientSecret,
        redirect_uri: `${appOrigin(request)}/api/auth/google/callback`,
        grant_type: "authorization_code",
      }),
    });
    const tokens = (await tokenRes.json()) as { id_token?: string };
    if (!tokenRes.ok || !tokens.id_token) return fail("google-falhou");

    // O id_token veio diretamente do Google por TLS (fluxo de servidor), por isso
    // basta confirmar a quem se destina, quem o emitiu e a validade.
    const claims = JSON.parse(
      Buffer.from(tokens.id_token.split(".")[1] ?? "", "base64url").toString("utf8")
    ) as GoogleIdToken;
    const issuerOk = claims.iss === "https://accounts.google.com" || claims.iss === "accounts.google.com";
    if (claims.aud !== clientId || !issuerOk || claims.exp * 1000 < Date.now()) return fail("google-falhou");
    if (!isEmail(claims.email) || claims.email_verified !== true) return fail("google-sem-email");

    const email = claims.email.toLowerCase();
    const { role } = saved;
    const next = safeNext(saved.next, role);
    if (await blockedLogin(email, role)) return fail("conta-suspensa");
    const { twoFactor, setCookies } = await startLogin({
      email,
      role,
      name: claims.name,
      picture: claims.picture,
      provider: "google",
    });
    const res = redirectInside(twoFactor ? `/entrar/verificar?next=${encodeURIComponent(next)}` : next);
    setCookies(res);
    res.cookies.delete({ name: GOOGLE_STATE_COOKIE, path: "/api/auth/google" });

    if (saved.intent === "signup" && !twoFactor) {
      const appUrl = appOrigin(request);
      after(async () => {
        const sent = await sendWelcomeEmail({ email, role, appUrl });
        if (!sent.success) console.error("[Nuvi] E-mail de boas-vindas não enviado.");
      });
    }
    return res;
  } catch (error) {
    console.error("[Nuvi] Login com Google falhou:", error);
    return fail("google-falhou");
  }
}
