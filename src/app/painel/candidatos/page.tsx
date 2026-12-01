import type { Metadata } from "next";
import ApplicantsView from "@/app/components/dashboard/ApplicantsView";

export const metadata: Metadata = { title: "Candidatos" };

export default function CandidatosPage() {
  return <ApplicantsView />;
}
