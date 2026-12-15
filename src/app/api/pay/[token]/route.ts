import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { errorResponse, HttpError, parseJson, requireEnv } from "@/lib/server/errors";
import { getReceiptRecord } from "@/lib/server/ledger";
import { receiptTokenSchema } from "@/lib/server/validation";
import { z } from "zod";

export const runtime = "nodejs";
const checkoutSchema = z.object({ email: z.string().trim().email().max(254) });

export async function POST(request: Request, context: { params: Promise<{ token: string }> }) {
  try {
    const { token: rawToken } = await context.params;
    const token = receiptTokenSchema.parse(rawToken);
    const { email } = await parseJson(request, checkoutSchema);
    const { receipt } = await getReceiptRecord(token);
    if (receipt.balanceKobo <= 0) throw new HttpError(409, "This balance don clear already.", "NO_BALANCE_DUE");
    const secret = requireEnv("PAYSTACK_SECRET_KEY");
    const mode = process.env.PAYSTACK_MODE?.trim() || "test";
    if (mode !== "test" && mode !== "live") throw new HttpError(503, "Payment setup needs a valid mode.", "PAYMENT_MODE_INVALID");
    if ((process.env.NEXT_PUBLIC_PAYSTACK_MODE?.trim() || "test") !== mode) throw new HttpError(503, "Payment mode labels do not match. Ask the shop to check its payment setup.", "PAYMENT_MODE_MISMATCH");
    if (mode === "live" && !secret.startsWith("sk_live_")) throw new HttpError(503, "Live checkout needs a live payment key.", "LIVE_KEY_REQUIRED");
    if (mode === "test" && !secret.startsWith("sk_test_")) throw new HttpError(503, "Test checkout needs a test payment key.", "TEST_KEY_REQUIRED");
    const reference = `gbese_${randomUUID().replaceAll("-", "")}`;
    const siteUrl = process.env.NEXT_PUBLIC_APP_URL?.trim() || new URL(request.url).origin;
    const callback = new URL(`/r/${token}`, siteUrl);
    callback.searchParams.set("reference", reference);
    const response = await fetch("https://api.paystack.co/transaction/initialize", {
      method: "POST",
      headers: { Authorization: `Bearer ${secret}`, "Content-Type": "application/json" },
      body: JSON.stringify({ email, amount: receipt.balanceKobo, currency: "NGN", reference, callback_url: callback.toString(), metadata: { gbese_receipt_token: token, gbese_balance_kobo: receipt.balanceKobo } }),
      cache: "no-store",
    });
    const result = await response.json();
    if (!response.ok || result.status !== true || typeof result.data?.authorization_url !== "string") {
      throw new HttpError(502, "Payment page could not open. Try a bank transfer or ask the shop.", "PAYMENT_PROVIDER_ERROR");
    }
    return NextResponse.json({ authorizationUrl: result.data.authorization_url, mode }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    return errorResponse(error);
  }
}
