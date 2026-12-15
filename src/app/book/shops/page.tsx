import type { Metadata } from "next";
import { ShopsScreen } from "@/components/shops-screen";

export const metadata: Metadata = { title: "My shops — Gbese Book" };

export default function ShopsPage() {
  return <ShopsScreen />;
}