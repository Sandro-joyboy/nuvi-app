import type { NextConfig } from "next";

const dev = process.env.NODE_ENV !== "production";

// Vídeos das entregas: o browser envia e vê-os direto no Supabase Storage.
const storage = (() => {
  try {
    return process.env.SUPABASE_URL ? ` ${new URL(process.env.SUPABASE_URL).origin}` : "";
  } catch {
    return "";
  }
})();

// 'unsafe-inline' nos scripts: as páginas são geradas no build e o Next põe lá scripts próprios.
// Um nonce obrigaria a gerar todas as páginas a cada pedido. O resto impede carregar scripts
// de outros sites, enviar dados para fora e abrir a Nuvi dentro de outra página.
// Ao ligar um serviço externo (vídeos, pagamentos), acrescenta só o endereço dele.
const csp = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${dev ? " 'unsafe-eval'" : ""}`,
  "style-src 'self' 'unsafe-inline'",
  // As publicações do Instagram ligado (separador "Postagens" do perfil) vêm do CDN da Meta.
  // As miniaturas dos vídeos de exemplo das campanhas vêm do TikTok, YouTube e Meta (src/lib/example-thumbs.ts).
  "img-src 'self' data: blob: https://*.cdninstagram.com https://*.fbcdn.net https://i.ytimg.com https://*.tiktokcdn.com https://*.tiktokcdn-us.com https://*.tiktokcdn-eu.com",
  `media-src 'self' blob:${storage}`,
  "font-src 'self'",
  `connect-src 'self'${storage}${dev ? " ws: wss:" : ""}`,
  "object-src 'none'",
  "frame-src 'none'",
  "base-uri 'none'",
  "form-action 'self'",
  "frame-ancestors 'none'",
].join("; ");

const nextConfig: NextConfig = {
  allowedDevOrigins: ["192.168.1.4", "192.168.1.5", "localhost", "127.0.0.1"],
  cacheComponents: true,
  partialPrefetching: true,
  poweredByHeader: false,
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "Content-Security-Policy", value: csp },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=(), usb=()" },
          ...(dev ? [] : [{ key: "Strict-Transport-Security", value: "max-age=31536000" }]),
        ],
      },
      { source: "/api/:path*", headers: [{ key: "Cache-Control", value: "private, no-store" }] },
    ];
  },
};

export default nextConfig;
