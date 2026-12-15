import { createHmac, timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import { getDb } from "@/db";
import { payments } from "@/db/schema";
import { errorResponse, HttpError } from "@/lib/server/errors";
import { getReceiptRecord } from "@/lib/server/ledger";
import { receiptTokenSchema } from "@/lib/server/validation";

export const runtime = "nodejs";

function constantTimeHexMatch(expected: Buffer, candidate: string): boolean {
  if (!/^[0-9a-f]{128}$/i.test(candidate)) return false;
  const actual = Buffer.from(candidate, "hex");
  return actual.length === expected.length && timingSafeEqual(actual, expected);
}

function verifySignature(rawBody: Buffer, request: Request): boolean {
  const modern = request.headers.get("paystack-signature");
  if (modern) {
    const signingSecret = process.env.PAYSTACK_WEBHOOK_SECRET?.trim();
    if (!signingSecret) return false;
    let timestamp: string | null = null;
    const signatures: string[] = [];
    for (const part of modern.split(",")) {
      const separator = part.indexOf("=");
      if (separator < 0) continue;
      const key = part.slice(0, separator).trim();
      const value = part.slice(separator + 1).trim();
      if (key === "t") {
        if (timestamp !== null || !/^\d+$/.test(value)) return false;
        timestamp = value;
      } else if (key === "v1") {
        const colon = value.indexOf(":");
        if (colon > 0) signatures.push(value.slice(colon + 1));
      }
    }
    if (!timestamp || !signatures.length || Math.abs(Date.now() / 1000 - Number(timestamp)) > 300) return false;
    const expected = createHmac("sha512", signingSecret).update(`${timestamp}.`).update(rawBody).digest();
    return signatures.some((signature) => constantTimeHexMatch(expected, signature));
  }

  const legacy = request.headers.get("x-paystack-signature") || "";
  const secret = process.env.PAYSTACK_SECRET_KEY?.trim();
  if (!secret) return false;
  const expected = createHmac("sha512", secret).update(rawBody).digest();
  return constantTimeHexMatch(expected, legacy);
}

export async function POST(request: Request) {
  try {
    const rawBody = Buffer.from(await request.arrayBuffer());
    if (!verifySignature(rawBody, request)) throw new HttpError(401, "Payment confirmation could not be verified.", "INVALID_PAYMENT_SIGNATURE");
    const event = JSON.parse(rawBody.toString("utf8"));
    if (event.event !== "charge.success") return NextResponse.json({ received: true });
    const data = event.data;
    const token = receiptTokenSchema.parse(data?.metadata?.gbese_receipt_token);
    const reference = typeof data?.reference === "string" ? data.reference : "";
    const amount = Number(data?.amount);
    const expectedAmount = Number(data?.metadata?.gbese_balance_kobo);
    if (!reference || !Number.isSafeInteger(amount) || amount <= 0 || amount !== expectedAmount || data?.currency !== "NGN") {
      throw new HttpError(400, "Payment details do not match this receipt.", "PAYMENT_DETAILS_INVALID");
    }
    const { receipt, shopId } = await getReceiptRecord(token);
    if (receipt.balanceKobo < amount) throw new HttpError(409, "The receipt balance changed before payment confirmation.", "BALANCE_CHANGED");
    const db = getDb();
    await db.insert(payments).values({ shopId, customerId: receipt.customer.id, amountKobo: amount, method: "paystack", paystackRef: reference })
      .onConflictDoNothing({ target: payments.paystackRef });
    return NextResponse.json({ received: true });
  } catch (error) {
    return errorResponse(error);
  }
}
