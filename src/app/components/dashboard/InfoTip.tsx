import { HugeiconsIcon } from "@hugeicons/react";
import { InformationCircleIcon } from "@hugeicons/core-free-icons";

/** Explicação curta: aparece ao passar o rato, com o teclado ou ao tocar. */
export default function InfoTip({ text, align = "left" }: { text: string; align?: "left" | "right" }) {
  return (
    <span className="group relative inline-flex">
      <button type="button" data-tip aria-label={text} className="cursor-help rounded-full text-(--nv-text-3) hover:text-(--nv-text)">
        <HugeiconsIcon icon={InformationCircleIcon} size={16} strokeWidth={1.8} />
      </button>
      <span
        aria-hidden
        className={`pointer-events-none invisible absolute top-full z-20 mt-1.5 w-52 rounded-[12px] bg-(--nv-glass-strong) px-3 py-2 text-[12px] leading-snug font-normal text-(--nv-text-2) opacity-0 shadow-[0_0_0_0.5px_var(--nv-line),0_12px_30px_-10px_var(--nv-shadow)] transition-opacity group-focus-within:visible group-focus-within:opacity-100 group-hover:visible group-hover:opacity-100 ${
          align === "right" ? "right-0" : "-left-16"
        }`}
      >
        {text}
      </span>
    </span>
  );
}
