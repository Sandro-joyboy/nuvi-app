import type { Metadata } from "next";
import { Suspense } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import CreatorHome from "@/app/components/creator/CreatorHome";
import { readSessionToken, SESSION_COOKIE } from "@/lib/session";

export const metadata: Metadata = { title: "Área do criador" };

type Props = { searchParams: Promise<{ conta?: string | string[] }> };

export default function CriadorPage({ searchParams }: Props) {
  return (
    <Suspense fallback={<div className="nuvi-ui min-h-dvh bg-(--nv-bg)" />}>
      <Content searchParams={searchParams} />
    </Suspense>
  );
}

async function Content({ searchParams }: Props) {
  // A página mostra dados da conta, por isso confirma ela própria a sessão (além do proxy).
  const session = readSessionToken((await cookies()).get(SESSION_COOKIE)?.value);
  if (session?.role !== "criador") redirect("/entrar?next=/criador");
  return <CreatorHome email={session.email} isNew={(await searchParams).conta === "criada"} />;
}
