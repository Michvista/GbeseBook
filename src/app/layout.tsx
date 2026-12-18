import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import { LedgerProvider } from "@/components/ledger-provider";
import { PaperTexture } from "@/components/paper-texture";
import { ServiceWorker } from "@/components/service-worker";
import "./globals.css";

const display = localFont({ src: [{ path: "./fonts/bowlby-one-sc-400.woff2", weight: "400", style: "normal" }], variable: "--font-display", display: "swap" });
const hand = localFont({
  src: [
    { path: "./fonts/shantell-sans-400.woff2", weight: "400", style: "normal" },
    { path: "./fonts/shantell-sans-500.woff2", weight: "500", style: "normal" },
    { path: "./fonts/shantell-sans-600.woff2", weight: "600", style: "normal" },
    { path: "./fonts/shantell-sans-700.woff2", weight: "700", style: "normal" },
  ],
  variable: "--font-hand",
  display: "swap",
});
const mono = localFont({ src: [{ path: "./fonts/fragment-mono-400.woff2", weight: "400", style: "normal" }], variable: "--font-mono", display: "swap" });
const ui = localFont({
  src: [
    { path: "./fonts/familjen-grotesk-400.woff2", weight: "400", style: "normal" },
    { path: "./fonts/familjen-grotesk-500.woff2", weight: "500", style: "normal" },
    { path: "./fonts/familjen-grotesk-600.woff2", weight: "600", style: "normal" },
    { path: "./fonts/familjen-grotesk-700.woff2", weight: "700", style: "normal" },
  ],
  variable: "--font-ui",
  display: "swap",
});

export const metadata: Metadata = {
  title: { default: "Gbese Book — Your book remembers", template: "%s | Gbese Book" },
  description: "Talk to log shop credit, send dignified WhatsApp reminders, and collect payment. Built by Team Win for Zura Hack.",
  applicationName: "Gbese Book",
  manifest: "/manifest.webmanifest",
  appleWebApp: { capable: true, title: "Gbese Book", statusBarStyle: "default" },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 5,
  themeColor: "#F4EEDC",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" data-scroll-behavior="smooth" className={`${display.variable} ${hand.variable} ${mono.variable} ${ui.variable}`}>
      <body>
        <a className="skip-link" href="#main-content">Skip to content</a>
        <LedgerProvider>{children}</LedgerProvider>
        <PaperTexture />
        <ServiceWorker />
      </body>
    </html>
  );
}
