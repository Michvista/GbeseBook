import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import { LedgerProvider } from "@/components/ledger-provider";
import { PaperTexture } from "@/components/paper-texture";
import { ServiceWorker } from "@/components/service-worker";
import "./globals.css";

// Every face is the latin + latin-ext cut merged into one file so the naira sign
// (U+20A6) and Yorùbá dots (ọ ẹ ṣ) render in the real font, never a fallback.
const display = localFont({
  src: [
    { path: "./fonts/big-shoulders-display-800.woff2", weight: "800", style: "normal" },
    { path: "./fonts/big-shoulders-display-900.woff2", weight: "900", style: "normal" },
  ],
  variable: "--font-display",
  display: "swap",
});
// Caveat is the biro. It runs small, so size-adjust brings it up to the UI font's
// x-height. ọ and ẹ were added from Caveat's own dot-below accent.
const hand = localFont({
  src: [
    { path: "./fonts/caveat-400.woff2", weight: "400", style: "normal" },
    { path: "./fonts/caveat-700.woff2", weight: "700", style: "normal" },
  ],
  variable: "--font-hand",
  display: "swap",
  declarations: [{ prop: "size-adjust", value: "122%" }],
});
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
    <html lang="en" data-scroll-behavior="smooth" className={`${display.variable} ${hand.variable} ${ui.variable}`}>
      <body>
        <a className="skip-link" href="#main-content">Skip to content</a>
        <LedgerProvider>{children}</LedgerProvider>
        <PaperTexture />
        <ServiceWorker />
      </body>
    </html>
  );
}
