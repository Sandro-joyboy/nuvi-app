import type { Metadata } from "next";
import ExploreView from "@/app/components/creator/views/ExploreView";

export const metadata: Metadata = { title: "Explorar" };

export default function Page() {
  return <ExploreView />;
}
