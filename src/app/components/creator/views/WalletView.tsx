"use client";

import { HugeiconsIcon } from "@hugeicons/react";
import { Clock01Icon } from "@hugeicons/core-free-icons";
import AppIcon from "@/app/components/AppIcon";
import { fmtNum } from "@/app/components/campaigns/campaign-model";
import { useEarnings } from "../data";
import { Panel } from "../parts";

export default function WalletView() {
  const { data, loading } = useEarnings();
  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-[28px] font-bold tracking-[-0.03em] sm:text-[32px]">Carteira</h1>
        <p className="mt-1 text-[14.5px] text-(--nv-text-2)">O que ganhaste com as tuas campanhas, em Kwanzas.</p>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <Panel>
          <p className="text-[13.5px] font-bold text-(--nv-text-2)">Recebido</p>
          <p className={`mt-2 text-[34px] leading-none font-bold tracking-[-0.03em] text-[#1a7f37] tabular-nums dark:text-[#5fd17a] ${loading ? "opacity-40" : ""}`}>
            {fmtNum(data?.paidKz ?? 0)} <span className="text-[17px] font-semibold">Kz</span>
          </p>
        </Panel>
        <Panel>
          <p className="text-[13.5px] font-bold text-(--nv-text-2)">A receber</p>
          <p className={`mt-2 text-[34px] leading-none font-bold tracking-[-0.03em] tabular-nums ${loading ? "opacity-40" : ""}`}>
            {fmtNum(data?.pendingKz ?? 0)} <span className="text-[17px] font-semibold text-(--nv-text-3)">Kz</span>
          </p>
        </Panel>
      </div>

      <Panel className="flex items-start gap-3.5">
        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-(--nv-accent-soft) text-[#0076E8] dark:text-[#60B5FF]">
          <HugeiconsIcon icon={Clock01Icon} size={21} strokeWidth={2} />
        </span>
        <div>
          <p className="text-[15px] font-bold">Levantamentos em breve</p>
          <p className="mt-1 text-[13.5px] leading-relaxed text-(--nv-text-2)">
            Os pagamentos pela Nuvi ainda não estão ativos. Quando estiverem, o dinheiro dos vídeos aprovados aparece aqui e podes levantá-lo.
          </p>
          <div className="mt-3 flex items-center gap-2">
            <AppIcon id="multicaixa-express" size={26} />
            <AppIcon id="unitel-money" size={26} />
            <AppIcon id="afrimoney" size={26} />
          </div>
        </div>
      </Panel>
    </div>
  );
}
