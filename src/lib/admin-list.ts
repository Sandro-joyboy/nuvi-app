// Quem é da equipa da Nuvi: ADMIN_EMAILS (e-mails separados por vírgulas). Sem "server-only"
// porque o proxy também precisa; nunca importar no browser.

export function adminEmails(): Set<string> {
  return new Set(
    (process.env.ADMIN_EMAILS ?? "")
      .split(",")
      .map((e) => e.trim().toLowerCase())
      .filter(Boolean),
  );
}

export const isAdmin = (email: string | undefined | null) => !!email && adminEmails().has(email.trim().toLowerCase());
