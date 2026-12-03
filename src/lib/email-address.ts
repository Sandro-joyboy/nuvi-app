/**
 * E-mail simples (nome@dominio.ao). Recusa de propósito formas como "Nome<a@b.ao>" ou
 * "a@b.ao;c": o servidor de e-mail lê-as como outro endereço, e isso contornava os limites de envio.
 */
export function isEmail(v: unknown): v is string {
  return (
    typeof v === "string" &&
    v.length <= 254 &&
    /^[a-z0-9_%+'-]+(?:\.[a-z0-9_%+'-]+)*@(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/i.test(v) &&
    v.indexOf("@") <= 64
  );
}

// E-mails descartáveis (caixas que duram minutos): servem para criar contas em série e abusar
// dos convites e candidaturas. A lista cobre os serviços mais usados; não é preciso ser perfeita.
const DISPOSABLE = new Set([
  "10minutemail.com",
  "10minutemail.net",
  "20minutemail.com",
  "33mail.com",
  "anonaddy.me",
  "burnermail.io",
  "byom.de",
  "dispostable.com",
  "dropmail.me",
  "emailondeck.com",
  "fakeinbox.com",
  "fakemail.net",
  "getairmail.com",
  "getnada.com",
  "guerrillamail.biz",
  "guerrillamail.com",
  "guerrillamail.de",
  "guerrillamail.info",
  "guerrillamail.net",
  "guerrillamail.org",
  "guerrillamailblock.com",
  "harakirimail.com",
  "inboxkitten.com",
  "jetable.org",
  "mail.tm",
  "mailcatch.com",
  "maildrop.cc",
  "mailinator.com",
  "mailinator.net",
  "mailnesia.com",
  "mailpoof.com",
  "mailsac.com",
  "mailtemp.net",
  "mintemail.com",
  "mohmal.com",
  "moakt.com",
  "mytemp.email",
  "nada.email",
  "sharklasers.com",
  "spam4.me",
  "spamgourmet.com",
  "temp-mail.io",
  "temp-mail.org",
  "tempail.com",
  "tempmail.com",
  "tempmail.dev",
  "tempmail.net",
  "tempmail.plus",
  "tempmailo.com",
  "tempr.email",
  "throwawaymail.com",
  "tmail.ws",
  "tmpmail.net",
  "tmpmail.org",
  "trashmail.com",
  "trashmail.de",
  "trashmail.net",
  "yopmail.com",
  "yopmail.fr",
  "yopmail.net",
  "emailfake.com",
  "email-fake.com",
  "fexpost.com",
  "fextemp.com",
  "luxusmail.org",
  "minuteinbox.com",
  "rootfest.net",
  "tempinbox.com",
  "discard.email",
  "spambox.us",
  "mvrht.net",
  "1secmail.com",
  "1secmail.net",
  "1secmail.org",
  "kzccv.com",
  "qiott.com",
  "wuuvo.com",
  "icznn.com",
  "ezztt.com",
  "vjuum.com",
  "laafd.com",
  "txcct.com",
]);

/** O domínio é de um serviço de e-mail descartável (ou um subdomínio dele). */
export function isDisposable(email: string): boolean {
  const domain = email.split("@")[1]?.toLowerCase() ?? "";
  const parts = domain.split(".");
  return parts.some((_, i) => DISPOSABLE.has(parts.slice(i).join(".")));
}
