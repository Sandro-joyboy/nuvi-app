"use client";

import { useState, type ReactNode } from "react";
import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { HugeiconsIcon } from "@hugeicons/react";
import {
  Briefcase01Icon,
  BubbleChatIcon,
  Home03Icon,
  Logout01Icon,
  Medal01Icon,
  Search01Icon,
  Settings01Icon,
  UserCircleIcon,
  Wallet01Icon,
} from "@hugeicons/core-free-icons";
import { LogoutDialog } from "@/app/components/auth/Logout";
import { levelOf } from "@/lib/creator-model";
import { useEarnings } from "./data";
import { SkyBackground } from "./parts";

type Icon = typeof Home03Icon;

const GROUPS = ["Visão geral", "Trabalho", "Conta"] as const;

const NAV: { href: string; label: string; short?: string; icon: Icon; group: (typeof GROUPS)[number]; mobile?: boolean }[] = [
  { href: "/criador", label: "Início", icon: Home03Icon, group: "Visão geral", mobile: true },
  { href: "/criador/explorar", label: "Explorar", icon: Search01Icon, group: "Visão geral", mobile: true },
  { href: "/criador/campanhas", label: "As minhas campanhas", short: "Campanhas", icon: Briefcase01Icon, group: "Trabalho", mobile: true },
  { href: "/criador/mensagens", label: "Mensagens", icon: BubbleChatIcon, group: "Trabalho" },
  { href: "/criador/carteira", label: "Carteira", icon: Wallet01Icon, group: "Trabalho", mobile: true },
  { href: "/criador/perfil", label: "Perfil", icon: UserCircleIcon, group: "Conta", mobile: true },
  { href: "/criador/conta", label: "Definições", icon: Settings01Icon, group: "Conta" },
];

const isActive = (pathname: string, href: string) =>
  href === "/criador" ? pathname === href : pathname === href || pathname.startsWith(`${href}/`);

/** Foto do criador ou a inicial num círculo azul. */
export function CreatorAvatar({ name, avatar, size = 36 }: { name: string; avatar: string | null; size?: number }) {
  return avatar ? (
    // A foto vem do perfil (data URL já validada no servidor).
    // eslint-disable-next-line @next/next/no-img-element
    <img src={avatar} alt="" width={size} height={size} className="shrink-0 rounded-full object-cover" style={{ width: size, height: size }} />
  ) : (
    <span
      aria-hidden
      className="flex shrink-0 items-center justify-center rounded-full bg-[linear-gradient(180deg,#5DB6F5,#0076E8)] font-bold text-white"
      style={{ width: size, height: size, fontSize: size * 0.42 }}
    >
      {name.trim().charAt(0).toUpperCase() || "N"}
    </span>
  );
}

/** O nível do criador: sobe com os vídeos aprovados pelas marcas. */
function useLevel() {
  const approved = useEarnings().data?.approvedVideos;
  return approved === undefined ? null : { approved, ...levelOf(approved) };
}

function Medal({ color, size = 18 }: { color: string; size?: number }) {
  return (
    <span aria-hidden className="flex shrink-0 items-center justify-center rounded-full" style={{ width: size + 10, height: size + 10, background: `${color}22`, color }}>
      <HugeiconsIcon icon={Medal01Icon} size={size} strokeWidth={2} />
    </span>
  );
}

/** Cartão do nível no fundo do menu, com o que falta para o próximo. */
function LevelCard() {
  const l = useLevel();
  if (!l) return <div className="h-[92px]" />;
  return (
    <Link
      href="/criador/campanhas"
      className="sq block rounded-[18px] bg-(--nv-solid) p-3 shadow-[0_0_0_0.5px_var(--nv-line),0_2px_8px_-4px_var(--nv-shadow)] transition-shadow hover:shadow-[0_0_0_1px_var(--nv-line-strong),0_4px_12px_-6px_var(--nv-shadow)]"
    >
      <span className="flex items-center gap-2.5">
        <Medal color={l.level.color} />
        <span className="min-w-0 flex-1">
          <span className="block text-[13.5px] font-bold">Nível {l.level.label}</span>
          <span className="block truncate text-[12px] text-(--nv-text-3)">
            {l.next ? `${l.left} ${l.left === 1 ? "vídeo aprovado" : "vídeos aprovados"} para ${l.next.label}` : "O nível mais alto"}
          </span>
        </span>
      </span>
      <span aria-hidden className="mt-2.5 block h-1.5 overflow-hidden rounded-full bg-(--nv-fill)">
        <span className="block h-full rounded-full bg-[#0076E8] dark:bg-[#4EA7EB]" style={{ width: `${Math.max(4, l.progress * 100)}%` }} />
      </span>
    </Link>
  );
}

