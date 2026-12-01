"use client";

import { useEffect } from "react";
import { ACCOUNT_COOKIE } from "@/lib/account-cookie";

/** No máximo um pedido a cada 15 minutos de utilização. */
const EVERY_MS = 15 * 60_000;

/**
 * Mantém a sessão enquanto a Nuvi é usada: renova ao abrir e com a atividade.
 * Um separador aberto e esquecido não conta como utilização.
 */
export default function SessionKeeper() {
  useEffect(() => {
    let last = 0;
    const renew = () => {
      const now = Date.now();
      if (document.visibilityState !== "visible" || now - last < EVERY_MS) return;
      if (!document.cookie.split("; ").some((c) => c.startsWith(`${ACCOUNT_COOKIE}=`))) return;
      last = now;
      fetch("/api/auth/session", { method: "POST" })
        .then((res) => {
          // Erro do servidor: tenta outra vez daqui a 1 minuto.
          if (res.status >= 500) last = now - EVERY_MS + 60_000;
        })
        .catch(() => {
          last = now - EVERY_MS + 60_000;
        });
    };
    renew();
    const events = ["pointerdown", "keydown", "focus"] as const;
    events.forEach((e) => window.addEventListener(e, renew));
    document.addEventListener("visibilitychange", renew);
    return () => {
      events.forEach((e) => window.removeEventListener(e, renew));
      document.removeEventListener("visibilitychange", renew);
    };
  }, []);
  return null;
}
