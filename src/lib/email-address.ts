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
