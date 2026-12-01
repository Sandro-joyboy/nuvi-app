import type { Metadata } from "next";
import TwoFactorScreen from "@/app/components/auth/TwoFactorScreen";

export const metadata: Metadata = {
  title: "Confirmar entrada",
};

export default function VerificarPage() {
  return <TwoFactorScreen />;
}
