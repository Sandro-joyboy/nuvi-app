import type { Metadata } from "next";
import PortfolioView from "@/app/components/creator/views/PortfolioView";

export const metadata: Metadata = { title: "Portfólio" };

export default function Page() {
  return <PortfolioView />;
}
