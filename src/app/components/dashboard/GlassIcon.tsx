import Image from "next/image";

/** Ícones grandes em vidro, todos com o estilo do de Mensagens (public/icons/glass). */
export type GlassIconName =
  "bag" | "chat" | "eye" | "image" | "kwanza" | "megaphone" | "clock" | "discovery" | "graph" | "info" | "profile" | "tick" | "video" | "wallet";

/** Ilustração dos estados vazios grandes: mesmo estilo e tamanho em todas as rotas. */
export default function GlassIcon({ name, size = 84 }: { name: GlassIconName; size?: number }) {
  return (
    <Image
      src={`/icons/glass/${name}.svg`}
      alt=""
      width={size}
      height={Math.round((size * 72) / 84)}
      className="shrink-0 select-none"
      draggable={false}
    />
  );
}
