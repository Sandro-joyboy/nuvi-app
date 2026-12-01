import Image from "next/image";

export type AppId =
  | "tiktok"
  | "instagram"
  | "facebook"
  | "youtube"
  | "whatsapp"
  | "whatsapp-business"
  | "multicaixa-express"
  | "unitel-money"
  | "afrimoney";

/**
 * Ícone oficial da app, como no ecrã do iPhone. As imagens são as da App Store, que vêm
 * quadradas: os cantos (22,5 % do lado) e o contorno fino são aplicados aqui.
 * É decorativo: o nome da app deve estar sempre escrito ao lado ou num `aria-label`.
 */
export default function AppIcon({ id, size = 22, className = "" }: { id: AppId; size?: number; className?: string }) {
  return (
    <span
      aria-hidden
      className={`relative block shrink-0 overflow-hidden select-none after:absolute after:inset-0 after:rounded-[inherit] after:shadow-[inset_0_0_0_0.5px_rgba(0,0,0,0.16)] dark:after:shadow-[inset_0_0_0_0.5px_rgba(255,255,255,0.22)] ${className}`}
      style={{ width: size, height: size, borderRadius: size * 0.225 }}
    >
      <Image src={`/brands/apps/${id}.png`} alt="" width={size} height={size} draggable={false} className="h-full w-full" />
    </span>
  );
}
