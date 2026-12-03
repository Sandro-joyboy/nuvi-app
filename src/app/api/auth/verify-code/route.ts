import { NextRequest, NextResponse, after } from "next/server";
import { sendWelcomeEmail } from "@/lib/email";
import { isEmail } from "@/lib/email-address";
import { OTP_COOKIE_NAME, verifyChallenge } from "@/lib/otp";
import { appOrigin, readJson } from "@/lib/request";
import { isRole } from "@/lib/routes";
import { blockedLogin, startLogin } from "@/lib/session";

export async function POST(request: NextRequest) {
  const body = await readJson(request);
  if (body instanceof NextResponse) return body;

  const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
  const code = typeof body.code === "string" ? body.code.trim() : "";
  const { role } = body;
  if (!isEmail(email) || !/^\d{6}$/.test(code)) {
    return NextResponse.json({ error: "Escreve os 6 dígitos do código." }, { status: 400 });
  }
  if (!isRole(role)) {
    return NextResponse.json({ error: "Escolhe se és marca ou criador." }, { status: 400 });
  }

  try {
    const result = await verifyChallenge(request.cookies.get(OTP_COOKIE_NAME)?.value, email, code);
    if (!result.valid) return NextResponse.json({ error: result.reason }, { status: 400 });
    const blocked = await blockedLogin(email, role);
    if (blocked) return NextResponse.json({ error: blocked }, { status: 403 });

    const { twoFactor, setCookies } = await startLogin({ email, role, provider: "email" });
    const res = NextResponse.json({ ok: true, twoFactor });
    setCookies(res);
    res.cookies.delete({ name: OTP_COOKIE_NAME, path: "/api/auth" });

    // Conta nova: e-mail de boas-vindas depois de responder (não atrasa o ecrã).
    if (body.intent === "signup" && !twoFactor) {
      const appUrl = appOrigin(request);
      after(async () => {
        const sent = await sendWelcomeEmail({ email, role, appUrl });
        if (!sent.success) console.error("[Nuvi] E-mail de boas-vindas não enviado.");
      });
    }
    return res;
  } catch (error) {
    console.error("[Nuvi] Confirmação do código falhou:", error);
    return NextResponse.json({ error: "Não foi possível validar o código." }, { status: 500 });
  }
}
