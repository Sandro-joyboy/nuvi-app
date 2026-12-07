"use client";

import { useEffect, useRef, useState } from "react";
import { HugeiconsIcon } from "@hugeicons/react";
import {
  ArrowDown01Icon,
  AttachmentIcon,
  BubbleChatIcon,
  ChartColumnIcon,
  Clock01Icon,
  DiscoverCircleIcon,
  DollarCircleIcon,
  FileAddIcon,
  Film01Icon,
  Globe02Icon,
  Home03Icon,
  MoreHorizontalIcon,
  Settings01Icon,
  SidebarLeftIcon,
  StarIcon,
  CrownIcon,
  UserMultipleIcon,
} from "@hugeicons/core-free-icons";
import type { JiggiconComponent } from "jiggicons-react";
import Camera from "jiggicons-react/icons/camera";
import Emoji from "jiggicons-react/icons/emoji";
import Glasses from "jiggicons-react/icons/glasses";
import Handshake from "jiggicons-react/icons/handshake";
import Home from "jiggicons-react/icons/home";
import Mail from "jiggicons-react/icons/mail";
import Megaphone from "jiggicons-react/icons/megaphone";
import Message from "jiggicons-react/icons/message";
import Money from "jiggicons-react/icons/money";
import Rocket from "jiggicons-react/icons/rocket";
import NuviLogo from "@/app/components/NuviLogo";
import Link from "next/link";
import { useInboxCounts } from "./inbox";
import { useUnreadCount } from "./messages";
import { useTrial, type Trial } from "./trial";

export type NavKey =
  | "inicio"
  | "descobrir"
  | "criadores"
  | "campanhas"
  | "candidatos"
  | "pedidos"
  | "entregas"
  | "mensagens"
  | "anuncios"
  | "analises"
  | "pagamentos"
  | "definicoes";

const NAV_GROUPS = ["Visão geral", "Gerir", "Negócio"] as const;

interface NavItem {
  key: Exclude<NavKey, "definicoes">;
  label: string;
  icon: typeof DiscoverCircleIcon;
  /** Ícone de vidro da Jiggicons, no menu lateral do computador. */
  glass: JiggiconComponent;
  group: (typeof NAV_GROUPS)[number];
  badge?: string;
  /** O `badge` é um número (por ler ou por decidir), não um texto como "Em breve". */
  count?: boolean;
  /** Aparece na tab bar mobile; os restantes vão para "Mais". */
  primary?: boolean;
}

export const NAV_ITEMS: NavItem[] = [
  { key: "inicio", label: "Início", icon: Home03Icon, glass: Home, group: "Visão geral" },
  { key: "descobrir", label: "Descobrir", icon: DiscoverCircleIcon, glass: Glasses, group: "Visão geral", primary: true },
  { key: "criadores", label: "Criadores", icon: UserMultipleIcon, glass: Emoji, group: "Visão geral" },
  { key: "campanhas", label: "Campanhas", icon: Globe02Icon, glass: Megaphone, group: "Gerir", primary: true },
  { key: "candidatos", label: "Candidatos", icon: AttachmentIcon, glass: Handshake, group: "Gerir" },
  { key: "pedidos", label: "Pedidos", icon: FileAddIcon, glass: Mail, group: "Gerir" },
  { key: "entregas", label: "Entregas", icon: Film01Icon, glass: Camera, group: "Gerir" },
  { key: "mensagens", label: "Mensagens", icon: BubbleChatIcon, glass: Message, group: "Visão geral", primary: true },
  { key: "analises", label: "Análises", icon: ChartColumnIcon, glass: Rocket, group: "Negócio" },
  { key: "pagamentos", label: "Pagamentos", icon: DollarCircleIcon, glass: Money, group: "Negócio", primary: true },
];

/** Cada secção tem a sua rota: /painel/<chave>; o Início é /painel. */
export const hrefOf = (key: NavKey) => (key === "inicio" ? "/painel" : `/painel/${key}`);

export function navKeyFromPath(pathname: string | null): NavKey {
  const seg = pathname?.split("/")[2];
  if (seg === "definicoes") return "definicoes";
  return NAV_ITEMS.find((i) => i.key === seg)?.key ?? "inicio";
}

