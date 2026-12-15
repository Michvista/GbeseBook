export type Language = "pcm" | "yo" | "en" | "ha" | "ig";
export type Tone = "soft" | "normal" | "firm";
export type EntrySource = "voice" | "scan" | "manual";
export type PaymentMethod = "cash" | "transfer" | "paystack" | "moniepoint";
export type Confidence = "high" | "low";

export interface Shop {
  id: string;
  shopName: string;
  ownerName: string;
  phone: string;
  language: Language;
  bankName?: string | null;
  accountNumber?: string | null;
  accountName?: string | null;
  moniepointTerminalId?: string | null;
  moniepointBusinessId?: string | null;
}

export interface ShopGroup {
  shops: Shop[];
  activeShopId: string;
}

export interface Customer {
  id: string;
  shopId: string;
  displayName: string;
  phone: string;
  language: Language;
  createdAt: string;
}

export interface LedgerItem {
  name: string;
  qty: number;
  priceKobo: number | null;
}

export interface Entry {
  id: string;
  shopId: string;
  customerId: string;
  items: LedgerItem[];
  amountKobo: number;
  dueDate: string;
  source: EntrySource;
  transcript: string;
  voiceUrl?: string | null;
  createdAt: string;
}

export interface Payment {
  id: string;
  shopId: string;
  customerId: string;
  amountKobo: number;
  method: PaymentMethod;
  paystackRef?: string | null;
  createdAt: string;
}

export interface Reminder {
  id: string;
  shopId: string;
  customerId: string;
  tone: Tone;
  language: Language;
  message: string;
  receiptToken?: string | null;
  createdAt: string;
  openedAt?: string | null;
}

export interface Dispute {
  id: string;
  shopId: string;
  customerId: string;
  entryId?: string | null;
  reason: string;
  status: "open" | "resolved";
  createdAt: string;
}

export interface AgentRun {
  id: string;
  customerId: string;
  decision: "remind" | "skip";
  tone: Tone;
  reason: string;
  status: "draft" | "approved" | "dismissed";
  createdAt: string;
}

export interface LedgerSnapshot {
  shop: Shop;
  shops: Shop[];
  customers: Customer[];
  entries: Entry[];
  payments: Payment[];
  reminders: Reminder[];
  disputes: Dispute[];
  agentRuns: AgentRun[];
}

export interface VoiceDraft {
  intent: "debt" | "payment" | "unclear";
  customer: {
    existingId: string | null;
    spokenName: string;
  };
  items: Array<{
    name: string;
    qty: number;
    priceNaira: number | null;
  }>;
  amountNaira: number | null;
  paymentNaira?: number | null;
  dueDate: string | null;
  language: Language | "mixed";
  transcript: string;
  confidence: Confidence;
  question: string | null;
}

export interface CustomerLedger {
  customer: Customer;
  entries: Entry[];
  payments: Payment[];
  reminders: Reminder[];
  balanceKobo: number;
  oldestDueDate: string | null;
  daysOverdue: number;
  lastReminderAt: string | null;
}

export interface ReceiptPayload {
  token: string;
  shop: Pick<Shop, "shopName" | "ownerName" | "bankName" | "accountNumber" | "accountName">;
  customer: Pick<Customer, "id" | "displayName" | "language">;
  entries: Entry[];
  payments: Payment[];
  balanceKobo: number;
  expiresAt: string;
}
