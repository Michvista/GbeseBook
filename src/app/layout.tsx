import type { Metadata, Viewport } from "next";
import { Bowlby_One_SC, Familjen_Grotesk, Fragment_Mono, Shantell_Sans } from "next/font/google";
import { LedgerProvider } from "@/components/ledger-provider";
import { PaperTexture } from "@/components/paper-texture";
import { ServiceWorker } from "@/components/service-worker";
import { GuideCharacter } from "@/components/guide-character";
import "./globals.css";

const display = Bowlby_One_SC({ subsets: ["latin"], variable: "--font-display", display: "swap", weight: "400" });
const hand = Shantell_Sans({ subsets: ["latin"], variable: "--font-hand", display: "swap", weight: ["400", "500", "600", "700"] });
const mono = Fragment_Mono({ subsets: ["latin"], variable: "--font-mono", display: "swap", weight: "400" });
const ui = Familjen_Grotesk({ subsets: ["latin"], variable: "--font-ui", display: "swap", weight: ["400", "500", "600", "700"] });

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
        <GuideCharacter />
      </body>
    </html>
  );
}
