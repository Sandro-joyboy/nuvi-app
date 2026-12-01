import Image from "next/image";

/** Ícones grandes em vidro, todos com o estilo do de Mensagens (public/icons/glass). */
type GlassIconName =
  | "bag"
  | "chat"
  | "clock"
  | "discovery"
  | "graph"
  | "info"
  | "profile"
  | "tick"
  | "video"
  | "wallet";

/** Ilustração dos estados vazios grandes: mesmo estilo e tamanho em todas as rotas. */
export default function GlassIcon({ name }: { name: GlassIconName }) {
  return (
    <Image
      src={`/icons/glass/${name}.svg`}
      alt=""
      width={84}
      height={72}
      className="shrink-0 select-none"
      draggable={false}
    />
  );
}
