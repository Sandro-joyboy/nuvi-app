import type { Metadata } from "next";
import { Suspense } from "react";
import { cookies } from "next/headers";
import { notFound, redirect } from "next/navigation";
import ThemeToggle from "@/app/components/auth/ThemeToggle";
import { AuthShell } from "@/app/components/auth/ui";
import AdminWithdrawals from "@/app/components/admin/AdminWithdrawals";
import { isAdmin } from "@/lib/admin";
import { getSession, SESSION_COOKIE } from "@/lib/session";

export const metadata: Metadata = { title: "Levantamentos · Nuvi", robots: { index: false, follow: false } };

/** Área da equipa da Nuvi. Só para os e-mails em ADMIN_EMAILS; para os outros não existe. */
export default function AdminPage() {
  return (
    <AuthShell corner={<ThemeToggle />} width="lg" logo={false} footer={false}>
      <Suspense fallback={<div className="h-80 animate-pulse rounded-[28px] bg-(--nv-fill) motion-reduce:animate-none" />}>
        <Gate />
      </Suspense>
    </AuthShell>
  );
}

async function Gate() {
  const session = await getSession((await cookies()).get(SESSION_COOKIE)?.value);
  if (!session) redirect("/entrar?next=/admin");
  if (!isAdmin(session.email)) notFound();
  return <AdminWithdrawals />;
}
