import type { Metadata } from "next";
import ConversationView from "@/app/components/creator/views/ConversationView";

export const metadata: Metadata = { title: "Conversa" };

export default async function Page({ params }: PageProps<"/criador/mensagens/[id]">) {
  const { id } = await params;
  return <ConversationView id={id} />;
}
