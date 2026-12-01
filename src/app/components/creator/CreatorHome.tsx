import { HugeiconsIcon } from "@hugeicons/react";
import { CheckmarkCircle02Icon, Clock01Icon } from "@hugeicons/core-free-icons";
import { AuthShell, PageTitle, secondaryBtn } from "@/app/components/auth/ui";
import ThemeToggle from "@/app/components/auth/ThemeToggle";
import Confetti from "@/app/components/celebration/Confetti";

const NEXT = [
  ["Perfil", "Nicho, redes sociais e exemplos de conteúdo."],
  ["Campanhas", "Candidata-te e responde aos convites das marcas."],
  ["Entregas e ganhos", "Envia vídeos e acompanha o que tens a receber."],
];

/** Área do criador. Por agora confirma a conta e diz, sem prometer datas, o que aí vem. */
export default function CreatorHome({ email, isNew }: { email: string; isNew: boolean }) {
  return (
    <AuthShell logo={false} corner={<ThemeToggle />}>
      {isNew && <Confetti />}
      <div className="nuvi-welcome text-center">
        <span
          className={`mx-auto mb-5 flex h-16 w-16 items-center justify-center rounded-full ${
            isNew ? "bg-(--nv-success-soft) text-[#34C759]" : "bg-(--nv-accent-soft) text-[#4EA7EB]"
          }`}
        >
          <HugeiconsIcon icon={isNew ? CheckmarkCircle02Icon : Clock01Icon} size={32} strokeWidth={1.8} />
        </span>
        <PageTitle
          title={isNew ? "E-mail confirmado" : "Área do criador"}
          subtitle={
            <>
              Entraste como criador com <strong className="font-semibold break-all text-(--nv-text)">{email}</strong>. Esta área
              ainda está em construção.
            </>
          }
        />
        <section aria-labelledby="em-breve" className="lg-surface sq mt-8 rounded-[24px] p-5 text-left">
          <h2 id="em-breve" className="text-[13px] font-semibold text-(--nv-text-2)">
            Em breve
          </h2>
          <ul className="mt-3 flex flex-col gap-3.5">
            {NEXT.map(([title, body]) => (
              <li key={title}>
                <span className="block text-[14.5px] font-semibold">{title}</span>
                <span className="block text-[13.5px] text-(--nv-text-3)">{body}</span>
              </li>
            ))}
          </ul>
        </section>
        <form method="post" action="/api/auth/logout" className="mt-6">
          <button type="submit" className={secondaryBtn}>
            Terminar sessão
          </button>
        </form>
      </div>
    </AuthShell>
  );
}
