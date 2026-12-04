// Preço do plano e dados para pagar por transferência. Usado no servidor e no painel (nada secreto:
// a marca precisa de ver o IBAN para transferir).

/** Nuvi Pro, por mês. Pensado para PMEs angolanas: menos do que um vídeo de um criador. */
export const PRO_MONTH_KZ = 24_900;
/** 12 meses pelo preço de 10. */
export const PRO_YEAR_KZ = 249_000;

export type PlanMonths = 1 | 12;
export const priceOf = (months: PlanMonths) => (months === 12 ? PRO_YEAR_KZ : PRO_MONTH_KZ);
export const isPlanMonths = (v: unknown): v is PlanMonths => v === 1 || v === 12;

export const BANK = {
  /** IBAN de Angola: AO06 + 21 algarismos. */
  iban: "AO06 0055 0000 6499 7052 1012 4",
  holder: "Sandro Fernando",
} as const;

/** WhatsApp para onde vão os comprovativos (só algarismos, com o indicativo). */
export const PROOF_WHATSAPP = "244972772205";
export const PROOF_WHATSAPP_LABEL = "+244 972 772 205";

export function proofLink(p: { reference: string; amountKz: number; company: string }) {
  const text = `Olá! Segue o comprovativo do plano Nuvi Pro.\nReferência: ${p.reference}\nEmpresa: ${p.company}\nValor: ${p.amountKz.toLocaleString("pt-PT")} Kz`;
  return `https://wa.me/${PROOF_WHATSAPP}?text=${encodeURIComponent(text)}`;
}
