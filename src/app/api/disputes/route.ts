import { NextResponse } from "next/server";
import { getDb } from "@/db";
import { disputes } from "@/db/schema";
import { errorResponse, HttpError, parseJson } from "@/lib/server/errors";
import { getReceiptPayload } from "@/lib/server/ledger";
import { serializeDispute } from "@/lib/server/serialize";
import { disputeSchema } from "@/lib/server/validation";

export const runtime = "nodejs";

export async function POST(request: Request) {
  try {
    const body = await parseJson(request, disputeSchema);
    const receipt = await getReceiptPayload(body.token);
    if (body.entryId && !receipt.entries.some((entry) => entry.id === body.entryId)) {
      throw new HttpError(400, "That entry does not belong to this receipt.", "ENTRY_NOT_ON_RECEIPT");
    }

    const [dispute] = await getDb()
      .insert(disputes)
      .values({
        shopId: receipt.entries[0]?.shopId ?? (await getShopIdForReceipt(body.token)),
        customerId: receipt.customer.id,
        entryId: body.entryId ?? null,
        reason: body.reason,
      })
      .returning();
    return NextResponse.json({ dispute: serializeDispute(dispute) }, { status: 201 });
  } catch (error) {
    return errorResponse(error);
  }
}

async function getShopIdForReceipt(token: string): Promise<string> {
  const { receiptLinks } = await import("@/db/schema");
  const { eq } = await import("drizzle-orm");
  const [link] = await getDb()
    .select({ shopId: receiptLinks.shopId })
    .from(receiptLinks)
    .where(eq(receiptLinks.token, token))
    .limit(1);
  if (!link) throw new HttpError(404, "Receipt not found.", "RECEIPT_NOT_FOUND");
  return link.shopId;
}
