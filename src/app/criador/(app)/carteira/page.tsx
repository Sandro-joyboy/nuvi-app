import type { Metadata } from "next";
import WalletView from "@/app/components/creator/views/WalletView";

export const metadata: Metadata = { title: "Dinheiro" };

export default function Page() {
  return <WalletView />;
}
