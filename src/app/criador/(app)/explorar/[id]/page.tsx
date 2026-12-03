import type { Metadata } from "next";
import CampaignDetailView from "@/app/components/creator/views/CampaignDetailView";

export const metadata: Metadata = { title: "Campanha" };

export default async function Page({ params }: PageProps<"/criador/explorar/[id]">) {
  const { id } = await params;
  return <CampaignDetailView id={id} />;
}
