import "server-only";
import nodemailer from "nodemailer";

// Logotipo completo oficial da Nuvi em branco (@3x Retina PNG em memória) para renderizar inline no topo do e-mail (compatível com Gmail/Outlook/Apple Mail)
const NUVI_LOGO_WHITE_PNG_BASE64 =
  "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";

function getEmailConfig() {
  const host = process.env.SMTP_HOST || "smtp.gmail.com";
  const port = Number(process.env.SMTP_PORT) || 465;
  const user = process.env.SMTP_USER;
  const pass = process.env.SMTP_PASS;
  const from = process.env.SMTP_FROM || (user ? `"Nuvi" <${user}>` : "Nuvi <no-reply@nuvi.app>");
  return { host, port, user, pass, from };
}

function getLogoAttachment() {
  return {
    filename: "nuvi-logo.png",
    content: Buffer.from(NUVI_LOGO_WHITE_PNG_BASE64, "base64"),
    contentType: "image/png",
    contentDisposition: "inline" as const,
    cid: "nuvilogo",
  };
}

const BRAND_BLUE = "#4EA7EB";

/** Moldura comum dos e-mails: topo azul com o logótipo e cartão branco. */
function layoutHtml(title: string, inner: string): string {
  return `
    <!DOCTYPE html>
    <html lang="pt">
    <head>
      <meta charset="utf-8" />
      <meta name="viewport" content="width=device-width, initial-scale=1.0" />
      <title>${title} - Nuvi</title>
    </head>
    <body style="margin: 0; padding: 0; background-color: #F4F6F9; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif;">
      <table width="100%" cellpadding="0" cellspacing="0" style="background-color: #F4F6F9; padding: 32px 16px;">
        <tr>
          <td align="center">
            <table width="100%" cellpadding="0" cellspacing="0" style="max-width: 520px; background-color: #FFFFFF; border-radius: 22px; overflow: hidden; border: 1px solid #E5E7EB; box-shadow: 0 10px 30px rgba(0, 0, 0, 0.04);">
              <tr>
                <td align="center" style="background-color: ${BRAND_BLUE}; padding: 28px 32px; text-align: center;">
                  <img src="cid:nuvilogo" alt="nuvi" width="141" height="26" style="display: block; margin: 0 auto; border: 0; outline: none; max-width: 141px; height: auto;" />
                </td>
              </tr>
              <tr>
                <td align="center" style="padding: 36px 32px 38px 32px; text-align: center;">
                  ${inner}
                </td>
              </tr>
            </table>
          </td>
        </tr>
      </table>
    </body>
    </html>
  `;
}

function wrapVerificationEmailHtml(code: string): string {
  // Espaço entre dígitos só com letter-spacing: com espaços reais, o código copiado vinha "1 2 3 4 5 6".
  return layoutHtml(
    "Confirma o teu e-mail",
    `
      <h1 style="margin: 0 0 8px 0; font-size: 24px; font-weight: 700; letter-spacing: -0.02em; color: #111827;">
        Confirma o teu e-mail
      </h1>
      <p style="margin: 0 0 28px 0; font-size: 14px; color: #6B7280; line-height: 1.5;">
        Usa este código para continuar na Nuvi
      </p>
      <div style="background-color: #F4F5F7; border-radius: 14px; padding: 26px 20px; text-align: center; margin: 0 0 28px 0;">
        <span style="font-size: 36px; font-weight: 800; letter-spacing: 14px; color: #0A0A0A; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, monospace, sans-serif;">
          ${code}
        </span>
      </div>
      <p style="margin: 0 0 12px 0; font-size: 13px; color: #6B7280;">
        Este código expira em 10 minutos.
      </p>
      <p style="margin: 0; font-size: 13px; color: #6B7280; line-height: 1.5;">
        Se não pediste este código, podes ignorar este e-mail.
      </p>
    `,
  );
}

type SendResult = { success: boolean; previewUrl?: string; error?: string };

