import type { Metadata } from "next";
import MyCampaignsView from "@/app/components/creator/views/MyCampaignsView";

export const metadata: Metadata = { title: "As minhas campanhas" };

export default function Page() {
  return <MyCampaignsView />;
}
