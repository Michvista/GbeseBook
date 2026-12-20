import type { Metadata } from "next";
import { ReportScreen } from "@/components/report-screen";

export const metadata: Metadata = { title: "Credit record" };

export default function ReportPage() {
  return <ReportScreen />;
}
