import type { Metadata } from "next";
import MessagesView from "@/app/components/creator/views/MessagesView";

export const metadata: Metadata = { title: "Mensagens" };

export default function Page() {
  return <MessagesView />;
}
