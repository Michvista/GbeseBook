import type {
  AgentRun,
  Customer,
  Dispute,
  Entry,
  Payment,
  Reminder,
  Shop,
} from "@/lib/types";
import type {
  agentRuns,
  customers,
  disputes,
  entries,
  payments,
  reminders,
  shops,
} from "@/db/schema";

export function serializeShop(row: typeof shops.$inferSelect): Shop {
  return {
    id: row.id,
    shopName: row.shopName,
    ownerName: row.ownerName,
    phone: row.phone,
    language: row.language,
    bankName: row.bankName,
    accountNumber: row.accountNumber,
    accountName: row.accountName,
  };
}

export function serializeCustomer(row: typeof customers.$inferSelect): Customer {
  return {
    id: row.id,
    shopId: row.shopId,
    displayName: row.displayName,
    phone: row.phone,
    language: row.language,
    createdAt: row.createdAt.toISOString(),
  };
}

export function serializeEntry(row: typeof entries.$inferSelect): Entry {
  return {
    id: row.id,
    shopId: row.shopId,
    customerId: row.customerId,
    items: row.items,
    amountKobo: row.amountKobo,
    dueDate: row.dueDate,
    source: row.source,
    transcript: row.transcript,
    voiceUrl: row.voiceUrl,
    createdAt: row.createdAt.toISOString(),
  };
}

export function serializePayment(row: typeof payments.$inferSelect): Payment {
  return {
    id: row.id,
    shopId: row.shopId,
    customerId: row.customerId,
    amountKobo: row.amountKobo,
    method: row.method,
    paystackRef: row.paystackRef,
    createdAt: row.createdAt.toISOString(),
  };
}

export function serializeReminder(row: typeof reminders.$inferSelect): Reminder {
  return {
    id: row.id,
    shopId: row.shopId,
    customerId: row.customerId,
    tone: row.tone,
    language: row.language,
    message: row.message,
    receiptToken: row.receiptToken,
    createdAt: row.createdAt.toISOString(),
    openedAt: row.openedAt?.toISOString() ?? null,
  };
}

export function serializeAgentRun(row: typeof agentRuns.$inferSelect): AgentRun {
  return {
    id: row.id,
    customerId: row.customerId,
    decision: row.decision,
    tone: row.tone,
    reason: row.reason,
    status: row.status,
    createdAt: row.createdAt.toISOString(),
  };
}

export function serializeDispute(row: typeof disputes.$inferSelect): Dispute {
  return {
    id: row.id,
    shopId: row.shopId,
    customerId: row.customerId,
    entryId: row.entryId,
    reason: row.reason,
    status: row.status,
    createdAt: row.createdAt.toISOString(),
  };
}
