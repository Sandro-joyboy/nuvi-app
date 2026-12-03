import type { Metadata } from "next";
import AccountView from "@/app/components/creator/views/AccountView";

export const metadata: Metadata = { title: "Gerir conta" };

export default function Page() {
  return <AccountView />;
}
