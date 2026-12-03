import type { Metadata } from "next";
import HomeView from "@/app/components/creator/views/HomeView";

export const metadata: Metadata = { title: "Início" };

export default function Page() {
  return <HomeView />;
}
