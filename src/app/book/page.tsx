import type { Metadata } from "next";
import { HomeScreen } from "@/components/home-screen";

export const metadata: Metadata = { title: "Who owe me" };

export default function BookPage() {
  return <HomeScreen />;
}