/** Os itens do menu, com o número do que está por ler ou por decidir (só quando há algo). */
function useNavItems(): NavItem[] {
  const counts: Partial<Record<NavKey, number>> = { ...useInboxCounts(), mensagens: useUnreadCount() };
  return NAV_ITEMS.map((item) => {
    const n = counts[item.key];
    return n ? { ...item, badge: n > 99 ? "99+" : String(n), count: true } : item;
  });
}

/** Número num círculo azul (cresce para "99+"), ou etiqueta de texto. */
function NavBadge({ item }: { item: NavItem }) {
  if (!item.badge) return null;
  return item.count ? (
    <span className="ml-auto flex h-[22px] min-w-[22px] shrink-0 items-center justify-center rounded-full bg-[#0076E8] px-1.5 text-[11.5px] font-semibold text-white tabular-nums">
      {item.badge}
    </span>
  ) : (
    <span className="ml-auto rounded-full bg-[#4EA7EB] px-2 py-0.5 text-[10.5px] font-semibold text-white">{item.badge}</span>
  );
}

/** O mesmo número em pequeno, no canto do ícone. */
const cornerBadge =
  "absolute flex h-4 min-w-4 items-center justify-center rounded-full bg-[#0076E8] px-1 text-[9.5px] font-bold text-white tabular-nums";

interface SidebarProps {
  active: NavKey;
}

/** Texto do botão do teste, conforme o estado. */
function trialLabel(trial: Trial) {
  if (trial.status === "plan") return trial.plan === "vitalicio" ? "Plano vitalício" : "Nuvi Pro";
  if (trial.status === "active") return `Teste ativo · ${trial.left}`;
  return trial.status === "ended" ? "Teste terminado" : "Testar 1 dia grátis";
}

const trialIcon = (trial: Trial) => (trial.status === "plan" ? CrownIcon : trial.status === "available" ? StarIcon : Clock01Icon);

