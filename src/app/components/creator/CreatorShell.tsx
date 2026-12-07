"use client";

import { OfflineBanner, Toaster } from "@/app/components/feedback";
import { SessionExpiredDialog } from "@/app/components/session";
import { useEffect, useRef, useState, type ReactNode } from "react";
import Image from "next/image";
import NuviLogo from "@/app/components/NuviLogo";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { HugeiconsIcon } from "@hugeicons/react";
import {
  ArrowRight01Icon,
  Briefcase01Icon,
  BubbleChatIcon,
  Home03Icon,
  Logout01Icon,
  FireIcon,
  Note01Icon,
  Notification02Icon,
  StarIcon,
  Search01Icon,
  UserCircleIcon,
  Settings01Icon,
} from "@hugeicons/core-free-icons";
import type { JiggiconComponent } from "jiggicons-react";
import Briefcase from "jiggicons-react/icons/briefcase";
import Emoji from "jiggicons-react/icons/emoji";
import Folder from "jiggicons-react/icons/folder";
import Glasses from "jiggicons-react/icons/glasses";
import Home from "jiggicons-react/icons/home";
import Key from "jiggicons-react/icons/key";
import Message from "jiggicons-react/icons/message";
import { LogoutDialog } from "@/app/components/auth/Logout";
import { levelOf, profileSteps } from "@/lib/creator-model";
import { useEarnings, useProfile } from "./data";
import { LevelGem, Progress, UpgradeCrown, upgradeCard } from "./parts";
import Sky from "./Sky";
import AppTeaser from "./AppTeaser";
import ShareDock from "./ShareDock";

type Icon = typeof Home03Icon;

const NAV: {
  href: string;
  label: string;
  short?: string;
  icon: Icon;
  /** Ícone de vidro da Jiggicons, no menu lateral do computador. */
  glass: JiggiconComponent;
  mobile?: boolean;
}[] = [
  { href: "/criador", label: "Início", icon: Home03Icon, glass: Home, mobile: true },
  {
    href: "/criador/explorar",
    label: "Explorar",
    icon: Search01Icon,
    glass: Glasses,
    mobile: true,
  },
  {
    href: "/criador/campanhas",
    label: "As minhas campanhas",
    short: "Campanhas",
    icon: Briefcase01Icon,
    glass: Briefcase,
    mobile: true,
  },
  { href: "/criador/mensagens", label: "Mensagens", icon: BubbleChatIcon, glass: Message, mobile: true },
  {
    href: "/criador/perfil",
    label: "Perfil",
    icon: UserCircleIcon,
    glass: Emoji,
    mobile: true,
  },
  { href: "/criador/conta", label: "Conta", icon: Settings01Icon, glass: Key },
  { href: "/criador/portfolio", label: "Portfólio", icon: Note01Icon, glass: Folder },
];

// O Perfil tem três separadores: Perfil, Dinheiro (/criador/carteira) e Progresso (/criador/nivel).
const PROFILE_TABS = ["/criador/perfil", "/criador/carteira", "/criador/nivel"];
const isActive = (pathname: string, href: string) =>
  href === "/criador"
    ? pathname === href
    : href === "/criador/perfil"
      ? PROFILE_TABS.some((t) => pathname === t || pathname.startsWith(`${t}/`))
      : pathname === href || pathname.startsWith(`${href}/`);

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

/** Cartão do nível no fundo do menu, com o que falta para o próximo. */
function LevelCard() {
  const l = useLevel();
  if (!l) return <div className="h-[84px]" />;
  return (
    <Link
      href="/criador/nivel"
      className="sq flex items-center gap-3 rounded-[18px] bg-(--nv-solid) p-3.5 shadow-[0_0_0_1px_var(--nv-line),0_6px_16px_-10px_var(--nv-shadow)] transition-shadow hover:shadow-[0_0_0_1px_var(--nv-line-strong),0_8px_20px_-10px_var(--nv-shadow)]"
    >
      <LevelGem color={l.level.color} size={34} />
      <span className="min-w-0 flex-1">
        <span className="block text-[14.5px] font-bold">Nível {l.level.label}</span>
        <Progress value={l.progress} label={`Progresso para ${l.next?.label ?? "o nível mais alto"}`} className="mt-1.5 !h-1.5" />
        <span className="mt-1 block truncate text-[11.5px] text-(--nv-text-2)">
          {l.next ? `${l.left} ${l.left === 1 ? "vídeo" : "vídeos"} para ${l.next.label}` : "O nível mais alto"}
        </span>
      </span>
      <HugeiconsIcon icon={ArrowRight01Icon} size={16} strokeWidth={2} className="shrink-0 text-(--nv-text-2)" />
    </Link>
  );
}

