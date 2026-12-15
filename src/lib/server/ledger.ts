import { and, desc, eq, isNull } from "drizzle-orm";
import { getDb } from "@/db";
import type { LedgerSnapshot, ReceiptPayload, Shop } from "@/lib/types";
import { HttpError } from "./errors";
import {
  serializeAgentRun,
  serializeCustomer,
  serializeDispute,
  serializeEntry,
  serializePayment,
  serializeReminder,
  serializeShop,
} from "./serialize";
import {
  agentRuns,
  customers,
  disputes,
  entries,
  payments,
  receiptLinks,
  reminders,
  shops,
} from "@/db/schema";

export async function getShopById(shopId: string): Promise<Shop | null> {
  const [row] = await getDb().select().from(shops).where(eq(shops.id, shopId)).limit(1);
  return row ? serializeShop(row) : null;
}

export async function getLedgerSnapshot(shopId: string): Promise<LedgerSnapshot> {
  const shop = await getShopById(shopId);
  if (!shop) throw new HttpError(401, "This shop session is no longer valid.", "INVALID_SESSION");

  const db = getDb();
  const shopRows = await db.select().from(shops).where(eq(shops.phone, shop.phone)).orderBy(desc(shops.createdAt));
  const [customerRows, entryRows, paymentRows, reminderRows, disputeRows, runRows] =
    await Promise.all([
      db.select().from(customers).where(eq(customers.shopId, shopId)).orderBy(desc(customers.createdAt)),
      db.select().from(entries).where(eq(entries.shopId, shopId)).orderBy(desc(entries.createdAt)),
      db.select().from(payments).where(eq(payments.shopId, shopId)).orderBy(desc(payments.createdAt)),
      db.select().from(reminders).where(eq(reminders.shopId, shopId)).orderBy(desc(reminders.createdAt)),
      db.select().from(disputes).where(eq(disputes.shopId, shopId)).orderBy(desc(disputes.createdAt)),
      db.select().from(agentRuns).where(eq(agentRuns.shopId, shopId)).orderBy(desc(agentRuns.createdAt)),
    ]);

  return {
    shop,
    shops: shopRows.map(serializeShop),
    customers: customerRows.map(serializeCustomer),
    entries: entryRows.map(serializeEntry),
    payments: paymentRows.map(serializePayment),
    reminders: reminderRows.map(serializeReminder),
    disputes: disputeRows.map(serializeDispute),
    agentRuns: runRows.map(serializeAgentRun),
  };
}

export interface ReceiptRecord {
  shopId: string;
  receipt: ReceiptPayload;
}

export async function getReceiptRecord(
  token: string,
  options: { allowExpired?: boolean } = {},
): Promise<ReceiptRecord> {
  const db = getDb();
  const [row] = await db
    .select({ link: receiptLinks, shop: shops, customer: customers })
    .from(receiptLinks)
    .innerJoin(shops, eq(shops.id, receiptLinks.shopId))
    .innerJoin(
      customers,
      and(
        eq(customers.id, receiptLinks.customerId),
        eq(customers.shopId, receiptLinks.shopId),
      ),
    )
    .where(eq(receiptLinks.token, token))
    .limit(1);

  if (!row) throw new HttpError(404, "This receipt link does not exist.", "RECEIPT_NOT_FOUND");
  if (!options.allowExpired && row.link.expiresAt.getTime() <= Date.now()) {
    throw new HttpError(410, "This receipt link has expired.", "RECEIPT_EXPIRED");
  }

  const [entryRows, paymentRows] = await Promise.all([
    db
      .select()
      .from(entries)
      .where(and(eq(entries.shopId, row.link.shopId), eq(entries.customerId, row.link.customerId)))
      .orderBy(desc(entries.createdAt)),
    db
      .select()
      .from(payments)
      .where(and(eq(payments.shopId, row.link.shopId), eq(payments.customerId, row.link.customerId)))
      .orderBy(desc(payments.createdAt)),
  ]);

  const serializedEntries = entryRows.map(serializeEntry);
  const serializedPayments = paymentRows.map(serializePayment);
  const debt = serializedEntries.reduce((total, entry) => total + entry.amountKobo, 0);
  const paid = serializedPayments.reduce((total, payment) => total + payment.amountKobo, 0);

  const receipt: ReceiptPayload = {
    token,
    shop: {
      shopName: row.shop.shopName,
      ownerName: row.shop.ownerName,
      bankName: row.shop.bankName,
      accountNumber: row.shop.accountNumber,
      accountName: row.shop.accountName,
    },
    customer: {
      id: row.customer.id,
      displayName: row.customer.displayName,
      language: row.customer.language,
    },
    entries: serializedEntries,
    payments: serializedPayments,
    balanceKobo: Math.max(0, debt - paid),
    expiresAt: row.link.expiresAt.toISOString(),
  };
  return { receipt, shopId: row.link.shopId };
}

export async function getReceiptPayload(token: string): Promise<ReceiptPayload> {
  const result = await getReceiptRecord(token);
  return result.receipt;
}

export async function markReceiptOpened(token: string): Promise<void> {
  await getDb()
    .update(reminders)
    .set({ openedAt: new Date() })
    .where(and(eq(reminders.receiptToken, token), isNull(reminders.openedAt)));
}

export type SerializedEntry = ReturnType<typeof serializeEntry>;
