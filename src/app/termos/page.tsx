import type { Metadata } from "next";
import LegalPage from "@/app/components/auth/LegalPage";
import { TERMS } from "@/app/components/auth/legal-texts";

export const metadata: Metadata = { title: "Termos de Utilização" };

export default function TermosPage() {
  return <LegalPage doc={TERMS} other={{ href: "/privacidade", label: "Política de Privacidade" }} />;
}
