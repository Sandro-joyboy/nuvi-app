"use client";

import { AuthShell, PageTitle, PrimaryButton } from "@/app/components/auth/ui";

/** Erro inesperado numa página. Não mostra detalhes técnicos; esses ficam na consola. */
export default function ErrorPage({ retry }: { error: Error & { digest?: string }; retry: () => void }) {
  return (
    <AuthShell>
      <PageTitle title="Algo correu mal" subtitle="Não foi possível abrir esta página. Tenta de novo." />
      <div className="mt-8">
        <PrimaryButton type="button" onClick={retry}>
          Tentar de novo
        </PrimaryButton>
      </div>
    </AuthShell>
  );
}
