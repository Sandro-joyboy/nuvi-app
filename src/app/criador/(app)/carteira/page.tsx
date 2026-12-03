import type { Metadata } from "next";
import WalletView from "@/app/components/creator/views/WalletView";

export const metadata: Metadata = { title: "Carteira" };

export default function Page() {
  return <WalletView />;
}
