import type { Metadata } from "next";
import { Suspense } from "react";
import ExploreView from "@/app/components/creator/views/ExploreView";

export const metadata: Metadata = { title: "Explorar" };

export default function Page() {
  // ExploreView lê ?c= (a campanha aberta na janela).
  return (
    <Suspense>
      <ExploreView />
    </Suspense>
  );
}