/** Envia por SMTP; em desenvolvimento sem SMTP usa uma conta de teste (Ethereal). */
async function deliver(
  mail: { to: string; subject: string; html: string; text: string },
  label: string,
  /** Linha extra para a consola em desenvolvimento (ex.: o código). */
  devNote = "",
): Promise<SendResult> {
  const { host, port, user, pass, from } = getEmailConfig();
  // O endereço vai já separado: o nodemailer não volta a interpretar o texto.
  const message = { from, ...mail, to: { name: "", address: mail.to }, attachments: [getLogoAttachment()] };

  if (user && pass) {
    try {
      // Fora do próprio computador exige sempre uma ligação cifrada (a palavra-passe vai por aqui).
      const requireTLS = host !== "localhost" && host !== "127.0.0.1";
      const transporter = nodemailer.createTransport({ host, port, secure: port === 465, requireTLS, auth: { user, pass } });
      const info = await transporter.sendMail(message);
      console.log(`[Nodemailer] ${label} enviado:`, info.messageId);
      return { success: true };
    } catch (error: unknown) {
      const errorMessage = error instanceof Error ? error.message : "Erro desconhecido ao enviar email";
      console.error(`[Nodemailer] Falha ao enviar ${label}:`, errorMessage);
      // O detalhe do SMTP fica nos logs; o utilizador recebe uma mensagem genérica.
      return { success: false, error: "Não foi possível enviar o e-mail. Tenta de novo daqui a pouco." };
    }
  }

  // Sem SMTP em produção: falha de forma explícita (nunca finge que enviou).
  if (process.env.NODE_ENV === "production") {
    console.error("[Nodemailer] SMTP_USER/SMTP_PASS não configurados em produção.");
    return { success: false, error: "O envio de e-mails não está disponível de momento." };
  }

  try {
    const testAccount = await nodemailer.createTestAccount();
    const transporter = nodemailer.createTransport({
      host: testAccount.smtp.host,
      port: testAccount.smtp.port,
      secure: testAccount.smtp.secure,
      auth: { user: testAccount.user, pass: testAccount.pass },
    });
    const info = await transporter.sendMail(message);
    const previewUrl = nodemailer.getTestMessageUrl(info) || undefined;
    console.info(`[Nuvi ${label} - Teste] ${mail.to}${devNote}${previewUrl ? ` | Preview: ${previewUrl}` : ""}`);
    return { success: true, previewUrl };
  } catch {
    console.info(`[Nuvi ${label} - Local] ${mail.to}${devNote} (sem envio)`);
    return { success: true };
  }
}

export async function sendVerificationCodeEmail({ email, code }: { email: string; code: string }): Promise<SendResult> {
  return deliver(
    {
      to: email,
      subject: `${code} é o teu código da Nuvi`,
      html: wrapVerificationEmailHtml(code),
      text: `Confirma o teu e-mail\n\nUsa este código para continuar na Nuvi: ${code}\n\nEste código expira em 10 minutos.\nSe não pediste este código, podes ignorar este e-mail.`,
    },
    "Código de verificação",
    ` | código: ${code}`,
  );
}

/* ---------------- Boas-vindas ---------------- */

const WELCOME = {
  marca: {
    title: "A tua marca está na Nuvi",
    lead: "Entraste como marca. Já podes publicar a tua primeira campanha e receber candidaturas de criadores angolanos.",
    steps: [
      ["Publica a primeira campanha", "Tipo, redes, briefing e quanto pagas por vídeo."],
      ["Escolhe os criadores", "Vê os candidatos, aceita e fala com eles nas Mensagens."],
      ["Aprova e paga em Kwanzas", "Revê os vídeos, aprova e paga com Multicaixa Express ou referência."],
    ],
    cta: "Abrir o painel",
    path: "/painel",
  },
  criador: {
    title: "Bem-vindo à Nuvi",
    lead: "Entraste como criador. Completa o perfil e candidata-te às campanhas das marcas.",
    steps: [
      ["Completa o perfil", "Foto, nichos, redes sociais e província."],
      ["Candidata-te", "Escolhe campanhas em Explorar. A marca responde aqui."],
      ["Entrega e recebe", "Envia o vídeo, a marca aprova e recebes em Kwanzas."],
    ],
    cta: "Abrir a Nuvi",
    path: "/criador",
  },
} as const;

export function wrapWelcomeEmailHtml(role: "marca" | "criador", appUrl: string): string {
  const c = WELCOME[role];
  const steps = c.steps
    .map(
      ([t, d], i) => `
        <tr>
          <td valign="top" style="width: 36px; padding: 0 0 16px 0;">
            <div style="width: 28px; height: 28px; border-radius: 14px; background-color: #EAF5FD; color: ${BRAND_BLUE}; font-size: 13px; font-weight: 700; line-height: 28px; text-align: center;">${i + 1}</div>
          </td>
          <td valign="top" style="padding: 3px 0 16px 0; text-align: left;">
            <div style="font-size: 14px; font-weight: 600; color: #111827;">${t}</div>
            <div style="font-size: 13px; color: #6B7280; line-height: 1.5;">${d}</div>
          </td>
        </tr>`,
    )
    .join("");
  return layoutHtml(
    c.title,
    `
      <div style="font-size: 40px; line-height: 1; margin: 0 0 14px 0;">🎉</div>
      <h1 style="margin: 0 0 8px 0; font-size: 24px; font-weight: 700; letter-spacing: -0.02em; color: #111827;">${c.title}</h1>
      <p style="margin: 0 0 28px 0; font-size: 14px; color: #6B7280; line-height: 1.6;">${c.lead}</p>
      <table width="100%" cellpadding="0" cellspacing="0" style="background-color: #F7F9FC; border-radius: 16px; padding: 20px 20px 4px 20px; margin: 0 0 28px 0;">${steps}</table>
      <a href="${appUrl}${c.path}" style="display: inline-block; background-color: ${BRAND_BLUE}; color: #FFFFFF; font-size: 15px; font-weight: 600; text-decoration: none; padding: 14px 28px; border-radius: 999px;">${c.cta}</a>
      <p style="margin: 28px 0 0 0; font-size: 12px; color: #9CA3AF; line-height: 1.5;">Recebeste este e-mail porque criaste uma conta na Nuvi com este endereço.</p>
    `,
  );
}

