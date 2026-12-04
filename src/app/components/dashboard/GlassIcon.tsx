import type { JiggiconComponent } from "jiggicons-react";
import Briefcase from "jiggicons-react/icons/briefcase";
import Building from "jiggicons-react/icons/building";
import Camera from "jiggicons-react/icons/camera";
import Cart from "jiggicons-react/icons/cart";
import Clock from "jiggicons-react/icons/clock";
import Emoji from "jiggicons-react/icons/emoji";
import Eye from "jiggicons-react/icons/eye";
import Glasses from "jiggicons-react/icons/glasses";
import Globe from "jiggicons-react/icons/globe";
import Handshake from "jiggicons-react/icons/handshake";
import Key from "jiggicons-react/icons/key";
import Lightbulb from "jiggicons-react/icons/lightbulb";
import Megaphone from "jiggicons-react/icons/megaphone";
import Message from "jiggicons-react/icons/message";
import Money from "jiggicons-react/icons/money";
import Pin from "jiggicons-react/icons/pin";
import Receipt from "jiggicons-react/icons/receipt";
import Rocket from "jiggicons-react/icons/rocket";
import Send from "jiggicons-react/icons/send";
import Star from "jiggicons-react/icons/star";
import Trophy from "jiggicons-react/icons/trophy";

/** Nomes dos ícones dos estados vazios e das escolhas (ícones de vidro da Jiggicons). */
export type GlassIconName =
  | "bag"
  | "building"
  | "buy"
  | "chat"
  | "clock"
  | "discovery"
  | "eye"
  | "globe"
  | "graph"
  | "handshake"
  | "image"
  | "info"
  | "key"
  | "kwanza"
  | "megaphone"
  | "mix"
  | "pin"
  | "profile"
  | "receipt"
  | "send"
  | "tick"
  | "video"
  | "wallet";

export const ICON_OF: Record<GlassIconName, JiggiconComponent> = {
  bag: Briefcase,
  building: Building,
  buy: Cart,
  chat: Message,
  clock: Clock,
  discovery: Glasses,
  eye: Eye,
  globe: Globe,
  graph: Rocket,
  handshake: Handshake,
  image: Camera,
  info: Lightbulb,
  key: Key,
  kwanza: Money,
  megaphone: Megaphone,
  mix: Star,
  pin: Pin,
  profile: Emoji,
  receipt: Receipt,
  send: Send,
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
