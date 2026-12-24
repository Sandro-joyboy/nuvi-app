import { redirect } from "next/navigation";

// Links antigos (avisos, e-mails): a campanha abre agora na janela do Explorar.
export default async function Page({ params }: PageProps<"/criador/explorar/[id]">) {
  const { id } = await params;
  redirect(`/criador/explorar?c=${encodeURIComponent(id)}`);
}
