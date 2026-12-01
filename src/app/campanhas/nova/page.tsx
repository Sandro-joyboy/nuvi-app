import type { Metadata } from "next";
import { Suspense } from "react";
import BrandSync from "@/app/components/sync/BrandSync";
import PlanGate from "@/app/components/dashboard/PlanGate";
import CampaignBuilder from "@/app/components/campaigns/CampaignBuilder";

export const metadata: Metadata = { title: "Criar campanha" };

export default function NovaCampanhaPage() {
  // O modelo e a campanha a editar vêm do URL, que só se conhece no browser.
  return (
    <>
      <Suspense fallback={<div className="nuvi-ui min-h-dvh bg-(--nv-panel)" />}>
        <CampaignBuilder />
      </Suspense>
      <PlanGate />
      <BrandSync />
    </>
  );
}
