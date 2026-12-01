import { HugeiconsIcon } from "@hugeicons/react";
import AppIcon from "@/app/components/AppIcon";
import { optionOf, type PaymentKind } from "./payment-methods";

/** Logótipo oficial do método ou, se não for uma app, um ícone de linha do mesmo tamanho. */
export default function PaymentMark({ kind, size = 44 }: { kind: PaymentKind; size?: number }) {
  const { mark } = optionOf(kind);
  if ("app" in mark) return <AppIcon id={mark.app} size={size} />;
  return (
    <span
      aria-hidden
      className="flex shrink-0 items-center justify-center bg-(--nv-accent-soft) text-[#0076E8] dark:text-[#60B5FF]"
      style={{ width: size, height: size, borderRadius: size * 0.225 }}
    >
      <HugeiconsIcon icon={mark.icon} size={Math.round(size * 0.52)} strokeWidth={1.8} />
    </span>
  );
}
