import Link from "next/link";
import { HugeiconsIcon } from "@hugeicons/react";
import { ArrowLeft01Icon, File01Icon } from "@hugeicons/core-free-icons";
import type { LegalDoc } from "./legal-texts";

/** Termos e Política de Privacidade: texto longo, para ler com calma, com índice. */
export default function LegalPage({ doc, other }: { doc: LegalDoc; other: { href: string; label: string } }) {
  return (
    <div className="nuvi-ui min-h-dvh bg-(--nv-bg) text-(--nv-text)">
      <header className="sticky top-0 z-10 border-b border-(--nv-line) bg-(--nv-glass-strong) backdrop-blur-2xl">
        <div className="mx-auto flex h-14 max-w-[760px] items-center justify-between gap-3 px-4">
          <Link href="/" className="inline-flex items-center gap-1.5 text-[14px] font-semibold text-(--nv-text-2) hover:text-(--nv-text)">
            <HugeiconsIcon icon={ArrowLeft01Icon} size={18} strokeWidth={2} />
            Nuvi
          </Link>
          <Link href={other.href} className="text-[13.5px] font-semibold text-[#0076E8] hover:underline dark:text-[#60B5FF]">
            {other.label}
          </Link>
        </div>
      </header>

      <main className="mx-auto max-w-[760px] px-4 pt-10 pb-24 sm:pt-14">
        <span aria-hidden className="flex h-12 w-12 items-center justify-center rounded-[16px] bg-(--nv-accent-soft) text-[#0076E8] dark:text-[#60B5FF]">
          <HugeiconsIcon icon={File01Icon} size={24} strokeWidth={1.8} />
        </span>
        <h1 className="mt-5 text-[32px] leading-tight font-bold tracking-[-0.03em] sm:text-[40px]">{doc.title}</h1>
        <p className="mt-2 text-[13.5px] text-(--nv-text-3)">Última atualização: {doc.updated}</p>
        <p className="mt-5 text-[16px] leading-relaxed text-(--nv-text-2)">{doc.intro}</p>

        <nav aria-label="Índice" className="sq mt-8 rounded-[20px] bg-(--nv-fill) p-4 sm:p-5">
          <p className="text-[12px] font-bold tracking-[0.08em] text-(--nv-text-3) uppercase">Índice</p>
          <ol className="mt-2 grid grid-cols-1 gap-x-6 gap-y-1.5 sm:grid-cols-2">
            {doc.sections.map((s) => (
              <li key={s.id}>
                <a href={`#${s.id}`} className="text-[14px] font-medium text-(--nv-text-2) hover:text-[#0076E8] dark:hover:text-[#60B5FF]">
                  {s.title}
                </a>
              </li>
            ))}
          </ol>
        </nav>

        {doc.sections.map((s) => (
          <section key={s.id} id={s.id} className="mt-10 scroll-mt-20">
            <h2 className="text-[20px] font-bold tracking-[-0.02em]">{s.title}</h2>
            {s.body.map((b, i) =>
              Array.isArray(b) ? (
                <ul key={i} className="mt-3 flex list-disc flex-col gap-2 pl-5 text-[15px] leading-relaxed text-(--nv-text-2) marker:text-[#4EA7EB]">
                  {b.map((li) => (
                    <li key={li}>{li}</li>
                  ))}
                </ul>
              ) : (
                <p key={i} className="mt-3 text-[15px] leading-relaxed text-(--nv-text-2)">
                  {b}
                </p>
              ),
            )}
          </section>
        ))}
      </main>
    </div>
  );
}
