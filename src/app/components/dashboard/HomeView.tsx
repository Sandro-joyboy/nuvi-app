"use client";

import Link from "next/link";
import { HugeiconsIcon } from "@hugeicons/react";
import {
  Add01Icon,
  ArrowUpRight01Icon,
  InboxCheckIcon,
  Notification02Icon,
  Tick02Icon,
  Video01Icon,
} from "@hugeicons/core-free-icons";
import SquircleTile from "@/app/components/squircle/SquircleTile";
import FirstSteps from "./FirstSteps";
import PerformanceCard from "./PerformanceCard";
import { Card, EmptyState, SectionHeader, ViewAllButton } from "./ui";
import { useDashboard } from "./dashboard-context";
import { ActivityList, AttentionList, MessagesList, NewSubmissionsList, TopPostsList } from "./HomeLists";
import { activities, topPosts, useWallet } from "./home-data";
import { submissions, useInboxCounts, useList } from "./inbox";
import { useConversations, useUnreadCount } from "./messages";
import { useCompany } from "./companies";

const fmtKz = (n: number) => `${n.toLocaleString("pt-PT")} Kz`;

const ghostCta =
  "lg-control sq inline-flex h-9 items-center gap-1.5 rounded-full px-4 text-[13px] font-semibold text-(--nv-text)";