export async function sendWelcomeEmail({ email, role, appUrl }: { email: string; role: "marca" | "criador"; appUrl: string }): Promise<SendResult> {
  const c = WELCOME[role];
  const text = `${c.title}\n\n${c.lead}\n\n${c.steps.map(([t, d], i) => `${i + 1}. ${t} — ${d}`).join("\n")}\n\n${c.cta}: ${appUrl}${c.path}\n\nRecebeste este e-mail porque criaste uma conta na Nuvi com este endereço.`;
  return deliver({ to: email, subject: c.title, html: wrapWelcomeEmailHtml(role, appUrl), text }, "E-mail de boas-vindas");
}

/* ---------------- Resumo do que está à espera ---------------- */

export interface DigestCounts {
  mensagens: number;
  candidatos: number;
  pedidos: number;
  entregas: number;
}

const DIGEST: [key: keyof DigestCounts, one: string, many: string][] = [
  ["mensagens", "mensagem por ler", "mensagens por ler"],
  ["candidatos", "candidato por decidir", "candidatos por decidir"],
  ["pedidos", "pedido por aprovar", "pedidos por aprovar"],
  ["entregas", "entrega por rever", "entregas por rever"],
];

/**
 * Resumo para a marca, só com números: nunca leva nomes nem o texto das mensagens.
 * Ainda não é enviado sozinho. Os números têm de vir da base de dados, nunca do browser.
 */
export async function sendDigestEmail({ email, counts, appUrl }: { email: string; counts: DigestCounts; appUrl: string }): Promise<SendResult> {
  const rows = DIGEST.flatMap(([key, one, many]) => {
    const n = Math.trunc(counts[key]);
    return n > 0 ? [{ n: n > 99 ? "99+" : String(n), label: n === 1 ? one : many }] : [];
  });
  if (rows.length === 0) return { success: false, error: "Não há nada para resumir." };

  const title = "Tens novidades na Nuvi";
  const lead = "Isto está à tua espera no painel.";
  const note = "Recebeste este e-mail porque tens uma conta de marca na Nuvi.";
  const url = `${appUrl}/painel`;
  const list = rows
    .map(
      ({ n, label }) => `
        <tr>
          <td style="padding: 10px 0; text-align: left; font-size: 14px; font-weight: 600; color: #111827;">${label.charAt(0).toUpperCase()}${label.slice(1)}</td>
          <td align="right" style="padding: 10px 0;">
            <span style="display: inline-block; min-width: 14px; padding: 4px 8px; border-radius: 999px; background-color: #0076E8; color: #FFFFFF; font-size: 13px; font-weight: 700; line-height: 16px; text-align: center;">${n}</span>
          </td>
        </tr>`,
    )
    .join("");
  const html = layoutHtml(
    title,
    `
      <h1 style="margin: 0 0 8px 0; font-size: 24px; font-weight: 700; letter-spacing: -0.02em; color: #111827;">${title}</h1>
      <p style="margin: 0 0 24px 0; font-size: 14px; color: #6B7280; line-height: 1.6;">${lead}</p>
      <table width="100%" cellpadding="0" cellspacing="0" style="background-color: #F7F9FC; border-radius: 16px; padding: 10px 20px; margin: 0 0 28px 0;">${list}</table>
      <a href="${url}" style="display: inline-block; background-color: #0076E8; color: #FFFFFF; font-size: 15px; font-weight: 600; text-decoration: none; padding: 14px 28px; border-radius: 999px;">Abrir painel</a>
      <p style="margin: 28px 0 0 0; font-size: 12px; color: #6B7280; line-height: 1.5;">${note}</p>
    `,
  );
  const text = `${title}\n\n${lead}\n\n${rows.map((r) => `- ${r.n} ${r.label}`).join("\n")}\n\nAbrir painel: ${url}\n\n${note}`;
  return deliver({ to: email, subject: title, html, text }, "Resumo");
}

/* ---------------- Aviso de um acontecimento (candidatura, entrega, mensagem, pagamento) ---------------- */

const escapeHtml = (v: string) => v.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

/** Um facto curto por baixo do texto: "Valor · 15 000 Kz". Nunca leva texto de outra conta. */
export interface EmailFact {
  label: string;
  value: string;
}

