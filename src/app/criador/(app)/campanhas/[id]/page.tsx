import type { Metadata } from "next";
import DeliveryView from "@/app/components/creator/views/DeliveryView";

export const metadata: Metadata = { title: "Entregas" };

export default async function Page({ params }: PageProps<"/criador/campanhas/[id]">) {
  const { id } = await params;
  return <DeliveryView campaignId={id} />;
}
