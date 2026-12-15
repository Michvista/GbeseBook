import type { Metadata } from "next";
import { AgentScreen } from "@/components/agent-screen";

export const metadata: Metadata = { title: "Today — Gbese Agent" };

export default function AgentPage() {
  return <AgentScreen />;
}