/** Acima do nível: o que falta no perfil, com a percentagem. Some quando o perfil está completo. */
function ProfileCard({ pathname }: { pathname: string }) {
  const { data, reload } = useProfile();
  // Ao voltar de guardar o perfil, a percentagem acompanha.
  useEffect(() => {
    reload();
  }, [pathname, reload]);
  const profile = data?.profile;
  if (!profile) return null;
  const steps = profileSteps(profile);
  const missing = steps.filter((x) => !x.done);
  if (!missing.length) return null;
  return (
    <Link
      href="/criador/conta"
      aria-label={`Melhorar o perfil: falta ${missing[0].label.toLowerCase()}`}
      className={`${upgradeCard} flex items-center gap-3 p-3.5 transition-shadow hover:shadow-[0_0_0_1px_#EFCB73]`}
    >
      <UpgradeCrown />
      <span className="min-w-0 flex-1">
        <span className="block truncate text-[14.5px] font-bold">Melhora o perfil</span>
        <span className="mt-0.5 block truncate text-[11.5px] text-(--nv-text-2)">Adiciona {missing[0].label.toLowerCase()}</span>
      </span>
      <HugeiconsIcon icon={ArrowRight01Icon} size={16} strokeWidth={2} className="shrink-0 text-(--nv-text-2)" />
    </Link>
  );
}

const pill =
  "sq flex h-[38px] shrink-0 items-center gap-1.5 rounded-full bg-(--nv-solid) px-3 text-[14px] font-semibold text-(--nv-text) shadow-[0_0_0_1px_var(--nv-line-strong),0_2px_6px_-2px_var(--nv-shadow)] transition-shadow hover:shadow-[0_0_0_1px_var(--nv-text-3),0_3px_8px_-3px_var(--nv-shadow)]";

/** Número por ler, no canto de um item do menu. */
function Count({ n, className = "" }: { n: number; className?: string }) {
  if (!n) return null;
  return (
    <span
      className={`flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-[#FF3B30] px-1 text-[10.5px] font-bold text-white tabular-nums ring-2 ring-(--nv-solid) ${className}`}
    >
      {n > 9 ? "9+" : n}
    </span>
  );
}

/** Nível, avaliação e sequência de dias, no topo. Só números reais. */
function TopPills({ earnings: d }: { earnings: ReturnType<typeof useEarnings>["data"] }) {
  if (!d) return null;
  const { level, next, left } = levelOf(d.approvedVideos);
  const rated = d.ratings > 0;
  return (
    <>
      <Link
        href="/criador/perfil"
        className={pill}
        aria-label={`Nível ${level.label}, ${d.approvedVideos} ${d.approvedVideos === 1 ? "vídeo aprovado" : "vídeos aprovados"}`}
        title={next ? `Faltam ${left} vídeos aprovados para ${next.label}` : "Nível mais alto"}
      >
        <LevelGem color={level.color} />
        <span className="hidden sm:inline">{level.label}</span>
      </Link>
      <Link
        href="/criador/perfil"
        className={`${pill} hidden sm:flex`}
        title={
          rated ? `${d.rating} em 5, em ${d.ratings} ${d.ratings === 1 ? "avaliação" : "avaliações"} das marcas` : "Ainda sem avaliações das marcas"
        }
        aria-label={rated ? `Avaliação: ${d.rating} em 5` : "Avaliação: ainda sem avaliações"}
      >
        <HugeiconsIcon icon={StarIcon} size={19} strokeWidth={2} className="text-[#FFB800]" />
        <span className={`tabular-nums ${rated ? "" : "text-(--nv-text-2)"}`}>{rated ? d.rating.toLocaleString("pt-PT") : "—"}</span>
      </Link>
      <Link
        href="/criador/ofensiva"
        className={pill}
        title={
          d.streakDays
            ? `${d.streakDays} ${d.streakDays === 1 ? "dia seguido" : "dias seguidos"} a entregar vídeos`
            : "Entrega um vídeo para começar a sequência"
        }
        aria-label={`Ofensiva: ${d.streakDays} ${d.streakDays === 1 ? "dia" : "dias"}`}
      >
        <HugeiconsIcon icon={FireIcon} size={19} strokeWidth={2} className={d.streakDays ? "text-[#FF6A00]" : "text-[#FF6A00]/60"} />
        <span className="tabular-nums">{d.streakDays}</span>
      </Link>
      <Link
        href="/criador/atividade"
        aria-label={d.unread ? `Atividade: ${d.unread} por ler` : "Atividade"}
        title="Atividade"
        className={`${pill} relative !w-[38px] justify-center !px-0`}
      >
        <HugeiconsIcon icon={Notification02Icon} size={19} strokeWidth={1.9} />
        <Count n={d.unread} className="absolute -top-1 -right-1" />
      </Link>
    </>
  );
}

