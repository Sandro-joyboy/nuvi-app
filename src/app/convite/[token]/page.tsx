import type { Metadata } from "next";
import { Suspense } from "react";
import Link from "next/link";
import { connection } from "next/server";
import { AuthShell, PageTitle, secondaryBtn } from "@/app/components/auth/ui";
import ThemeToggle from "@/app/components/auth/ThemeToggle";
import { isInviteValid } from "@/lib/invite";

export const metadata: Metadata = {
  title: "Convite",
  robots: { index: false, follow: false },
  referrer: "no-referrer", // o link não passa para outros sites
};

type Props = { params: Promise<{ token: string }> };

export default function ConvitePage({ params }: Props) {
  return (
    <AuthShell corner={<ThemeToggle />}>
      <Suspense fallback={<p role="status">A confirmar o convite…</p>}>
        <Invite params={params} />
      </Suspense>
    </AuthShell>
  );
}

async function Invite({ params }: Props) {
  await connection(); // a validade confirma-se em cada visita, nunca numa versão guardada
  const valid = await isInviteValid((await params).token);
  return (
    <>
      <PageTitle
        title={valid ? "Recebeste um convite" : "Este convite já não é válido"}
        subtitle={
          valid
            ? "Uma marca convidou-te para a Nuvi. Cria a tua conta de criador para começar."
            : "O link pode ter expirado ou estar incompleto. Pede um novo a quem to enviou."
        }
      />
      <Link href={valid ? "/cadastro/criador" : "/"} className={`${secondaryBtn} mt-8`}>
        {valid ? "Criar conta de criador" : "Ir para o início"}
      </Link>
    </>
  );
}