/** Menu lateral: aberto mostra nomes e grupos; fechado mostra só os ícones. */
export function Sidebar({
  active,
  open,
  onToggle,
  brand,
  avatar,
  accountOpen,
  onAccount,
  onTrial,
}: SidebarProps & {
  open: boolean;
  onToggle: () => void;
  brand: string;
  avatar: React.ReactNode;
  accountOpen: boolean;
  onAccount: () => void;
  onTrial: () => void;
}) {
  const items = useNavItems();
  const trial = useTrial();
  const cta = trialLabel(trial);

  const toggle = (
    <button
      type="button"
      onClick={onToggle}
      aria-expanded={open}
      aria-controls="menu-lateral"
      aria-label={open ? "Fechar menu" : "Abrir menu"}
      title={open ? "Fechar menu" : "Abrir menu"}
      className="flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-[12px] text-(--nv-text-2) transition-colors hover:bg-(--nv-fill) hover:text-(--nv-text)"
    >
      <HugeiconsIcon icon={SidebarLeftIcon} size={19} strokeWidth={1.7} />
    </button>
  );

  return (
    <aside
      aria-label="Menu lateral"
      className={`hidden h-dvh shrink-0 flex-col overflow-hidden py-4 transition-[width] duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] motion-reduce:transition-none lg:flex ${
        open ? "w-[248px] px-3" : "w-[84px] items-center px-2"
      }`}
    >
      {/* Marca + abrir/fechar */}
      <div className={`flex shrink-0 items-center ${open ? "justify-between pl-1.5" : "flex-col gap-2"}`}>
        <Link
          href="/painel"
          aria-label="Início"
          title="Início"
          aria-current={active === "inicio" ? "page" : undefined}
          className={`flex h-11 items-center rounded-2xl text-(--nv-text) ${open ? "px-1.5" : ""}`}
        >
          <NuviLogo height={open ? 17 : 16} cloudOnly />
        </Link>
        {toggle}
      </div>

      {/* Secções */}
      <nav
        id="menu-lateral"
        aria-label="Navegação principal"
        className={`mt-4 min-h-0 flex-1 overflow-x-hidden overflow-y-auto pb-4 [scrollbar-width:none] ${open ? "w-full" : "w-14"}`}
      >
        {NAV_GROUPS.map((group, i) => (
          <div key={group} role="group" aria-label={group} className={i > 0 ? "mt-3" : ""}>
            {open ? (
              <p aria-hidden className="px-3 pb-1.5 text-[12px] font-medium whitespace-nowrap text-(--nv-text-3)">
                {group}
              </p>
            ) : (
              i > 0 && <div aria-hidden className="mx-auto mb-3 h-px w-7 bg-(--nv-line-strong)" />
            )}
            <ul className="flex flex-col gap-0.5 px-0.5">
              {items
                .filter((item) => item.group === group)
                .map((item) => {
                  const isActive = active === item.key;
                  return (
                    <li key={item.key}>
                      <Link
                        href={hrefOf(item.key)}
                        aria-label={open ? undefined : item.badge ? `${item.label} (${item.badge})` : item.label}
                        title={open ? undefined : item.label}
                        aria-current={isActive ? "page" : undefined}
                        className={`sq relative flex h-10 items-center rounded-[14px] text-[14px] whitespace-nowrap transition-colors ${
                          open ? "gap-3 px-3" : "mx-auto w-11 justify-center"
                        } ${
                          isActive
                            ? "bg-(--nv-solid) font-semibold text-(--nv-text) shadow-[0_0_0_0.5px_var(--nv-line),0_2px_6px_-2px_var(--nv-shadow)]"
                            : "font-medium text-(--nv-text-2) hover:bg-(--nv-fill) hover:text-(--nv-text)"
                        }`}
                      >
                        <item.glass variant="glass" size={22} className="shrink-0" />
                        {open && <span className="truncate">{item.label}</span>}
                        {item.badge &&
                          (open ? (
                            <NavBadge item={item} />
                          ) : item.count ? (
                            <span aria-hidden className={`${cornerBadge} top-0.5 right-0`}>
                              {item.badge}
                            </span>
                          ) : (
                            <span aria-hidden className="absolute top-1.5 right-1.5 h-2 w-2 rounded-full bg-[#4EA7EB] ring-2 ring-(--nv-bg)" />
                          ))}
                      </Link>
                    </li>
                  );
                })}
            </ul>
          </div>
        ))}
      </nav>

      {/* Teste de 1 dia + conta */}
      <div className={`flex shrink-0 flex-col gap-3 pt-2 ${open ? "" : "items-center"}`}>
        <button
          type="button"
          onClick={onTrial}
          aria-haspopup="dialog"
          aria-label={open ? undefined : cta}
          title={open ? undefined : cta}
          className={`nuvi-btn-sm sq ${open ? "w-full !px-3" : "!h-10 !w-10 !p-0"}`}
        >
          <HugeiconsIcon icon={trialIcon(trial)} size={17} strokeWidth={2} />
          {open && cta}
        </button>

        <button
          type="button"
          onClick={onAccount}
          aria-label={open ? undefined : "Conta"}
          aria-haspopup="dialog"
          aria-expanded={accountOpen}
          title={open ? undefined : "Conta"}
          className={`flex cursor-pointer items-center transition-colors ${
            open ? "w-full gap-2.5 rounded-[16px] p-1.5 text-left hover:bg-(--nv-fill)" : "rounded-full"
          }`}
        >
          {avatar}
          {open && (
            <>
              <span className="min-w-0 flex-1 truncate text-[13.5px] text-(--nv-text-3)">
                <span className="font-semibold text-(--nv-text)">{brand}</span> · {trial.planLabel}
              </span>
              <HugeiconsIcon icon={ArrowDown01Icon} size={16} strokeWidth={2} className="shrink-0 text-(--nv-text-3)" />
            </>
          )}
        </button>
      </div>
    </aside>
  );
}

