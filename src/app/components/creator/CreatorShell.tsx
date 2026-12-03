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
  Search01Icon,
  Settings01Icon,
  UserCircleIcon,
  Wallet01Icon,
} from "@hugeicons/core-free-icons";
import { LogoutDialog } from "@/app/components/auth/Logout";
import { SkyBackground } from "./parts";

type Icon = typeof Home03Icon;

const NAV: { href: string; label: string; short?: string; icon: Icon; mobile?: boolean }[] = [
  { href: "/criador", label: "Início", icon: Home03Icon, mobile: true },
  { href: "/criador/explorar", label: "Explorar", icon: Search01Icon, mobile: true },
  { href: "/criador/campanhas", label: "As minhas campanhas", short: "Campanhas", icon: Briefcase01Icon, mobile: true },
  { href: "/criador/mensagens", label: "Mensagens", icon: BubbleChatIcon },
  { href: "/criador/carteira", label: "Carteira", icon: Wallet01Icon, mobile: true },
  { href: "/criador/perfil", label: "Perfil", icon: UserCircleIcon, mobile: true },
  { href: "/criador/conta", label: "Conta", icon: Settings01Icon },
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

export default function CreatorShell({ name, avatar, children }: { name: string; avatar: string | null; children: ReactNode }) {
  const pathname = usePathname() ?? "/criador";
  const [leaving, setLeaving] = useState(false);

  return (
    <div className="nuvi-ui flex min-h-dvh bg-(--nv-panel) font-sans text-(--nv-text)">
      {/* Menu lateral (computador) */}
      <aside aria-label="Menu lateral" className="sticky top-0 hidden h-dvh w-[248px] shrink-0 flex-col border-r border-(--nv-line) bg-(--nv-solid)/70 px-3 py-5 backdrop-blur-xl lg:flex">
        <Link href="/criador" aria-label="Início" className="flex items-center rounded-2xl px-2">
          <Image src="/Logo-icon.svg" alt="" width={250} height={167} priority unoptimized className="h-11 w-auto" />
        </Link>
        <nav aria-label="Navegação principal" className="mt-6 flex-1">
          <ul className="flex flex-col gap-1">
            {NAV.map((item) => {
              const active = isActive(pathname, item.href);
              return (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    aria-current={active ? "page" : undefined}
                    className={`sq flex h-11 items-center gap-3 rounded-[15px] px-3 text-[14.5px] transition-colors ${
                      active
                        ? "bg-[linear-gradient(180deg,#5DB6F5,#0076E8)] font-semibold text-white shadow-[0_8px_20px_-10px_rgba(0,118,232,0.8)]"
                        : "font-medium text-(--nv-text-2) hover:bg-(--nv-fill) hover:text-(--nv-text)"
                    }`}
                  >
                    <HugeiconsIcon icon={item.icon} size={20} strokeWidth={active ? 2 : 1.7} />
                    {item.label}
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>
        <div className="flex flex-col gap-1 border-t border-(--nv-line) pt-3">
          <Link href="/criador/perfil" className="flex items-center gap-2.5 rounded-[15px] p-2 hover:bg-(--nv-fill)">
            <CreatorAvatar name={name} avatar={avatar} />
            <span className="min-w-0 truncate text-[14px] font-semibold">{name}</span>
          </Link>
          <button
            type="button"
            onClick={() => setLeaving(true)}
            aria-haspopup="dialog"
            className="flex h-11 cursor-pointer items-center gap-3 rounded-[15px] px-3 text-[14.5px] font-medium text-(--nv-text-2) hover:bg-(--nv-fill) hover:text-(--nv-text)"
          >
            <HugeiconsIcon icon={Logout01Icon} size={20} strokeWidth={1.7} />
            Sair
          </button>
        </div>
      </aside>

      <div className="relative min-w-0 flex-1">
        <SkyBackground />
        {/* Topo (telemóvel): logótipo, mensagens e conta */}
        <header className="relative z-10 flex items-center justify-between px-4 pt-4 lg:hidden">
          <Link href="/criador" aria-label="Início">
            <Image src="/Logo-icon.svg" alt="" width={250} height={167} priority unoptimized className="h-9 w-auto" />
          </Link>
          <div className="flex items-center gap-2">
            <Link href="/criador/mensagens" aria-label="Mensagens" className="lg-control flex h-10 w-10 items-center justify-center rounded-full">
              <HugeiconsIcon icon={BubbleChatIcon} size={19} strokeWidth={1.8} />
            </Link>
            <Link href="/criador/conta" aria-label="Conta" className="rounded-full">
              <CreatorAvatar name={name} avatar={avatar} size={40} />
            </Link>
          </div>
        </header>
        <main className="relative z-10 mx-auto w-full max-w-[760px] px-4 pt-6 pb-32 sm:px-6 lg:pt-12 lg:pb-16">{children}</main>
      </div>

      {/* Barra em baixo (telemóvel) */}
      <nav
        aria-label="Navegação principal"
        className="fixed inset-x-3 bottom-3 z-40 flex items-center gap-1 rounded-full p-1.5 lg:hidden"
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
              className={`flex h-12 flex-1 flex-col items-center justify-center gap-0.5 rounded-full text-[10px] font-medium transition-colors ${
                active ? "bg-[#4EA7EB]/12 text-[#0076E8] dark:text-[#60B5FF]" : "text-(--nv-text-2)"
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
