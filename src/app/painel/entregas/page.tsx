import type { Metadata } from "next";
import SubmissionsView from "@/app/components/dashboard/SubmissionsView";

export const metadata: Metadata = { title: "Entregas" };

export default function EntregasPage() {
  return <SubmissionsView />;
}
