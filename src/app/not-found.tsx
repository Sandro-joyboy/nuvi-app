import type { Metadata } from "next";
import Link from "next/link";
import { AuthShell, PageTitle, secondaryBtn } from "@/app/components/auth/ui";

export const metadata: Metadata = { title: "Página não encontrada" };

export default function NotFound() {
  return (
    <AuthShell>
      <PageTitle eyebrow="Erro 404" title="Página não encontrada" subtitle="O endereço pode estar errado ou a página já não existe." />
      {/* /entrar leva quem já tem sessão à sua área. */}
      <Link href="/entrar" prefetch={false} className={`${secondaryBtn} mt-8`}>
        Ir para a Nuvi
      </Link>
    </AuthShell>
  );
}
