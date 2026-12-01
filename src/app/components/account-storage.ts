"use client";

// Dados que ainda ficam no browser, separados por conta: quem entra a seguir no mesmo
// browser não vê as campanhas, mensagens e definições da conta anterior.
//
// Isto separa as contas dentro da Nuvi, mas não protege os dados de quem controla o
// computador. Para isso, têm de passar para o servidor.
import { ACCOUNT_COOKIE } from "@/lib/account-cookie";

/** Guardados sem conta, antes desta separação. */
const OLD_KEYS = [
  "nuvi-campaign",
  "nuvi-campaign-draft",
  "nuvi-campaigns",
  "nuvi-campaign-builder-draft",
  "nuvi-messages",
  "nuvi-profile",
  "nuvi-workspace-settings",
  "nuvi-trial-start",
];

function readAccount(): string | null {
  const found = document.cookie.split("; ").find((c) => c.startsWith(`${ACCOUNT_COOKIE}=`));
  return found?.slice(ACCOUNT_COOKIE.length + 1) || null;
}

/** undefined = ainda não lida. Não muda até a página recarregar (ver `watch`). */
let account: string | null | undefined;

/**
 * Passa os dados antigos para a primeira conta de marca que abrir o painel.
 * Apaga antes de copiar (as capas podem ocupar quase todo o espaço) e, se a cópia falhar, repõe.
 */
function adoptOldData(id: string) {
  for (const key of OLD_KEYS) {
    const value = localStorage.getItem(key);
    if (value === null) continue;
    const scoped = `${key}:${id}`;
    if (localStorage.getItem(scoped) !== null) continue;
    localStorage.removeItem(key);
    try {
      localStorage.setItem(scoped, value);
    } catch {
      localStorage.setItem(key, value);
    }
  }
}

/** Se a conta mudar (ou sair) noutro separador, esta página recarrega e deixa de mostrar os dados dela. */
function watch() {
  const check = () => {
    if (document.visibilityState === "visible" && readAccount() !== account) window.location.reload();
  };
  window.addEventListener("focus", check);
  window.addEventListener("pageshow", check); // voltar atrás depois de sair
  document.addEventListener("visibilitychange", check);
}

/** Chave desta conta, ex.: "nuvi-campaigns:3f2a…". Só no browser. */
export function accountKey(key: string): string {
  if (account === undefined) {
    account = readAccount();
    if (account) {
      try {
        adoptOldData(account);
      } catch {
        /* armazenamento indisponível */
      }
      watch();
    }
  }
  return `${key}:${account ?? "sem-conta"}`;
}
