import { Suspense } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import CreatorShell from "@/app/components/creator/CreatorShell";
import { getProfile } from "@/lib/creator";
import { getSession, SESSION_COOKIE } from "@/lib/session";

export default function CriadorLayout({ children }: { children: React.ReactNode }) {
  return (
    <Suspense fallback={<div className="nuvi-ui min-h-dvh bg-(--nv-panel)" />}>
      <Gate>{children}</Gate>
    </Suspense>
  );
}

/** Confirma a sessão no servidor e manda para o onboarding quem ainda não tem perfil. */
async function Gate({ children }: { children: React.ReactNode }) {
  const session = await getSession((await cookies()).get(SESSION_COOKIE)?.value);
  if (session?.role !== "criador") redirect("/entrar?next=/criador");
  const profile = await getProfile(session.accountId);
  if (!profile?.onboarded) redirect("/criador/onboarding");
  return (
    <CreatorShell name={profile.name} avatar={profile.avatar}>
      {children}
    </CreatorShell>
  );
}
