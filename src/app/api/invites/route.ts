import { NextRequest, NextResponse } from "next/server";
import { createInvite, INVITE_DAYS } from "@/lib/invite";
import { takeLimit } from "@/lib/memory";
import { appOrigin, readJson } from "@/lib/request";
import { readSessionToken, SESSION_COOKIE } from "@/lib/session";

/** Cria um link de convite. Só para marcas com sessão iniciada. */
export async function POST(request: NextRequest) {
  const body = await readJson(request);
  if (body instanceof NextResponse) return body;

  const session = readSessionToken(request.cookies.get(SESSION_COOKIE)?.value);
  if (!session) return NextResponse.json({ error: "Entra na tua conta para criar o link." }, { status: 401 });
  if (session.role !== "marca") return NextResponse.json({ error: "Só as marcas podem convidar." }, { status: 403 });

  const days = INVITE_DAYS.find((d) => d === body.days);
  if (!days) return NextResponse.json({ error: "Escolhe uma validade da lista." }, { status: 400 });

  const wait = takeLimit([{ key: `invite:${session.email}`, max: 30, windowMs: 60 * 60_000 }]);
  if (wait > 0) {
    return NextResponse.json(
      { error: "Criaste muitos links. Tenta de novo mais tarde." },
      { status: 429, headers: { "Retry-After": String(wait) } }
    );
  }
  return NextResponse.json({ url: `${appOrigin(request)}/convite/${createInvite(session, days)}` });
}