/** O mesmo nível em pequeno, no topo. */
function LevelPill() {
  const l = useLevel();
  if (!l) return null;
  return (
    <Link
      href="/criador/campanhas"
      aria-label={`Nível ${l.level.label}, ${l.approved} ${l.approved === 1 ? "vídeo aprovado" : "vídeos aprovados"}`}
      title={l.next ? `Faltam ${l.left} para ${l.next.label}` : "Nível mais alto"}
      className="lg-control sq flex h-11 shrink-0 items-center gap-2 rounded-full pr-4 pl-1.5 text-[13.5px] font-semibold text-(--nv-text)"
    >
      <Medal color={l.level.color} size={16} />
      {l.level.label}
      <span className="font-medium text-(--nv-text-3) tabular-nums">· {l.approved}</span>
    </Link>
  );
}

/** Botão redondo do cabeçalho, igual ao do painel da marca. */
const iconButton =
  "lg-control relative flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-full text-(--nv-text-2) hover:text-(--nv-text)";

export default function CreatorShell({ name, avatar, children }: { name: string; avatar: string | null; children: ReactNode }) {
  const pathname = usePathname() ?? "/criador";
  const [leaving, setLeaving] = useState(false);

  return (
    <div className="nuvi-dash flex min-h-dvh w-full bg-(--nv-bg) font-sans text-(--nv-text) lg:h-dvh lg:min-h-0 lg:overflow-hidden">
      {/* Menu lateral (computador), como o da marca */}
      <aside aria-label="Menu lateral" className="hidden h-dvh w-[248px] shrink-0 flex-col overflow-hidden px-3 py-4 lg:flex">
        <Link href="/criador" aria-label="Início" className="flex w-fit items-center rounded-2xl pl-1.5">
          <Image src="/Logo-icon.svg" alt="" width={250} height={167} priority unoptimized className="h-11 w-auto max-w-none" />
        </Link>
        <nav aria-label="Navegação principal" className="mt-4 min-h-0 flex-1 overflow-y-auto pb-4 [scrollbar-width:none]">
          {GROUPS.map((group, i) => (
            <div key={group} role="group" aria-label={group} className={i > 0 ? "mt-3" : ""}>
              <p aria-hidden className="px-3 pb-1.5 text-[12px] font-medium text-(--nv-text-3)">
                {group}
              </p>
              <ul className="flex flex-col gap-0.5 px-0.5">
                {NAV.filter((item) => item.group === group).map((item) => {
                  const active = isActive(pathname, item.href);
                  return (
                    <li key={item.href}>
                      <Link
                        href={item.href}
                        aria-current={active ? "page" : undefined}
                        className={`sq flex h-10 items-center gap-3 rounded-[14px] px-3 text-[14px] whitespace-nowrap transition-colors ${
                          active
                            ? "bg-(--nv-solid) font-semibold text-(--nv-text) shadow-[0_0_0_0.5px_var(--nv-line),0_2px_6px_-2px_var(--nv-shadow)]"
                            : "font-medium text-(--nv-text-2) hover:bg-(--nv-fill) hover:text-(--nv-text)"
                        }`}
                      >
                        <HugeiconsIcon
                          icon={item.icon}
                          size={20}
                          strokeWidth={active ? 2 : 1.6}
                          className={`shrink-0 ${active ? "text-[#0076E8] dark:text-[#60B5FF]" : ""}`}
                        />
                        <span className="truncate">{item.label}</span>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </nav>
        <div className="flex shrink-0 flex-col gap-1 pt-2">
          <div className="mb-2">
            <LevelCard />
          </div>
          <Link href="/criador/perfil" className="flex w-full items-center gap-2.5 rounded-[16px] p-1.5 text-left transition-colors hover:bg-(--nv-fill)">
            <CreatorAvatar name={name} avatar={avatar} size={32} />
            <span className="min-w-0 flex-1 truncate text-[13.5px] text-(--nv-text-3)">
              <span className="font-semibold text-(--nv-text)">{name}</span> · Criador
            </span>
          </Link>
          <button
            type="button"
            onClick={() => setLeaving(true)}
            aria-haspopup="dialog"
            className="sq flex h-10 cursor-pointer items-center gap-3 rounded-[14px] px-3 text-[14px] font-medium text-(--nv-text-2) transition-colors hover:bg-(--nv-fill) hover:text-(--nv-text)"
          >
            <HugeiconsIcon icon={Logout01Icon} size={20} strokeWidth={1.6} />
            Sair
          </button>
        </div>
      </aside>

      {/* Painel principal: cartão flutuante, como no painel da marca */}
      <div className="flex min-w-0 flex-1 flex-col lg:py-2 lg:pr-2">
        <div className="sq relative flex min-h-dvh flex-1 flex-col overflow-clip bg-(--nv-panel) lg:min-h-0 lg:overflow-hidden lg:rounded-[32px] lg:shadow-[0_0_0_0.5px_rgba(15,23,42,0.08),0_10px_40px_-20px_rgba(15,23,42,0.18)]">
          <div className="nuvi-scroll relative flex flex-1 flex-col lg:min-h-0 lg:overflow-y-auto">
            <SkyBackground />
            <header className="relative z-30 px-4 py-4 sm:px-6 lg:px-8">
              <div className="mx-auto flex max-w-[760px] items-center justify-end gap-2.5">
                <Link href="/criador" aria-label="Início" className="mr-auto lg:hidden">
                  <Image src="/Logo-icon.svg" alt="" width={250} height={167} priority unoptimized className="h-9 w-auto" />
                </Link>
                <LevelPill />
                <Link href="/criador/explorar" aria-label="Explorar campanhas" title="Explorar campanhas" className={`${iconButton} hidden lg:flex`}>
                  <HugeiconsIcon icon={Search01Icon} size={19} strokeWidth={1.8} />
                </Link>
                <Link href="/criador/mensagens" aria-label="Mensagens" title="Mensagens" className={iconButton}>
                  <HugeiconsIcon icon={BubbleChatIcon} size={19} strokeWidth={1.8} />
                </Link>
                <Link
                  href="/criador/conta"
                  aria-label="Conta"
                  title="Conta"
                  className="shrink-0 rounded-full shadow-[0_0_0_0.5px_var(--nv-line-strong),0_2px_6px_-2px_var(--nv-shadow)] transition-transform duration-300 active:scale-95"
                >
                  <CreatorAvatar name={name} avatar={avatar} size={44} />
                </Link>
              </div>
            </header>
            <main className="relative z-10 mx-auto w-full max-w-[760px] flex-1 px-4 pt-2 pb-32 sm:px-6 lg:pb-12">{children}</main>
          </div>
        </div>
      </div>

      {/* Barra em baixo (telemóvel), igual à da marca */}
      <nav
        aria-label="Navegação principal"
        className="fixed inset-x-3 bottom-3 z-40 flex items-center gap-1 rounded-full px-1.5 py-1.5 lg:hidden"
        style={{
          background: "var(--nv-tab-rest)",
          backdropFilter: "blur(16px) saturate(160%)",
          WebkitBackdropFilter: "blur(16px) saturate(160%)",
          boxShadow: "inset 0 1px 0 var(--nv-glass-edge), 0 0 0 0.5px var(--nv-hairline), 0 8px 24px -12px var(--nv-shadow)",
        }}
      >
        {NAV.filter((i) => i.mobile).map((item) => {
          const active = isActive(pathname, item.href);
          return (
            <Link
              key={item.href}
              href={item.href}
              aria-current={active ? "page" : undefined}
              className={`relative flex h-12 flex-1 cursor-pointer flex-col items-center justify-center gap-0.5 rounded-full text-[10px] font-medium transition-colors ${
                active ? "bg-[#4EA7EB]/10 text-[#0076E8] dark:text-[#60B5FF]" : "text-(--nv-text-2)"
              }`}
            >
              <HugeiconsIcon icon={item.icon} size={21} strokeWidth={active ? 1.9 : 1.6} />
              {item.short ?? item.label}
            </Link>
          );
        })}
      </nav>

      {leaving && <LogoutDialog onClose={() => setLeaving(false)} />}
    </div>
  );
}
