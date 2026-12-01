"use client";

// Listas dos cartões do Início, para quando há dados. Sem dados, o Início mostra os estados vazios.
import Link from "next/link";
import type { ReactNode } from "react";
import { HugeiconsIcon } from "@hugeicons/react";
import {
  ArrowRight01Icon,
  AttachmentIcon,
  BubbleChatIcon,
  DollarCircleIcon,
  FileAddIcon,
  Film01Icon,
  Video01Icon,
} from "@hugeicons/core-free-icons";
import { useDashboard } from "./dashboard-context";
import { fmtCompact, timeAgo, type Activity, type ActivityKind, type TopPost } from "./home-data";
import type { Submission } from "./inbox";
import { PersonAvatar, platformName } from "./inbox-ui";
import { fmtListTime, type Conversation } from "./messages";

type Icon = typeof Film01Icon;

const list = "mt-3 flex flex-col divide-y divide-(--nv-line)";
const row = "-mx-2 flex items-center gap-3 rounded-[14px] px-2 py-2.5 transition-colors hover:bg-(--nv-fill)";

const Chevron = () => <HugeiconsIcon icon={ArrowRight01Icon} size={16} strokeWidth={2} className="shrink-0 text-(--nv-text-3)" />;

function Count({ n }: { n: number }) {
  return (
    <span className="flex h-[22px] min-w-[22px] shrink-0 items-center justify-center rounded-full bg-[#0076E8] px-1.5 text-[11.5px] font-semibold text-white tabular-nums">
      {n > 99 ? "99+" : n}
    </span>
  );
}

