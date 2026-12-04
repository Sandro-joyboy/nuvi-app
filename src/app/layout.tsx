import { Suspense } from "react";
import type { Metadata } from "next";
import localFont from "next/font/local";
import "./globals.css";
import Analytics from "./components/Analytics";
import SessionKeeper from "./components/auth/SessionKeeper";
import ConsentNotice from "./components/ConsentNotice";
import { THEME_BOOT_SCRIPT } from "./components/dashboard/theme-boot";

const gtMechanik = localFont({
  src: [
    {
      path: "./fonts/GT-Mechanik-Poly-Regular-Trial.woff2",
      weight: "400",
      style: "normal",
    },
    {
      path: "./fonts/GT-Mechanik-Poly-Medium-Trial.woff2",
      weight: "500",
      style: "normal",
    },
    {
      path: "./fonts/GT-Mechanik-Poly-Bold-Trial.woff2",
      weight: "700",
      style: "normal",
    },
  ],
  variable: "--font-gt-mechanik",
  display: "swap",
});

const sfPro = localFont({
  src: [
    {
      path: "./fonts/SFPRODISPLAYREGULAR.otf",
      weight: "400",
      style: "normal",
    },
    {
      path: "./fonts/SFPRODISPLAYMEDIUM.otf",
      weight: "500",
      style: "normal",
    },
    {
      path: "./fonts/SFPRODISPLAYBOLD.otf",
      weight: "700",
      style: "normal",
    },
  ],
  variable: "--font-sf-pro",
  display: "swap",
});

export const metadata: Metadata = {
  title: {
    default: "Nuvi",
    template: "%s | Nuvi",
  },
  description: "O lugar onde marcas encontram creators.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="pt"
      className={`${gtMechanik.variable} ${sfPro.variable}`}
      // data-theme é definido pelo script abaixo antes da hidratação
      suppressHydrationWarning
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_BOOT_SCRIPT }} />
      </head>
      <body className="antialiased font-sans text-white">
        {children}
        <SessionKeeper />
        {/* Lê o caminho (usePathname): com cacheComponents, tem de ficar dentro de Suspense. */}
        <Suspense fallback={null}>
          <ConsentNotice />
        </Suspense>
        {/* Só na Vercel: noutro sítio os scripts /_vercel/... não existem. */}
        {process.env.VERCEL && <Analytics />}
      </body>
    </html>
  );
}