import type { Metadata } from "next";
import StreakView from "@/app/components/creator/views/StreakView";

export const metadata: Metadata = { title: "Ofensiva" };

export default function Page() {
  return <StreakView />;
}