function IconTile({ icon }: { icon: Icon }) {
  return (
    <span aria-hidden className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[11px] bg-(--nv-accent-soft) text-[#4EA7EB]">
      <HugeiconsIcon icon={icon} size={18} strokeWidth={1.8} />
    </span>
  );
}

function Thumb({ src }: { src?: string }) {
  return (
    <span className="flex h-12 w-9 shrink-0 items-center justify-center overflow-hidden rounded-[9px] bg-(--nv-tile) text-(--nv-text-3)">
      {src ? (
        // eslint-disable-next-line @next/next/no-img-element -- a origem das imagens ainda não está definida
        <img src={src} alt="" loading="lazy" className="h-full w-full object-cover" />
      ) : (
        <HugeiconsIcon icon={Video01Icon} size={16} strokeWidth={1.8} />
      )}
    </span>
  );
}

function Lines({ title, detail }: { title: ReactNode; detail: string }) {
  return (
    <span className="min-w-0 flex-1">
      <span className="block truncate text-[14px] font-semibold text-(--nv-text)">{title}</span>
      <span className="block truncate text-[12.5px] text-(--nv-text-2)">{detail}</span>
    </span>
  );
}

/* ---------------- Atenção ---------------- */

export interface AttentionCounts {
  candidatos: number;
  pedidos: number;
  entregas: number;
  mensagens: number;
  pagamentos: number;
}

const ATTENTION: { key: keyof AttentionCounts; label: string; icon: Icon }[] = [
  { key: "candidatos", label: "Candidatos por decidir", icon: AttachmentIcon },
  { key: "pedidos", label: "Pedidos por aprovar", icon: FileAddIcon },
  { key: "entregas", label: "Vídeos por rever", icon: Film01Icon },
  { key: "mensagens", label: "Mensagens por ler", icon: BubbleChatIcon },
  { key: "pagamentos", label: "Pagamentos por fazer", icon: DollarCircleIcon },
];

export function AttentionList({ counts }: { counts: AttentionCounts }) {
  return (
    <ul className={list}>
      {ATTENTION.filter((a) => counts[a.key] > 0).map((a) => (
        <li key={a.key}>
          <Link href={`/painel/${a.key}`} className={row}>
            <IconTile icon={a.icon} />
            <span className="min-w-0 flex-1 truncate text-[14px] font-semibold">{a.label}</span>
            <Count n={counts[a.key]} />
            <Chevron />
          </Link>
        </li>
      ))}
    </ul>
  );
}

/* ---------------- Top conteúdos ---------------- */

const MEDALS = ["bg-[#FFE7B3] text-[#7A4B00]", "bg-[#E3E7ED] text-[#3C4654]", "bg-[#FFD9C2] text-[#8A3A0B]"];

export function TopPostsList({ posts }: { posts: TopPost[] }) {
  return (
    <ol className={list}>
      {posts.map((p, i) => (
        <li key={p.id} className="flex items-center gap-3 py-2.5">
          <span
            className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[12px] font-bold tabular-nums ${
              MEDALS[i] ?? "bg-(--nv-fill) text-(--nv-text-2)"
            }`}
          >
            {i + 1}
          </span>
          <Thumb src={p.thumb} />
          <Lines title={p.title} detail={`@${p.handle} · ${platformName(p.platform)}`} />
          <span className="shrink-0 text-right">
            <span className="block text-[14px] font-bold text-(--nv-text) tabular-nums">{fmtCompact(p.views)}</span>
            <span className="block text-[11.5px] text-(--nv-text-2)">{p.views === 1 ? "visualização" : "visualizações"}</span>
          </span>
        </li>
      ))}
    </ol>
  );
}

/* ---------------- Novas entregas ---------------- */

export function NewSubmissionsList({ items }: { items: Submission[] }) {
  return (
    <ul className={list}>
      {items.map((s) => (
        <li key={s.id}>
          <Link href="/painel/entregas" className={row}>
            <Thumb src={s.versions[s.versions.length - 1].poster} />
            <Lines title={s.creator.name} detail={`${s.campaign.name} · ${s.title}`} />
            <span className="shrink-0 text-[12px] text-(--nv-text-2)">{timeAgo(s.submittedAt)}</span>
            <Chevron />
          </Link>
        </li>
      ))}
    </ul>
  );
}

/* ---------------- Mensagens ---------------- */

export function MessagesList({ items }: { items: Conversation[] }) {
  const { setOpenConvo } = useDashboard();
  return (
    <ul className={list}>
      {items.map((c) => {
        const last = c.messages.at(-1);
        return (
          <li key={c.id}>
            <Link href="/painel/mensagens" onClick={() => setOpenConvo(c.id)} className={row}>
              <PersonAvatar person={{ name: c.name, handle: c.handle }} size={36} />
              <Lines title={c.name} detail={last ? `${last.mine ? "Tu: " : ""}${last.body}` : c.handle} />
              <span className="flex shrink-0 flex-col items-end gap-1">
                <span className={`text-[12px] ${c.unread > 0 ? "font-semibold text-[#0062C4] dark:text-[#60B5FF]" : "text-(--nv-text-2)"}`}>
                  {fmtListTime(c.updatedAt)}
                </span>
                {c.unread > 0 && <Count n={c.unread} />}
              </span>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

/* ---------------- Atividade ---------------- */

/** Ícone de cada atividade e a página que abre. */
const KINDS: Record<ActivityKind, { icon: Icon; href: string }> = {
  publicacao: { icon: Video01Icon, href: "/painel/analises" },
  candidato: { icon: AttachmentIcon, href: "/painel/candidatos" },
  pedido: { icon: FileAddIcon, href: "/painel/pedidos" },
  entrega: { icon: Film01Icon, href: "/painel/entregas" },
  pagamento: { icon: DollarCircleIcon, href: "/painel/pagamentos" },
};

export function ActivityList({ items }: { items: Activity[] }) {
  return (
    <ul className={`${list} -mr-2 max-h-[330px] overflow-y-auto pr-2 pl-2 -ml-2 [scrollbar-width:thin]`}>
      {items.map((a) => (
        <li key={a.id}>
          <Link href={KINDS[a.kind].href} className={row}>
            <IconTile icon={KINDS[a.kind].icon} />
            <Lines title={a.title} detail={a.detail} />
            <span className="shrink-0 text-[12px] text-(--nv-text-2)">{timeAgo(a.at)}</span>
            <Chevron />
          </Link>
        </li>
      ))}
    </ul>
  );
}
