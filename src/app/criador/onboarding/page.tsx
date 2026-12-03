import type { Metadata } from "next";
import { Suspense } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import CreatorOnboarding from "@/app/components/creator/CreatorOnboarding";
import { getProfile } from "@/lib/creator";
import { getSession, SESSION_COOKIE } from "@/lib/session";

export const metadata: Metadata = { title: "Bem-vindo à Nuvi" };

export default function OnboardingPage() {
  return (
    <Suspense fallback={<div className="nuvi-ui min-h-dvh bg-(--nv-panel)" />}>
      <Content />
    </Suspense>
  );
}

async function Content() {
  const session = await getSession((await cookies()).get(SESSION_COOKIE)?.value);
  if (session?.role !== "criador") redirect("/entrar?next=/criador/onboarding");
  if ((await getProfile(session.accountId))?.onboarded) redirect("/criador");
  // Com o Google, o nome já vem preenchido.
  return <CreatorOnboarding defaultName={session.name ?? ""} />;
}
