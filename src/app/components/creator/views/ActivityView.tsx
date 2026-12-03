"use client";

// Atividade: tudo o que a Nuvi te avisou (candidaturas, entregas, mensagens, pagamentos, conta),
// com filtros por tipo, as novas primeiro e "Marcar lidas".
import { useState } from "react";
import Link from "next/link";
import { HugeiconsIcon } from "@hugeicons/react";
import {
  BubbleChatIcon,
  CheckmarkBadge01Icon,
  Mail01Icon,
  Megaphone01Icon,
  MoneyReceive01Icon,
  Notification02Icon,
  PackageIcon,
  Video01Icon,
} from "@hugeicons/core-free-icons";
import { LoadError, toast } from "@/app/components/feedback";
import { readAllNotifications, readNotifications, useEarnings, useNotifications, type Notification } from "../data";
import { BackTitle, FilterPills, NuviEmpty, Panel } from "../parts";

type Filter = "tudo" | "campanhas" | "pagamentos" | "mensagens" | "conta";

const KIND: Record<string, { filter: Exclude<Filter, "tudo">; icon: typeof Video01Icon; tone: string }> = {
  Candidatura: { filter: "campanhas", icon: Megaphone01Icon, tone: "bg-(--nv-accent-soft) text-(--nv-accent)" },
  Convite: { filter: "campanhas", icon: Mail01Icon, tone: "bg-(--nv-accent-soft) text-(--nv-accent)" },
  Entrega: { filter: "campanhas", icon: Video01Icon, tone: "bg-[#AF52DE]/14 text-[#9A3BC8] dark:text-[#D59BF2]" },
  Publicação: { filter: "campanhas", icon: CheckmarkBadge01Icon, tone: "bg-[#AF52DE]/14 text-[#9A3BC8] dark:text-[#D59BF2]" },
  Pedido: { filter: "campanhas", icon: PackageIcon, tone: "bg-[#FF9500]/15 text-[#B25E00] dark:text-[#FFB55A]" },
  Pagamento: { filter: "pagamentos", icon: MoneyReceive01Icon, tone: "bg-[#34C759]/15 text-[#15803D] dark:text-[#5FDB7F]" },
  Mensagem: { filter: "mensagens", icon: BubbleChatIcon, tone: "bg-(--nv-accent-soft) text-(--nv-accent)" },
};
const OTHER = { filter: "conta" as const, icon: Notification02Icon, tone: "bg-(--nv-fill) text-(--nv-text-2)" };
const kindOf = (n: Notification) => KIND[n.tag] ?? OTHER;

const DAY = new Intl.DateTimeFormat("pt-PT", { day: "numeric", month: "short" });
const TIME = new Intl.DateTimeFormat("pt-PT", { hour: "2-digit", minute: "2-digit" });
function when(iso: string) {
  const d = new Date(iso);
  const today = new Date().toDateString() === d.toDateString();
  return today ? `hoje, ${TIME.format(d)}` : DAY.format(d);
}

