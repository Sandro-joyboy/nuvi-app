import type { JiggiconComponent } from "jiggicons-react";
import Briefcase from "jiggicons-react/icons/briefcase";
import Camera from "jiggicons-react/icons/camera";
import Cart from "jiggicons-react/icons/cart";
import Clock from "jiggicons-react/icons/clock";
import Emoji from "jiggicons-react/icons/emoji";
import Eye from "jiggicons-react/icons/eye";
import Glasses from "jiggicons-react/icons/glasses";
import Handshake from "jiggicons-react/icons/handshake";
import Lightbulb from "jiggicons-react/icons/lightbulb";
import Megaphone from "jiggicons-react/icons/megaphone";
import Message from "jiggicons-react/icons/message";
import Money from "jiggicons-react/icons/money";
import Pin from "jiggicons-react/icons/pin";
import Receipt from "jiggicons-react/icons/receipt";
import Rocket from "jiggicons-react/icons/rocket";
import Star from "jiggicons-react/icons/star";
import Trophy from "jiggicons-react/icons/trophy";

/** Nomes dos ícones dos estados vazios e das escolhas (ícones de vidro da Jiggicons). */
export type GlassIconName =
  | "bag"
  | "buy"
  | "chat"
  | "clock"
  | "discovery"
  | "eye"
  | "graph"
  | "handshake"
  | "image"
  | "info"
  | "kwanza"
  | "megaphone"
  | "mix"
  | "pin"
  | "profile"
  | "receipt"
  | "tick"
  | "video"
  | "wallet";

export const ICON_OF: Record<GlassIconName, JiggiconComponent> = {
  bag: Briefcase,
  buy: Cart,
  chat: Message,
  clock: Clock,
  discovery: Glasses,
  eye: Eye,
  graph: Rocket,
  handshake: Handshake,
  image: Camera,
  info: Lightbulb,
  kwanza: Money,
  megaphone: Megaphone,
  mix: Star,
  pin: Pin,
  profile: Emoji,
  receipt: Receipt,
  tick: Trophy,
  video: Camera,
  wallet: Money,
};

/** Ícone dos estados vazios: mesmo estilo e tamanho em todas as rotas. Mexe-se ao passar o rato. */
export default function GlassIcon({ name, size = 84 }: { name: GlassIconName; size?: number }) {
  const box = Math.round(size * 0.86);
  const Icon = ICON_OF[name];
  return (
    <span
      aria-hidden
      className="flex shrink-0 items-center justify-center rounded-full bg-(--nv-accent-soft) select-none"
      style={{ width: box, height: box }}
    >
      <Icon variant="glass" size={Math.round(box * 0.56)} />
    </span>
  );
}
