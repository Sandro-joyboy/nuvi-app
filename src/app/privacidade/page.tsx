import type { Metadata } from "next";
import LegalPage from "@/app/components/auth/LegalPage";
import { PRIVACY } from "@/app/components/auth/legal-texts";

export const metadata: Metadata = { title: "Política de Privacidade" };

export default function PrivacidadePage() {
  return <LegalPage doc={PRIVACY} other={{ href: "/termos", label: "Termos de Utilização" }} />;
}
