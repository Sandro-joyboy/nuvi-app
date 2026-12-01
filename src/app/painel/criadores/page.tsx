import type { Metadata } from "next";
import CreatorsView from "@/app/components/dashboard/CreatorsView";

export const metadata: Metadata = { title: "Criadores" };

export default function CriadoresPage() {
  return <CreatorsView />;
}