/** Cada etiqueta tem o seu símbolo e cor, para o e-mail se reconhecer à primeira vista. */
const THEMES: Record<string, { glyph: string; color: string; soft: string }> = {
  Candidatura: { glyph: "✦", color: "#0076E8", soft: "#EAF5FD" },
  Convite: { glyph: "✦", color: "#0076E8", soft: "#EAF5FD" },
  Entrega: { glyph: "▶", color: "#AF52DE", soft: "#F5ECFC" },
  Mensagem: { glyph: "✉", color: "#0076E8", soft: "#EAF5FD" },
  Nuvi: { glyph: "●", color: "#0076E8", soft: "#EAF5FD" },
  Pagamento: { glyph: "Kz", color: "#15803D", soft: "#EAF9EE" },
  Pedido: { glyph: "☰", color: "#B25E00", soft: "#FFF4E5" },
  Publicação: { glyph: "★", color: "#AF52DE", soft: "#F5ECFC" },
};
const GOOD = /aprovad|aceite|recebeste|pago|confirmad|publicad/i;
const BAD = /não |recusad|alteraç/i;

/**
 * Um e-mail curto com símbolo, etiqueta, título, uma frase, factos e um botão para a Nuvi.
 * O texto vem sempre da Nuvi (nunca o conteúdo de uma mensagem entre contas).
 */
export async function sendEventEmail({
  email,
  title,
  lead,
  cta,
  url,
  tag = "",
  facts = [],
}: {
  email: string;
  title: string;
  lead: string;
  cta: string;
  url: string;
  tag?: string;
  facts?: EmailFact[];
}): Promise<SendResult> {
  const safeUrl = /^https?:\/\//.test(url) ? url : "";
  const base = THEMES[tag] ?? { glyph: "●", color: BRAND_BLUE, soft: "#EAF5FD" };
  const theme =
    GOOD.test(title) && !BAD.test(title)
      ? { ...base, color: "#15803D", soft: "#EAF9EE" }
      : BAD.test(title)
        ? { ...base, color: "#B25E00", soft: "#FFF4E5" }
        : base;
  const rows = facts
    .filter((f) => f.label && f.value)
    .slice(0, 4)
    .map((f, i) => {
      const line = i === 0 ? "" : " border-top: 1px solid #E9ECF1;";
      return `
        <tr>
          <td style="padding: 9px 0; text-align: left; font-size: 13px; color: #6B7280;${line}">${escapeHtml(f.label)}</td>
          <td align="right" style="padding: 9px 0; text-align: right; font-size: 14px; font-weight: 600; color: #111827;${line}">${escapeHtml(f.value)}</td>
        </tr>`;
    })
    .join("");
  const html = layoutHtml(
    escapeHtml(title),
    `
      <div style="display: inline-block; width: 56px; height: 56px; border-radius: 18px; background-color: ${theme.soft}; color: ${theme.color}; font-size: ${theme.glyph.length > 1 ? "18px" : "26px"}; font-weight: 800; line-height: 56px; text-align: center; margin: 0 0 16px 0;">${theme.glyph}</div>
      ${tag ? `<p style="margin: 0 0 6px 0; font-size: 11.5px; font-weight: 700; letter-spacing: 0.08em; text-transform: uppercase; color: ${theme.color};">${escapeHtml(tag)}</p>` : ""}
      <h1 style="margin: 0 0 8px 0; font-size: 24px; font-weight: 700; letter-spacing: -0.02em; color: #111827;">${escapeHtml(title)}</h1>
      <p style="margin: 0 0 ${rows ? "22px" : "28px"} 0; font-size: 14.5px; color: #6B7280; line-height: 1.6;">${escapeHtml(lead)}</p>
      ${rows ? `<table width="100%" cellpadding="0" cellspacing="0" style="background-color: #F7F9FC; border-radius: 16px; padding: 6px 18px; margin: 0 0 26px 0;">${rows}</table>` : ""}
      <a href="${escapeHtml(safeUrl)}" style="display: inline-block; background-color: ${BRAND_BLUE}; color: #FFFFFF; font-size: 15px; font-weight: 600; text-decoration: none; padding: 14px 28px; border-radius: 999px;">${escapeHtml(cta)}</a>
      <p style="margin: 28px 0 0 0; font-size: 12px; color: #9CA3AF; line-height: 1.5;">Recebeste este e-mail porque tens uma conta na Nuvi. Podes desligar estes avisos em Gerir conta.</p>
    `,
  );
  const text = `${tag ? `${tag}\n` : ""}${title}\n\n${lead}\n${facts.map((f) => `\n${f.label}: ${f.value}`).join("")}\n\n${cta}: ${safeUrl}`;
  return deliver({ to: email, subject: title, html, text }, "Aviso");
}
