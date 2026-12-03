import type { Metadata } from "next";
import AccountView from "@/app/components/creator/views/AccountView";

export const metadata: Metadata = { title: "Conta" };

export default function Page() {
  return <AccountView />;
}
