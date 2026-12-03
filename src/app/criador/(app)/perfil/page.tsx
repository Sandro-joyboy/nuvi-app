import type { Metadata } from "next";
import ProfileView from "@/app/components/creator/views/ProfileView";

export const metadata: Metadata = { title: "Perfil" };

export default function Page() {
  return <ProfileView />;
}
