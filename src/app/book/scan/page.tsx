import type { Metadata } from "next";
import { ScanScreen } from "@/components/scan-screen";

export const metadata: Metadata = { title: "Scan the old book" };

export default function ScanPage() {
  return <ScanScreen />;
}