/** Conteúdo do Início (/painel). */
export default function HomeView() {
  const { balance, openWallet } = useDashboard();
  const company = useCompany();
  const money = useWallet();
  const counts = { ...useInboxCounts(), mensagens: useUnreadCount(), pagamentos: money.owedCount };
  const top = [...useList(topPosts)].sort((a, b) => b.views - a.views).slice(0, 5);
  const fresh = useList(submissions)
    .filter((s) => s.status === "rever")
    .sort((a, b) => b.submittedAt.localeCompare(a.submittedAt))
    .slice(0, 5);
  const recent = [...useList(activities)].sort((a, b) => b.at.localeCompare(a.at)).slice(0, 20);
  const chats = [...useConversations()].sort((a, b) => b.updatedAt - a.updatedAt).slice(0, 6);

  return (
    <div className="mx-auto grid w-full max-w-[1360px] grid-cols-1 gap-5 xl:grid-cols-[minmax(0,1fr)_340px]">
      <div className="flex min-w-0 flex-col gap-5">
        <FirstSteps />
        <PerformanceCard />

        <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
          <Card aria-labelledby="top-title" className="flex min-h-[260px] flex-col">
            <SectionHeader
              id="top-title"
              title="Top conteúdos"
              subtitle="Últimos 30 dias"
              actions={<ViewAllButton label="Ver todos os conteúdos" href="/painel/analises" />}
            />
            {top.length > 0 ? (
              <TopPostsList posts={top} />
            ) : (
              <EmptyState
                icon={
                  <SquircleTile size={48} colors={["var(--nv-accent-soft)", "var(--nv-accent-soft)"]} glass={false}>
                    <HugeiconsIcon
                      icon={Video01Icon}
                      size={22}
                      strokeWidth={1.8}
                      className="text-[#4EA7EB]"
                    />
                  </SquircleTile>
                }
                title="Sem vídeos ainda"
                action={
                  <Link href="/painel/descobrir" className={ghostCta}>
                    Descobrir criadores
                  </Link>
                }
              />
            )}
          </Card>

          <Card aria-labelledby="sub-title" className="flex min-h-[260px] flex-col">
            <SectionHeader
              id="sub-title"
              title="Novas entregas"
              subtitle="Por rever"
              actions={<ViewAllButton label="Ver todas as entregas" href="/painel/entregas" />}
            />
            {fresh.length > 0 ? (
              <NewSubmissionsList items={fresh} />
            ) : (
              <EmptyState
                icon={
                  <SquircleTile size={48} colors={["var(--nv-tile)", "var(--nv-tile)"]} glass={false}>
                    <HugeiconsIcon
                      icon={InboxCheckIcon}
                      size={22}
                      strokeWidth={1.8}
                      className="text-(--nv-text-2)"
                    />
                  </SquircleTile>
                }
                title="Nada por rever"
                action={
                  <Link href="/campanhas/nova" className={ghostCta}>
                    <HugeiconsIcon icon={Add01Icon} size={15} strokeWidth={2.2} />
                    Criar campanha
                  </Link>
                }
              />
            )}
          </Card>

          {chats.length > 0 && (
            <Card aria-labelledby="msg-title">
              <SectionHeader
                id="msg-title"
                title="Mensagens"
                subtitle="Mais recentes"
                actions={<ViewAllButton label="Ver todas as mensagens" href="/painel/mensagens" />}
              />
              <MessagesList items={chats} />
            </Card>
          )}
        </div>
      </div>

      {/* Coluna direita */}
      <div className="flex flex-col gap-5 md:grid md:grid-cols-2 xl:flex">
        {/* Carteira — vidro azul */}
        <section
          id="carteira"
          aria-labelledby="wallet-title"
          className="sq relative overflow-hidden rounded-[28px] bg-gradient-to-b from-[#4EA7EB] to-[#0076E8] p-5 text-white shadow-[inset_0_0_0_0.5px_rgba(255,255,255,0.2)] sm:p-6 md:col-span-2 xl:col-span-1"
        >
          <div className="relative flex items-start justify-between">
            <div>
              <h2 id="wallet-title" className="text-[17px] font-bold tracking-[-0.022em]">
                Carteira
              </h2>
              <p className="text-[12.5px] font-medium text-white/70">{company.name} · AOA</p>
            </div>
            <Link href="/painel/pagamentos" aria-label="Abrir pagamentos" className="lg-tint flex h-9 w-9 cursor-pointer items-center justify-center rounded-full">
              <HugeiconsIcon icon={ArrowUpRight01Icon} size={16} strokeWidth={2.2} />
            </Link>
          </div>

          <p className="font-title relative mt-6 text-[40px] font-bold leading-none tracking-[-0.04em] tabular-nums">
            {fmtKz(balance)}
          </p>
          <p className="relative mt-1.5 text-[12.5px] font-medium text-white/70">
            Disponível
          </p>

          <dl className="relative mt-5 divide-y divide-white/15 border-t border-white/15 text-[13px]">
            <div className="flex justify-between py-2.5">
              <dt className="text-white/75">A pagar</dt>
              <dd className="font-semibold tabular-nums">{fmtKz(money.owed)}</dd>
            </div>
            <div className="flex justify-between py-2.5">
              <dt className="text-white/75">Pendente</dt>
              <dd className="font-semibold tabular-nums">{fmtKz(money.processing)}</dd>
            </div>
          </dl>

          <button
            type="button"
            onClick={openWallet}
            className="sq relative mt-2 flex h-11 w-full cursor-pointer items-center justify-center gap-1.5 rounded-full bg-white text-[14px] font-semibold text-[#0A0A0A] shadow-[inset_0_-1px_0_rgba(15,23,42,0.06),0_6px_16px_-6px_rgba(0,40,100,0.4)] transition-transform duration-300 hover:scale-[1.01] active:scale-[0.98]"
          >
            <HugeiconsIcon
              icon={Add01Icon}
              size={16}
              strokeWidth={2.4}
              className="text-[#0076E8]"
            />
            Carregar
          </button>
        </section>

        <Card aria-labelledby="att-title">
          <SectionHeader id="att-title" title="Atenção" />
          {Object.values(counts).some((n) => n > 0) ? (
            <AttentionList counts={counts} />
          ) : (
            <EmptyState
              compact
              icon={
                <SquircleTile size={40} colors={["var(--nv-success-soft)", "var(--nv-success-soft)"]} glass={false}>
                  <HugeiconsIcon
                    icon={Tick02Icon}
                    size={20}
                    strokeWidth={2.4}
                    className="text-[#34C759]"
                  />
                </SquircleTile>
              }
              title="Tudo em dia"
            />
          )}
        </Card>

        <Card aria-labelledby="act-title">
          <SectionHeader id="act-title" title="Atividade" />
          {recent.length > 0 ? (
            <ActivityList items={recent} />
          ) : (
            <EmptyState
              compact
              icon={
                <SquircleTile size={40} colors={["var(--nv-tile)", "var(--nv-tile)"]} glass={false}>
                  <HugeiconsIcon
                    icon={Notification02Icon}
                    size={19}
                    strokeWidth={1.9}
                    className="text-(--nv-text-3)"
                  />
                </SquircleTile>
              }
              title="Sem atividade"
            />
          )}
        </Card>
      </div>
    </div>
  );
}
