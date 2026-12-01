import { NextRequest, NextResponse } from "next/server";
import { tooMany } from "@/lib/account";
import { readJson, unavailable } from "@/lib/request";
import { clearLoginStep, finishLogin, LOGIN_STEP_COOKIE, setSessionCookies, takeLoginStep } from "@/lib/session";
import { isSecondCode, limitCodes, normalizeCode, spendCode } from "@/lib/two-factor";

/** Segundo passo do login: só aqui é que uma conta com dois passos recebe a sessão. */
export async function POST(request: NextRequest) {
  const body = await readJson(request);
  if (body instanceof NextResponse) return body;
  const code = normalizeCode(body.code);
  if (!isSecondCode(code)) return NextResponse.json({ error: "Escreve um código válido." }, { status: 400 });

  // `restart`: já não vale a pena tentar outro código, é preciso entrar de novo.
  const restart = () => {
    const res = NextResponse.json({ error: "Esta entrada expirou. Entra de novo.", restart: true }, { status: 401 });
    clearLoginStep(res);
    return res;
  };

  try {
    const stepId = request.cookies.get(LOGIN_STEP_COOKIE)?.value;
    const accountId = await takeLoginStep(stepId);
    if (!stepId || !accountId) return restart();

    const wait = await limitCodes(accountId);
    if (wait > 0) return tooMany(wait);
    if (!(await spendCode(accountId, code))) {
      return NextResponse.json({ error: "Código incorreto ou já usado. Espera pelo próximo." }, { status: 400 });
    }

    const session = await finishLogin(stepId);
    if (!session) return restart();
    const res = NextResponse.json({ ok: true, role: session.role });
    clearLoginStep(res);
    setSessionCookies(res, session);
    return res;
  } catch (error) {
    return unavailable(error);
  }
}
