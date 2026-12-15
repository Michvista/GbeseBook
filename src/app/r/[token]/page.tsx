import type { Metadata } from "next";
import { ReceiptScreen } from "@/components/receipt-screen";

export const metadata: Metadata = { title: "Customer receipt", robots: { index: false, follow: false } };

export default async function ReceiptPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  return <ReceiptScreen token={token} />;
}