/** Tab bar flutuante em vidro (mobile): o essencial + "Mais". */
export function MobileTabBar({ active, onTrial }: SidebarProps & { onTrial: () => void }) {
  const items = useNavItems();
  const trial = useTrial();
  const [moreOpen, setMoreOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const primary = items.filter((i) => i.primary);
  const secondary = items.filter((i) => !i.primary);
  const moreActive = secondary.some((i) => i.key === active) || active === "definicoes";
  const moreBadge = secondary.some((i) => i.badge);

  useEffect(() => {
    if (!moreOpen) return;
    const close = (e: PointerEvent) => {
      if (!ref.current?.contains(e.target as Node)) setMoreOpen(false);
    };
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setMoreOpen(false);
    document.addEventListener("pointerdown", close);
    document.addEventListener("keydown", esc);
    return () => {
      document.removeEventListener("pointerdown", close);
      document.removeEventListener("keydown", esc);
    };
  }, [moreOpen]);

  const tab = (isActive: boolean) =>
    `relative flex h-12 flex-1 cursor-pointer flex-col items-center justify-center gap-0.5 rounded-full text-[10px] font-medium transition-colors ${
      isActive ? "bg-nuvi font-semibold text-white shadow-[inset_0_0_10px_rgba(255,255,255,0.4)]" : "text-(--nv-text)"
    }`;

  return (
    <div ref={ref} className="fixed inset-x-3 bottom-3 z-40 lg:hidden">
      {moreOpen && (
        <div
          id="mais-menu"
          role="menu"
          className="lg-surface sq absolute right-0 bottom-[68px] max-h-[calc(100dvh-96px)] w-56 overflow-y-auto rounded-[22px] p-1.5"
          style={{ background: "var(--nv-glass-strong)" }} // opaco: o texto da página não se lê por trás
        >
          {secondary.map((item) => (
            <Link
              key={item.key}
              href={hrefOf(item.key)}
              role="menuitem"
              aria-current={active === item.key ? "page" : undefined}
              onClick={() => setMoreOpen(false)}
              className={`flex w-full cursor-pointer items-center gap-3 rounded-[16px] px-3 py-2.5 text-[14px] font-medium ${
                active === item.key ? "bg-[#4EA7EB]/10 text-[#0076E8]" : "text-(--nv-text) hover:bg-(--nv-fill)"
              }`}
            >
              <HugeiconsIcon icon={item.icon} size={20} strokeWidth={1.7} />
              {item.label}
              <NavBadge item={item} />
            </Link>
          ))}
          <div className="my-1 h-px bg-(--nv-line)" />
          <Link
            href="/painel/definicoes"
            role="menuitem"
            aria-current={active === "definicoes" ? "page" : undefined}
            onClick={() => setMoreOpen(false)}
            className={`flex w-full cursor-pointer items-center gap-3 rounded-[16px] px-3 py-2.5 text-[14px] font-medium ${
              active === "definicoes" ? "bg-[#4EA7EB]/10 text-[#0076E8]" : "text-(--nv-text) hover:bg-(--nv-fill)"
            }`}
          >
            <HugeiconsIcon icon={Settings01Icon} size={20} strokeWidth={1.7} />
            Definições
          </Link>
          <button
            type="button"
            role="menuitem"
            onClick={() => {
              setMoreOpen(false);
              onTrial();
            }}
            className="nuvi-btn-sm sq mt-1.5 w-full !px-3"
          >
            <HugeiconsIcon icon={trialIcon(trial)} size={17} strokeWidth={2} />
            {trialLabel(trial)}
          </button>
        </div>
      )}

      <nav
        aria-label="Navegação principal"
        className="flex items-center gap-1 rounded-full px-1.5 py-1.5"
        // Igual à barra da área do criador.
        style={{
          background: "var(--nv-tab-rest)",
          backdropFilter: "blur(16px) saturate(160%)",
          WebkitBackdropFilter: "blur(16px) saturate(160%)",
          boxShadow: "inset 0 1px 0 var(--nv-glass-edge), 0 0 0 0.5px var(--nv-hairline), 0 8px 24px -12px var(--nv-shadow)",
        }}
      >
        {primary.map((item) => {
          const isActive = active === item.key;
          return (
            <Link key={item.key} href={hrefOf(item.key)} aria-current={isActive ? "page" : undefined} className={tab(isActive)}>
              <HugeiconsIcon icon={item.icon} size={21} strokeWidth={isActive ? 1.9 : 1.6} />
              {item.label}
              {item.count && item.badge && (
                <span className="absolute top-1 right-[calc(50%-20px)] flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-[#FF3B30] px-1 text-[10.5px] font-bold text-white tabular-nums ring-2 ring-(--nv-solid)">
                  {item.badge}
                </span>
              )}
            </Link>
          );
        })}
        <button
          type="button"
          onClick={() => setMoreOpen((v) => !v)}
          aria-expanded={moreOpen}
          aria-haspopup="menu"
          aria-controls="mais-menu"
          className={tab(moreActive || moreOpen)}
        >
          <HugeiconsIcon icon={MoreHorizontalIcon} size={21} strokeWidth={1.9} />
          Mais
          {moreBadge && <span className="absolute top-1.5 right-[calc(50%-14px)] h-2 w-2 rounded-full bg-[#FF3B30] ring-2 ring-(--nv-solid)" />}
        </button>
      </nav>
    </div>
  );
}
