import { HugeiconsIcon } from "@hugeicons/react";
import {
  BubbleChatIcon,
  ChartIncreaseIcon,
  CheckmarkCircle02Icon,
  Clock01Icon,
  Image01Icon,
  InformationCircleIcon,
  Location01Icon,
  Megaphone01Icon,
  Money03Icon,
  Search01Icon,
  ShoppingBag01Icon,
  ShoppingCart01Icon,
  SparklesIcon,
  UserIcon,
  Video01Icon,
  ViewIcon,
  Wallet01Icon,
} from "@hugeicons/core-free-icons";

/** Nomes dos ícones dos estados vazios e das escolhas (ícones de linha normais, num círculo azul suave). */
export type GlassIconName =
  | "bag"
  | "buy"
  | "chat"
  | "clock"
  | "discovery"
  | "eye"
  | "graph"
  | "image"
  | "info"
  | "kwanza"
  | "megaphone"
  | "mix"
  | "pin"
  | "profile"
  | "tick"
  | "video"
  | "wallet";

export const ICON_OF: Record<GlassIconName, typeof Video01Icon> = {
  bag: ShoppingBag01Icon,
  buy: ShoppingCart01Icon,
  chat: BubbleChatIcon,
  clock: Clock01Icon,
  discovery: Search01Icon,
  eye: ViewIcon,
  graph: ChartIncreaseIcon,
  image: Image01Icon,
  info: InformationCircleIcon,
  kwanza: Money03Icon,
  megaphone: Megaphone01Icon,
  mix: SparklesIcon,
  pin: Location01Icon,
  profile: UserIcon,
  tick: CheckmarkCircle02Icon,
  video: Video01Icon,
  wallet: Wallet01Icon,
};

/** Ícone dos estados vazios: mesmo estilo e tamanho em todas as rotas. */
export default function GlassIcon({ name, size = 84 }: { name: GlassIconName; size?: number }) {
  const box = Math.round(size * 0.86);
  return (
    <span
      aria-hidden
      className="flex shrink-0 items-center justify-center rounded-full bg-(--nv-accent-soft) text-[#0A84D6] select-none dark:text-[#7CC4F5]"
      style={{ width: box, height: box }}
    >
      <HugeiconsIcon icon={ICON_OF[name]} size={Math.round(box * 0.46)} strokeWidth={1.8} />
    </span>
  );
}
