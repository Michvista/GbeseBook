import { NextResponse } from "next/server";
import { and, eq, sql } from "drizzle-orm";
import { getDb } from "@/db";
import { customers, entries } from "@/db/schema";
import { errorResponse, HttpError, parseJson } from "@/lib/server/errors";
import { serializeEntry } from "@/lib/server/serialize";
import { requireShopId } from "@/lib/server/session";
import { entrySchema } from "@/lib/server/validation";

export const runtime = "nodejs";

export async function POST(request: Request) {
  try {
    const shopId = await requireShopId();
    const body = await parseJson(request, entrySchema);
    const entry = await getDb().transaction(async (tx) => {
      let customerId: string;
      if (body.customer.id) {
        const [customer] = await tx
          .select()
          .from(customers)
          .where(and(eq(customers.id, body.customer.id), eq(customers.shopId, shopId)))
          .limit(1);
        if (!customer) throw new HttpError(404, "Customer not found in this shop.", "CUSTOMER_NOT_FOUND");
        customerId = customer.id;
        await tx
          .update(customers)
          .set({
            displayName: body.customer.displayName,
            phone: body.customer.phone?.trim() || customer.phone,
            language: body.customer.language ?? customer.language,
          })
          .where(and(eq(customers.id, customerId), eq(customers.shopId, shopId)));
      } else {
        const [existing] = await tx
          .select()
          .from(customers)
          .where(and(eq(customers.shopId, shopId), sql`lower(${customers.displayName}) = lower(${body.customer.displayName})`))
          .limit(1);
        if (existing) {
          customerId = existing.id;
        } else {
          const [customer] = await tx
          .insert(customers)
          .values({
            shopId,
            displayName: body.customer.displayName,
            phone: body.customer.phone?.trim() || "",
            language: body.customer.language ?? "en",
          })
          .returning();
          customerId = customer.id;
        }
      }

      const [entry] = await tx
        .insert(entries)
        .values({
          shopId,
          customerId,
          items: body.items,
          amountKobo: body.amountKobo,
          dueDate: body.dueDate,
          source: body.source,
          transcript: body.transcript,
          voiceUrl: body.voiceUrl ?? null,
        })
        .returning();
      return entry;
    });

    return NextResponse.json({ entry: serializeEntry(entry) }, { status: 201 });
  } catch (error) {
    return errorResponse(error);
  }
}