export default function ActivityView() {
  const { data, loading, error, reload } = useNotifications();
  const earnings = useEarnings();
  const [filter, setFilter] = useState<Filter>("tudo");
  const [marking, setMarking] = useState(false);
  const items = data?.items ?? [];
  const shown = items.filter((n) => filter === "tudo" || kindOf(n).filter === filter);
  const fresh = shown.filter((n) => !n.read);
  const old = shown.filter((n) => n.read);
  const unread = items.filter((n) => !n.read).length;
  const count = (f: Exclude<Filter, "tudo">) => items.filter((n) => kindOf(n).filter === f && !n.read).length;

  const markAll = async () => {
    if (marking || !unread) return;
    setMarking(true);
    const r = await readAllNotifications();
    setMarking(false);
    if (!r.ok) return toast(r.error, "erro");
    reload();
    earnings.reload();
    toast("Tudo marcado como lido");
  };
  const open = (n: Notification) => {
    if (!n.read) void readNotifications([n.id]).then(() => earnings.reload());
  };

  return (
    <div className="flex flex-col gap-5">
      <BackTitle
        href="/criador"
        action={
          <button
            type="button"
            onClick={markAll}
            disabled={!unread || marking}
            className="sq h-10 shrink-0 cursor-pointer rounded-full bg-(--nv-solid) px-4 text-[14px] font-semibold shadow-[0_0_0_1px_var(--nv-line),0_4px_12px_-6px_var(--nv-shadow)] disabled:cursor-default disabled:opacity-50"
          >
            {marking ? "A marcar…" : "Marcar lidas"}
          </button>
        }
      >
        Atividade
      </BackTitle>

      <FilterPills
        label="Filtrar atividade"
        value={filter}
        onChange={setFilter}
        items={[
          { id: "tudo", label: "Tudo" },
          { id: "campanhas", label: "Campanhas", count: count("campanhas") },
          { id: "pagamentos", label: "Pagamentos", count: count("pagamentos") },
          { id: "mensagens", label: "Mensagens", count: count("mensagens") },
          { id: "conta", label: "Conta", count: count("conta") },
        ]}
      />

      {error && !data ? (
        <Panel>
          <LoadError message={error} onRetry={reload} />
        </Panel>
      ) : loading && !data ? (
        <Panel className="h-64 animate-pulse motion-reduce:animate-none">{null}</Panel>
      ) : shown.length === 0 ? (
        <Panel>
          <NuviEmpty
            icon="tick"
            title={filter === "tudo" ? "Tudo em dia" : "Nada por aqui"}
            text="Quando uma marca te aceitar, aprovar um vídeo, te pagar ou te escrever, aparece aqui."
          />
        </Panel>
      ) : (
        <>
          {fresh.length > 0 && <Group title="Novas" items={fresh} onOpen={open} />}
          {old.length > 0 && <Group title={fresh.length ? "Anteriores" : "Recentes"} items={old} onOpen={open} />}
        </>
      )}
    </div>
  );
}

function Group({ title, items, onOpen }: { title: string; items: Notification[]; onOpen: (n: Notification) => void }) {
  return (
    <section className="flex flex-col gap-2">
      <h2 className="px-1 text-[13.5px] font-bold text-(--nv-text-2)">{title}</h2>
      <ul className="sq overflow-hidden rounded-[22px] bg-(--nv-solid) shadow-[0_0_0_1px_var(--nv-line),0_12px_32px_-20px_rgba(0,50,110,0.45)]">
        {items.map((n, i) => {
          const k = kindOf(n);
          const inner = (
            <>
              <span className={`relative flex h-11 w-11 shrink-0 items-center justify-center rounded-[14px] ${k.tone}`}>
                <HugeiconsIcon icon={k.icon} size={20} strokeWidth={1.9} />
                {!n.read && <span aria-label="Por ler" className="absolute -top-0.5 -left-0.5 h-2.5 w-2.5 rounded-full bg-nuvi ring-2 ring-(--nv-solid)" />}
              </span>
              <span className="min-w-0 flex-1 text-[14px] leading-snug">
                <span className={n.read ? "font-semibold" : "font-bold text-[#0A84D6] dark:text-[#7CC4F5]"}>{n.title}</span>{" "}
                <span className="text-(--nv-text)">{n.body}</span>{" "}
                <span className="whitespace-nowrap text-[12.5px] text-(--nv-text-3)">{when(n.createdAt)}</span>
              </span>
            </>
          );
          const cls = `flex w-full items-center gap-3 px-4 py-3.5 text-left transition-colors hover:bg-(--nv-fill) ${i > 0 ? "border-t border-(--nv-line)" : ""}`;
          return (
            <li key={n.id}>
              {n.href ? (
                <Link href={n.href} onClick={() => onOpen(n)} className={cls}>
                  {inner}
                </Link>
              ) : (
                <button type="button" onClick={() => onOpen(n)} className={`${cls} cursor-pointer`}>
                  {inner}
                </button>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}
