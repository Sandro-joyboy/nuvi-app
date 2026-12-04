import type { Metadata } from "next";
import TeamInvite from "@/app/components/dashboard/TeamInvite";

export const metadata: Metadata = { title: "Convite para a equipa", robots: { index: false } };

export default function ConvitePage() {
  return <TeamInvite />;
}
