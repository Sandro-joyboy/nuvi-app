import type { Metadata } from "next";
import LevelView from "@/app/components/creator/views/LevelView";

export const metadata: Metadata = { title: "Perfil" };

export default function Page() {
  return <LevelView tab="perfil" />;
}
