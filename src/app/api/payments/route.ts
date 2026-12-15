import { NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { getDb } from "@/db";
import { customers, payments } from "@/db/schema";
import { errorResponse, HttpError, parseJson } from "@/lib/server/errors";
import { serializePayment } from "@/lib/server/serialize";
import { requireShopId } from "@/lib/server/session";
import { paymentSchema } from "@/lib/server/validation";

export const runtime = "nodejs";

export async function POST(request: Request) {
  try {
    const shopId = await requireShopId();
    const body = await parseJson(request, paymentSchema);
    const db = getDb();
    const [customer] = await db
      .select({ id: customers.id })
      .from(customers)
      .where(and(eq(customers.id, body.customerId), eq(customers.shopId, shopId)))
      .limit(1);
    if (!customer) throw new HttpError(404, "Customer not found in this shop.", "CUSTOMER_NOT_FOUND");

    const [payment] = await db
      .insert(payments)
      .values({ shopId, customerId: customer.id, amountKobo: body.amountKobo, method: body.method })
      .returning();
    return NextResponse.json({ payment: serializePayment(payment) }, { status: 201 });
  } catch (error) {
    return errorResponse(error);
  }
}
