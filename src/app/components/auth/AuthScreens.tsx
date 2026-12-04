"use client";

import { useState } from "react";
import Link from "next/link";
import { homeOf, safeNext, type Role } from "@/lib/routes";
import EmailCodeFlow from "./EmailCodeFlow";
import { GoogleButton, GoogleError, useQueryParam } from "./GoogleButton";
import ThemeToggle from "./ThemeToggle";
import { AuthShell, textLink } from "./ui";

// Depois de entrar, a página recarrega: nada da conta anterior fica em memória.
const open = (path: string) => window.location.assign(path);
/** Com dois passos, falta ainda o código da app antes de abrir `path`. */
const enter = (path: string, twoFactor: boolean) =>
  open(twoFactor ? `/entrar/verificar?next=${encodeURIComponent(path)}` : path);

/* ---------------- Entrar ---------------- */

const ROLES: { id: Role; label: string }[] = [
  { id: "marca", label: "Marca" },
  { id: "criador", label: "Criador" },
];

export function LoginScreen() {
  const [codeStep, setCodeStep] = useState(false);
  const [picked, setPicked] = useState<Role | null>(null);
  const next = useQueryParam("next");
  // Quem vinha de uma página do criador já encontra "Criador" escolhido.
  const role: Role = picked ?? (safeNext(next, "criador", "") ? "criador" : "marca");

  return (
    <AuthShell back={{ href: "/" }} logo={!codeStep} corner={<ThemeToggle />} sky>
      <EmailCodeFlow
        title="Entrar na Nuvi"
        subtitle="Entra com o Google ou recebe um código no teu e-mail. Sem senhas."
        submitLabel="Continuar"
        verifyExtra={{ intent: "login", role }}
        onVerified={(twoFactor) => enter(safeNext(next, role), twoFactor)}
        above={
          <div className="flex flex-col gap-4">
            <div role="group" aria-label="Entrar como" className="flex rounded-full bg-(--nv-fill) p-1">
              {ROLES.map((r) => (
                <button
                  key={r.id}
                  type="button"
                  aria-pressed={role === r.id}
                  onClick={() => setPicked(r.id)}
                  className={`h-10 flex-1 cursor-pointer rounded-full text-[14px] font-semibold transition-colors ${
                    role === r.id
                      ? "bg-(--nv-solid) text-(--nv-text) shadow-[0_0_0_0.5px_var(--nv-line),0_2px_6px_-2px_var(--nv-shadow)]"
                      : "text-(--nv-text-2) hover:text-(--nv-text)"
                  }`}
                >
                  {r.label}
                </button>
              ))}
            </div>
            <GoogleError />
            <GoogleButton intent="login" role={role} />
          </div>
        }
        onStepChange={(s) => setCodeStep(s === "code")}
        below={
          <p className="text-center text-[13.5px] text-(--nv-text-3)">
            Novo na Nuvi?{" "}
            <Link href="/" className={textLink}>
              Criar conta
            </Link>
          </p>
        }
      />
    </AuthShell>
  );
}

/* ---------------- Cadastro ---------------- */

const COPY = {
  marca: {
    eyebrow: "Para marcas",
    title: "Cria a conta da tua marca",
    subtitle: "Lança campanhas com criadores e paga em Kwanzas. Grátis para começar.",
    emailLabel: "E-mail de trabalho",
    emailPlaceholder: "nome@empresa.ao",
    switch: { text: "És criador?", cta: "Criar conta de criador", href: "/cadastro/criador" },
  },
  criador: {
    eyebrow: "Para criadores",
    title: "Cria a tua conta de criador",
    subtitle: "Cria conteúdo para marcas de que gostas e recebe por isso.",
    emailLabel: "E-mail",
    emailPlaceholder: "nome@email.com",
    switch: { text: "Tens uma marca?", cta: "Criar conta de marca", href: "/cadastro/marca" },
  },
} as const;

export function SignupScreen({ role }: { role: Role }) {
  const [codeStep, setCodeStep] = useState(false);
  const c = COPY[role];

  return (
    <AuthShell back={{ href: "/" }} logo={!codeStep} corner={<ThemeToggle />} sky>
      <EmailCodeFlow
        eyebrow={c.eyebrow}
        title={c.title}
        subtitle={c.subtitle}
        emailLabel={c.emailLabel}
        emailPlaceholder={c.emailPlaceholder}
        submitLabel="Criar conta"
        verifyExtra={{ intent: "signup", role }}
        above={
          <div className="flex flex-col gap-4">
            <GoogleError />
            <GoogleButton intent="signup" role={role} />
          </div>
        }
        onVerified={(twoFactor) => {
          // Só uma conta que já existia pode ter dois passos: vai para a sua área.
          if (twoFactor) enter(homeOf(role), true);
          else open(role === "marca" ? "/onboarding" : "/criador/onboarding");
        }}
        onStepChange={(s) => setCodeStep(s === "code")}
        below={
          <div className="flex flex-col items-center gap-1.5 text-[13.5px] text-(--nv-text-3)">
              <p>
                Já tens conta?{" "}
                <Link href="/entrar" className={textLink}>
                  Entrar
                </Link>
              </p>
              <p>
                {c.switch.text}{" "}
                <Link href={c.switch.href} className={textLink}>
                  {c.switch.cta}
                </Link>
              </p>
          </div>
        }
      />
    </AuthShell>
  );
}
