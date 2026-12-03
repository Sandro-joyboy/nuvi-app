"use client";

import Link from "next/link";
import { HugeiconsIcon } from "@hugeicons/react";
import { Clock01Icon, Invoice01Icon } from "@hugeicons/core-free-icons";
import AppIcon from "@/app/components/AppIcon";
import { fmtNum } from "@/app/components/campaigns/campaign-model";
import { levelOf } from "@/lib/creator-model";
import { useEarnings, usePortfolio } from "../data";
import { LevelGem, Chevron, ProfileTabs, RowText, ui } from "../parts";

const card = ui.card;
const row = `${ui.card} flex items-center gap-3.5 p-4`;

const DAY = new Intl.DateTimeFormat("pt-PT", { day: "numeric", month: "long", year: "numeric" });

export default function WalletView() {
  const { data, loading } = useEarnings();
  const paid = data?.paidKz ?? 0;
  const pending = data?.pendingKz ?? 0;
  const approved = data?.approvedVideos ?? 0;
  const { level } = levelOf(approved);
  const payments = usePortfolio().data?.payments;

  return (
    <div className="flex flex-col gap-6">
      <h1 className="sr-only">Dinheiro</h1>
      <ProfileTabs current="/criador/carteira" />

      <div className="grid gap-3 md:grid-cols-[1.15fr_1fr]">
        {/* Saldo */}
        <section aria-label="Saldo" className={`${card} flex flex-col items-center justify-center px-6 py-9 text-center`}>
          <p className="text-[14px] font-semibold text-(--nv-text-2)">Ganho com a Nuvi</p>
          <p className={`mt-3 leading-none font-bold tracking-[-0.04em] tabular-nums ${loading ? "opacity-40" : ""}`}>
            <span className="text-[52px]">{fmtNum(paid)}</span>
            <span className="ml-1.5 text-[22px] text-(--nv-text-2)">Kz</span>
          </p>
          <p className="mt-3 text-[13.5px] font-medium text-(--nv-text-2)">
            {pending > 0 ? (
              <>
                A receber: <span className="font-bold text-(--nv-text) tabular-nums">{fmtNum(pending)} Kz</span>
              </>
            ) : (
              "Nada por receber"
            )}
          </p>
          <button
            type="button"
            disabled
            className="nuvi-btn sq mt-6 w-full max-w-[300px] !h-12 !cursor-not-allowed !bg-none !bg-(--nv-fill) !text-(--nv-text-2) !shadow-none"
          >
            Levantar
          </button>
          <p className="mt-2 inline-flex items-center gap-1 text-[12.5px] font-semibold text-(--nv-text-2)">
            <HugeiconsIcon icon={Clock01Icon} size={14} strokeWidth={2} />
            Levantamentos em breve
          </p>
        </section>

        {/* Ao lado */}
        <div className="flex flex-col gap-3">
          <div className={row}>
            <RowText icon={Invoice01Icon} title="Como vais receber" body="Multicaixa Express, Unitel Money ou Afrimoney" />
            <span className="flex shrink-0 -space-x-1.5">
              <AppIcon id="multicaixa-express" size={24} />
              <AppIcon id="unitel-money" size={24} />
              <AppIcon id="afrimoney" size={24} />
            </span>
          </div>

          <Link href="/criador/nivel" className={`${row} ${ui.cardHover}`}>
            <span aria-hidden className={ui.icon} style={{ background: `${level.color}1f` }}>
              <LevelGem color={level.color} size={24} />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-[15px] font-bold">Nível {level.label}</span>
              <span className="block text-[12.5px] text-(--nv-text-2)">
                {approved} {approved === 1 ? "vídeo aprovado" : "vídeos aprovados"}
              </span>
            </span>
            <Chevron />
          </Link>

          <p className="px-1 text-[12.5px] leading-relaxed text-(--nv-text-2)">
            Cada vídeo aprovado conta aqui em Kwanzas. Os pagamentos pela Nuvi ainda não estão ativos.
          </p>
        </div>
      </div>

      {/* Histórico */}
      <section className="flex flex-col gap-3">
        <h2 className="px-1 text-[17px] font-bold tracking-[-0.02em] text-(--nv-text)">Pagamentos e histórico</h2>
        <div className={`${card} !p-2`}>
          {payments?.length ? (
            <ul>
              {payments.map((p, i) => (
                <li key={`${p.at}-${i}`} className={`flex items-center gap-3 px-3 py-3 ${i > 0 ? "border-t border-(--nv-line)" : ""}`}>
                  <RowText icon={Invoice01Icon} tone="#34C759" title="Pagamento recebido" body={DAY.format(new Date(p.at))} />
                  <span className="text-[15px] font-bold tabular-nums">+{fmtNum(p.amountKz)} Kz</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="px-3 py-6 text-center text-[14px] text-(--nv-text-2)">
              {payments ? "Ainda sem pagamentos. Aparecem aqui quando receberes." : " "}
            </p>
          )}
        </div>
      </section>
    </div>
  );
}
