import type { Metadata } from "next";
import ActivityView from "@/app/components/creator/views/ActivityView";

export const metadata: Metadata = { title: "Atividade" };

export default function Page() {
  return <ActivityView />;
}
