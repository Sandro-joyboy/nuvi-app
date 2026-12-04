import Link from "next/link";
import { HugeiconsIcon } from "@hugeicons/react";
import { ArrowRight01Icon, Store01Icon, Video01Icon } from "@hugeicons/core-free-icons";
import { AuthShell, PageTitle, textLink } from "@/app/components/auth/ui";
import ThemeToggle from "@/app/components/auth/ThemeToggle";

const OPTIONS = [
  {
    href: "/cadastro/marca",
    icon: Store01Icon,
    title: "Sou uma marca",
    body: "Lança campanhas de UGC, aprova vídeos e paga criadores num só lugar.",
  },
  {
    href: "/cadastro/criador",
    icon: Video01Icon,
    title: "Sou criador",
    body: "Cria conteúdo para marcas de que gostas e recebe por visualização.",
  },
];

export default function Home() {
  return (
    <AuthShell
      width="md"
      sky
      corner={<ThemeToggle />}
      aside={
        <span>
          Já tens conta?{" "}
          <Link href="/entrar" className={textLink}>
            Entrar
          </Link>
        </span>
      }
    >
      <PageTitle title="Como vais usar a Nuvi?" subtitle="Escolhe uma. Podes criar a outra conta depois." />

      <ul className="mt-6 grid grid-cols-1 gap-3 sm:mt-8 sm:grid-cols-2">
        {OPTIONS.map((o) => (
          <li key={o.href}>
            <Link
              href={o.href}
              className="sq group grid h-full grid-cols-[auto_1fr] items-center gap-x-4 rounded-[24px] bg-(--nv-solid) p-4 shadow-[0_0_0_1px_var(--nv-line),0_8px_22px_-14px_rgba(0,70,150,0.35)] transition-transform duration-300 hover:-translate-y-0.5 active:scale-[0.99] motion-reduce:transform-none sm:flex sm:flex-col sm:items-stretch sm:rounded-[28px] sm:p-6"
            >
              <span aria-hidden className="row-span-2 flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-(--nv-accent-soft) text-[#0A84D6] dark:text-[#7CC4F5]">
                <HugeiconsIcon icon={o.icon} size={23} strokeWidth={1.8} />
              </span>
              <span className="flex items-center justify-between gap-2 text-[17px] font-bold tracking-[-0.02em] sm:mt-6 sm:text-[18px]">
                {o.title}
                <HugeiconsIcon
                  icon={ArrowRight01Icon}
                  size={18}
                  strokeWidth={2.2}
                  className="text-(--nv-text-3) transition-transform group-hover:translate-x-0.5 group-hover:text-(--nv-text)"
                />
              </span>
              <span className="col-start-2 mt-0.5 text-[13.5px] leading-snug text-(--nv-text-2) sm:mt-1.5 sm:text-[14px] sm:leading-relaxed">{o.body}</span>
            </Link>
          </li>
        ))}
      </ul>
    </AuthShell>
  );
}
