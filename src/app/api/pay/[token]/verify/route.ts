import { NextResponse } from "next/server";
import { z } from "zod";
import { getDb } from "@/db";
import { payments } from "@/db/schema";
import { errorResponse, HttpError, parseJson, requireEnv } from "@/lib/server/errors";
import { getReceiptRecord } from "@/lib/server/ledger";
import { receiptTokenSchema } from "@/lib/server/validation";

export const runtime = "nodejs";
const verifySchema = z.object({ reference: z.string().trim().regex(/^gbese_[a-f0-9]{32}$/) });

/**
 * Called by the receipt page when Paystack sends the customer back. Asks Paystack
 * directly whether the reference succeeded, so a payment is recorded even if the
 * webhook is slow or not configured. Same checks as the webhook; idempotent on
 * the Paystack reference, so the webhook and this route can both arrive safely.
 */
export async function POST(request: Request, context: { params: Promise<{ token: string }> }) {
  try {
    const { token: rawToken } = await context.params;
    const token = receiptTokenSchema.parse(rawToken);
    const { reference } = await parseJson(request, verifySchema);
    const secret = requireEnv("PAYSTACK_SECRET_KEY");
    const response = await fetch(`https://api.paystack.co/transaction/verify/${encodeURIComponent(reference)}`, {
      headers: { Authorization: `Bearer ${secret}` },
      cache: "no-store",
      signal: AbortSignal.timeout(15_000),
    });
    const result = await response.json().catch(() => null);
    const data = result?.data;
    if (!response.ok || result?.status !== true || !data) throw new HttpError(502, "Payment check could not finish. Try again.", "PAYMENT_VERIFY_FAILED");
    if (data.status !== "success") return NextResponse.json({ recorded: false, status: String(data.status ?? "unknown") });
    const amount = Number(data.amount);
    if (data.reference !== reference || data.currency !== "NGN" || data.metadata?.gbese_receipt_token !== token || !Number.isSafeInteger(amount) || amount <= 0 || amount !== Number(data.metadata?.gbese_balance_kobo)) {
      throw new HttpError(400, "Payment details do not match this receipt.", "PAYMENT_DETAILS_INVALID");
    }
    const db = getDb();
    const { receipt, shopId } = await getReceiptRecord(token);
    if (receipt.payments.some((payment) => payment.paystackRef === reference)) return NextResponse.json({ recorded: true });
    if (receipt.balanceKobo < amount) throw new HttpError(409, "The receipt balance changed before payment confirmation.", "BALANCE_CHANGED");
    await db.insert(payments).values({ shopId, customerId: receipt.customer.id, amountKobo: amount, method: "paystack", paystackRef: reference })
      .onConflictDoNothing({ target: payments.paystackRef });
    return NextResponse.json({ recorded: true });
  } catch (error) {
    return errorResponse(error);
  }
}