/** A foto no canto: abre o menu com Perfil, Portfólio, Conta e Sair. */
function AvatarMenu({ name, avatar, onLeave }: { name: string; avatar: string | null; onLeave: () => void }) {
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const pathname = usePathname();
  useEffect(() => {
    if (!open) return;
    const away = (e: PointerEvent) => !box.current?.contains(e.target as Node) && setOpen(false);
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("pointerdown", away);
    document.addEventListener("keydown", esc);
    return () => {
      document.removeEventListener("pointerdown", away);
      document.removeEventListener("keydown", esc);
    };
  }, [open]);
  // Mudar de página fecha o menu.
  const [seen, setSeen] = useState(pathname);
  if (seen !== pathname) {
    setSeen(pathname);
    setOpen(false);
  }
  const item = "flex h-11 items-center gap-3 rounded-[12px] px-3 text-[14.5px] font-semibold transition-colors hover:bg-(--nv-fill)";
  return (
    <div ref={box} className="relative shrink-0">
      <button
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label="A tua conta"
        onClick={() => setOpen((v) => !v)}
        className="block cursor-pointer rounded-full shadow-[0_0_0_2px_var(--nv-solid),0_2px_8px_-2px_var(--nv-shadow)] transition-transform duration-300 active:scale-95"
      >
        <CreatorAvatar name={name} avatar={avatar} size={38} />
      </button>
      {open && (
        <div
          role="menu"
          className="nuvi-pop sq absolute top-[calc(100%+10px)] right-0 z-50 w-[236px] origin-top-right rounded-[20px] bg-(--nv-solid) p-1.5 shadow-[0_0_0_1px_var(--nv-line),0_18px_40px_-16px_var(--nv-shadow)]"
        >
          <div className="flex items-center gap-3 px-3 pt-2.5 pb-3">
            <CreatorAvatar name={name} avatar={avatar} size={40} />
            <span className="min-w-0 truncate text-[15px] font-bold">{name}</span>
          </div>
          <div className="border-t border-(--nv-line) pt-1.5">
            <Link role="menuitem" href="/criador/perfil" className={item}>
              <HugeiconsIcon icon={UserCircleIcon} size={20} strokeWidth={1.8} className="text-(--nv-text-2)" /> Perfil
            </Link>
            <Link role="menuitem" href="/criador/portfolio" className={item}>
              <HugeiconsIcon icon={Note01Icon} size={20} strokeWidth={1.8} className="text-(--nv-text-2)" /> Portfólio
            </Link>
            <Link role="menuitem" href="/criador/conta" className={item}>
              <HugeiconsIcon icon={Settings01Icon} size={20} strokeWidth={1.8} className="text-(--nv-text-2)" /> Conta
            </Link>
            <button
              type="button"
              role="menuitem"
              onClick={() => {
                setOpen(false);
                onLeave();
              }}
              className={`${item} w-full cursor-pointer text-[#D70015] dark:text-[#FF6961]`}
            >
              <HugeiconsIcon icon={Logout01Icon} size={20} strokeWidth={1.8} /> Sair
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

/** Grupos do menu lateral, como na área da marca. */
const GROUPS: { label: string; hrefs: string[] }[] = [
  { label: "Trabalho", hrefs: ["/criador", "/criador/explorar", "/criador/campanhas", "/criador/mensagens"] },
  { label: "Tu", hrefs: ["/criador/perfil", "/criador/portfolio", "/criador/conta"] },
];

export default function CreatorShell({ name, avatar, children }: { name: string; avatar: string | null; children: ReactNode }) {
  const pathname = usePathname() ?? "/criador";
  const [leaving, setLeaving] = useState(false);
  const earnings = useEarnings();
  const d = earnings.data;
  // O que está à espera do criador, em cada secção: como as mensagens por ler.
  const counts: Record<string, number> = {
    "/criador/explorar": d?.invites ?? 0,
    "/criador/campanhas": d?.todo.length ?? 0,
    "/criador/mensagens": d?.unreadMessages ?? 0,
  };
  const badgeOf = (href: string) => counts[href] ?? 0;

  // No computador o conteúdo desliza dentro do cartão: ao mudar de página, volta ao topo.
  const scroller = useRef<HTMLDivElement>(null);
  useEffect(() => {
    scroller.current?.scrollTo({ top: 0 });
  }, [pathname]);

  return (
    <div className="nuvi-dash relative flex min-h-dvh w-full bg-(--nv-bg) font-sans text-(--nv-text) lg:h-dvh lg:min-h-0 lg:overflow-hidden">
      {/* Menu lateral (computador): sobre o fundo, com grupos e o que está por fazer */}
      <aside aria-label="Menu lateral" className="z-20 hidden h-dvh w-[248px] shrink-0 flex-col px-3 pt-4 pb-4 lg:flex">
        <Link href="/criador" aria-label="Nuvi, Início" className="flex h-11 w-fit items-center rounded-xl px-2">
          <NuviLogo height={17} cloudOnly />
        </Link>
        <nav aria-label="Navegação principal" className="mt-4 min-h-0 flex-1 overflow-y-auto [scrollbar-width:none]">
          {GROUPS.map((g, gi) => (
            <div key={g.label} role="group" aria-label={g.label} className={gi > 0 ? "mt-4" : ""}>
              <p aria-hidden className="px-3 pb-1.5 text-[12px] font-medium text-(--nv-text-3)">
                {g.label}
              </p>
              <ul className="flex flex-col gap-0.5">
                {NAV.filter((i) => g.hrefs.includes(i.href)).map((item) => {
                  const active = isActive(pathname, item.href);
                  const n = badgeOf(item.href);
                  return (
                    <li key={item.href}>
                      <Link
                        href={item.href}
                        aria-current={active ? "page" : undefined}
                        aria-label={n ? `${item.label} (${n})` : undefined}
                        className={`sq flex h-10 items-center gap-3 rounded-[14px] px-3 text-[14.5px] whitespace-nowrap transition-colors ${
                          active
                            ? "bg-(--nv-solid) font-semibold text-(--nv-text) shadow-[0_0_0_0.5px_var(--nv-line),0_2px_6px_-2px_var(--nv-shadow)]"
                            : "font-medium text-(--nv-text-2) hover:bg-(--nv-fill) hover:text-(--nv-text)"
                        }`}
                      >
                        <item.glass variant="glass" size={22} className="shrink-0" />
                        <span className="truncate">{item.label}</span>
                        {n > 0 && (
                          <span className="ml-auto flex h-[22px] min-w-[22px] shrink-0 items-center justify-center rounded-full bg-[#0076E8] px-1.5 text-[11.5px] font-semibold text-white tabular-nums">
                            {n > 99 ? "99+" : n}
                          </span>
                        )}
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </nav>
        <div className="flex shrink-0 flex-col gap-2 pt-3">
          <ProfileCard pathname={pathname} />
          <LevelCard />
          <button
            type="button"
            onClick={() => setLeaving(true)}
            aria-haspopup="dialog"
            className="flex h-10 cursor-pointer items-center gap-3 rounded-[14px] px-3 text-[14.5px] font-medium text-(--nv-text-2) transition-colors hover:bg-(--nv-fill) hover:text-(--nv-text)"
          >
            <HugeiconsIcon icon={Logout01Icon} size={20} strokeWidth={1.7} />
            Sair
          </button>
        </div>
      </aside>

      {/* Área principal: no computador, um cartão arredondado com o céu da Nuvi parado por trás */}
      <div className="flex min-w-0 flex-1 flex-col lg:py-2 lg:pr-2">
        <div className="sq relative flex flex-1 flex-col lg:min-h-0 lg:overflow-hidden lg:rounded-[32px] lg:shadow-[0_0_0_0.5px_rgba(15,23,42,0.08),0_10px_40px_-20px_rgba(15,23,42,0.18)]">
          <Sky />
          <div ref={scroller} className="nuvi-scroll relative flex flex-1 flex-col lg:min-h-0 lg:overflow-y-auto">
            <header className="relative z-30 px-4 py-4 sm:px-6 lg:px-8">
              <div className="mx-auto flex max-w-[820px] items-center justify-end gap-2">
                <Link href="/criador" aria-label="Início" className="mr-auto lg:hidden">
                  <Image src="/nuvi-logo-cloud.png" alt="" width={44} height={27} priority className="h-[27px] w-11" />
                </Link>
                <TopPills earnings={earnings.data} />
                <AvatarMenu name={name} avatar={avatar} onLeave={() => setLeaving(true)} />
              </div>
            </header>
            <main className="relative z-10 mx-auto w-full max-w-[720px] px-4 pt-4 pb-32 sm:px-6 lg:pb-16">{children}</main>
          </div>
        </div>
      </div>

      {/* Barra em baixo (telemóvel) */}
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
                active ? "bg-nuvi font-semibold text-white shadow-[inset_0_0_10px_rgba(255,255,255,0.4)]" : "text-(--nv-text)"
              }`}
            >
              <HugeiconsIcon icon={item.icon} size={21} strokeWidth={active ? 1.9 : 1.6} />
              {item.short ?? item.label}
              <Count n={badgeOf(item.href)} className="absolute top-1 right-[calc(50%-20px)]" />
            </Link>
          );
        })}
      </nav>

      {leaving && <LogoutDialog onClose={() => setLeaving(false)} />}
      <AppTeaser />
      <ShareDock />
      <Toaster />
      <OfflineBanner />
      <SessionExpiredDialog />
    </div>
  );
}
