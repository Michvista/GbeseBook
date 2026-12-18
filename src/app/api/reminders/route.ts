import { NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { nanoid } from "nanoid";
import { getDb } from "@/db";
import { customers, receiptLinks, reminders } from "@/db/schema";
import { formatNaira, friendlyDay, getCustomerBalance, itemsLabel, makeReminderMessage } from "@/lib/domain";
import { errorResponse, HttpError, isUniqueViolation, parseJson } from "@/lib/server/errors";
import { getLedgerSnapshot } from "@/lib/server/ledger";
import { serializeReminder } from "@/lib/server/serialize";
import { requireShopId } from "@/lib/server/session";
import { reminderSchema } from "@/lib/server/validation";

export const runtime = "nodejs";

export async function POST(request: Request) {
  try {
    const shopId = await requireShopId();
    const body = await parseJson(request, reminderSchema);
    const db = getDb();
    const [customer] = await db
      .select({ id: customers.id })
      .from(customers)
      .where(and(eq(customers.id, body.customerId), eq(customers.shopId, shopId)))
      .limit(1);
    if (!customer) throw new HttpError(404, "Customer not found in this shop.", "CUSTOMER_NOT_FOUND");

    const snapshot = await getLedgerSnapshot(shopId);
    const entries = snapshot.entries.filter((entry) => entry.customerId === customer.id);
    const customerName = snapshot.customers.find((item) => item.id === customer.id)?.displayName ?? "Customer";
    const balance = getCustomerBalance(customer.id, entries, snapshot.payments);
    const appUrl = (process.env.NEXT_PUBLIC_APP_URL?.trim() || new URL(request.url).origin).replace(/\/+$/, "");

    for (let attempt = 0; attempt < 3; attempt += 1) {
      const token = nanoid(22);
      const message = makeReminderMessage(body.language, body.tone, {
        name: customerName,
        shop: snapshot.shop.shopName,
        items: entries[0] ? itemsLabel(entries[0]) : "your items",
        day: entries[0] ? friendlyDay(entries[0].createdAt.slice(0, 10)) : "recently",
        balance: formatNaira(balance),
        link: `${appUrl}/r/${token}`,
      });
      try {
        const reminder = await db.transaction(async (tx) => {
          await tx.insert(receiptLinks).values({
            token,
            shopId,
            customerId: customer.id,
            expiresAt: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
          });
          const [row] = await tx
            .insert(reminders)
            .values({
              shopId,
              customerId: customer.id,
              tone: body.tone,
              language: body.language,
              message,
              receiptToken: token,
            })
            .returning();
          return row;
        });
        return NextResponse.json({ token, reminder: serializeReminder(reminder) }, { status: 201 });
      } catch (error) {
        if (!isUniqueViolation(error) || attempt === 2) throw error;
      }
    }

    throw new HttpError(500, "Could not allocate a receipt token.", "TOKEN_ALLOCATION_FAILED");
  } catch (error) {
    return errorResponse(error);
  }
}
