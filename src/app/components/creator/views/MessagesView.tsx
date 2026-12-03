"use client";

import { LoadError } from "@/app/components/feedback";
import Link from "next/link";
import GlassIcon from "@/app/components/dashboard/GlassIcon";
import { fmtListTime } from "@/app/components/dashboard/messages";
import { useConversations, type Conversation } from "../data";
import { PageTitle, Panel, ui } from "../parts";

/** Logótipo da marca ou a inicial num círculo azul. */
export function BrandMark({ name, logo, size = 46 }: { name: string; logo: string | null; size?: number }) {
  return logo ? (
    // O logótipo vem das definições da marca (data URL já validada no servidor).
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={logo}
      alt=""
      width={size}
      height={size}
      className="shrink-0 rounded-full object-cover shadow-[0_0_0_1px_var(--nv-line)]"
      style={{ width: size, height: size }}
    />
  ) : (
    <span
      aria-hidden
      className="flex shrink-0 items-center justify-center rounded-full bg-[linear-gradient(180deg,#5DB6F5,#0076E8)] font-bold text-white"
      style={{ width: size, height: size, fontSize: size * 0.4 }}
    >
      {name.trim().charAt(0).toUpperCase() || "M"}
    </span>
  );
}

function Row({ c }: { c: Conversation }) {
  const unread = c.unread > 0;
  return (
    <Link href={`/criador/mensagens/${c.id}`} className="sq flex items-center gap-3 rounded-[18px] p-2.5 transition-colors hover:bg-(--nv-fill)">
      <BrandMark name={c.brand.name} logo={c.brand.logo} />
      <span className="min-w-0 flex-1">
        <span className="flex items-baseline justify-between gap-2">
          <span className={`truncate text-[14.5px] ${unread ? "font-bold" : "font-semibold"}`}>{c.brand.name}</span>
          <span className="shrink-0 text-[12px] text-(--nv-text-2) tabular-nums">{fmtListTime(Date.parse(c.updatedAt))}</span>
        </span>
        {c.campaign && <span className="block truncate text-[12px] font-medium text-(--nv-accent)">{c.campaign.name}</span>}
        <span className={`block truncate text-[13px] ${unread ? "font-semibold text-(--nv-text)" : "text-(--nv-text-2)"}`}>
          {c.last ? `${c.last.mine ? "Tu: " : ""}${c.last.body}` : "Sem mensagens"}
        </span>
      </span>
      {unread && (
        <span
          aria-label={`${c.unread} por ler`}
          className="flex h-[22px] min-w-[22px] shrink-0 items-center justify-center rounded-full bg-nuvi px-1.5 text-[11.5px] font-bold text-white tabular-nums"
        >
          {c.unread > 99 ? "99+" : c.unread}
        </span>
      )}
    </Link>
  );
}

export default function MessagesView() {
  const { data, error, loading, reload } = useConversations();
  const items = data?.items ?? [];

  return (
    <div className="flex flex-col gap-6">
      <PageTitle text="As conversas com as marcas das tuas campanhas.">Mensagens</PageTitle>
      {error && !data ? (
        <Panel>
          <LoadError message={error} onRetry={reload} />
        </Panel>
      ) : loading && !data ? (
        <Panel className="h-40 animate-pulse motion-reduce:animate-none">{null}</Panel>
      ) : items.length === 0 ? (
        <section className={`${ui.card} flex min-h-[340px] flex-col items-center justify-center px-6 py-12 text-center`}>
          <GlassIcon name="chat" size={120} />
          <p className="mt-5 text-[19px] font-bold tracking-[-0.02em]">Ainda sem conversas</p>
          <p className="mt-1 max-w-[360px] text-[13.5px] text-(--nv-text-2)">
            Quando uma marca te escrever, a conversa aparece aqui. Também podes falar com a marca a partir de cada campanha aceite.
          </p>
          <Link href="/criador/campanhas" className={`${ui.secondaryBtn} mt-5`}>
            As minhas campanhas
          </Link>
        </section>
      ) : (
        <Panel className="!p-2">
          {items.map((c) => (
            <Row key={c.id} c={c} />
          ))}
        </Panel>
      )}
    </div>
  );
}
