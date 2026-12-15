import type { Metadata } from "next";
import { CustomerScreen } from "@/components/customer-screen";

export const metadata: Metadata = { title: "Customer page" };

export default async function CustomerPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <CustomerScreen customerId={id} />;
}
