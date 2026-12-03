import { NextRequest, NextResponse, after } from "next/server";
import { sendVerificationCodeEmail } from "@/lib/email";
import { isDisposable, isEmail } from "@/lib/email-address";
import { cleanupSometimes, takeLimit } from "@/lib/limits";
import { createChallenge, dropChallenge, OTP_COOKIE_NAME, OTP_TTL_MS } from "@/lib/otp";
import { clientIp, readJson } from "@/lib/request";

const MINUTE = 60_000;
const DAY = 24 * 60 * MINUTE;

export async function POST(request: NextRequest) {
  const body = await readJson(request);
  if (body instanceof NextResponse) return body;

  const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
  if (!isEmail(email)) {
    return NextResponse.json({ error: "Escreve um e-mail válido." }, { status: 400 });
  }
  if (isDisposable(email)) {
    return NextResponse.json({ error: "Usa o teu e-mail de sempre. E-mails temporários não são aceites na Nuvi." }, { status: 400 });
  }

  try {
    // 5 tentativas por código × 20 códigos por dia = no máximo 100 palpites por dia em 900 000.
    const wait = await takeLimit([
      { key: `send:email:${email}`, max: 5, windowMs: 15 * MINUTE },
      { key: `send:email-dia:${email}`, max: 20, windowMs: DAY },
      { key: `send:ip:${clientIp(request)}`, max: 20, windowMs: 15 * MINUTE },
      { key: "send:total", max: 300, windowMs: 60 * MINUTE }, // protege a conta de e-mail da Nuvi
    ]);
    if (wait > 0) {
      const minutes = Math.ceil(wait / 60);
      return NextResponse.json(
        { error: `Pediste demasiados códigos. Tenta de novo daqui a ${minutes >= 60 ? "algumas horas" : `${minutes} min`}.` },
        { status: 429, headers: { "Retry-After": String(wait) } }
      );
    }

    const { id, code } = await createChallenge(email);
    const result = await sendVerificationCodeEmail({ email, code });
    if (!result.success) {
      await dropChallenge(id);
      return NextResponse.json({ error: result.error ?? "Não foi possível enviar o código." }, { status: 502 });
    }

    // Um código pedido antes neste browser deixa de servir.
    await dropChallenge(request.cookies.get(OTP_COOKIE_NAME)?.value);
    after(cleanupSometimes);
    const res = NextResponse.json({ ok: true, ...(result.previewUrl ? { previewUrl: result.previewUrl } : {}) });
    res.cookies.set(OTP_COOKIE_NAME, id, {
      httpOnly: true,
      sameSite: "strict",
      secure: process.env.NODE_ENV === "production",
      path: "/api/auth",
      maxAge: OTP_TTL_MS / 1000,
    });
    return res;
  } catch (error) {
    console.error("[Nuvi] Envio do código falhou:", error);
    return NextResponse.json({ error: "Não foi possível enviar o código." }, { status: 500 });
  }
}
