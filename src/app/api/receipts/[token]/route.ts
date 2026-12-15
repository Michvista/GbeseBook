import { NextResponse } from "next/server";
import { errorResponse } from "@/lib/server/errors";
import { getReceiptPayload, markReceiptOpened } from "@/lib/server/ledger";
import { receiptTokenSchema } from "@/lib/server/validation";

export const runtime = "nodejs";

export async function GET(
  _request: Request,
  context: { params: Promise<{ token: string }> },
) {
  try {
    const { token: rawToken } = await context.params;
    const parsed = receiptTokenSchema.safeParse(rawToken);
    if (!parsed.success) {
      return NextResponse.json({ error: "Receipt token is invalid.", code: "INVALID_RECEIPT_TOKEN" }, { status: 400 });
    }
    const receipt = await getReceiptPayload(parsed.data);
    await markReceiptOpened(parsed.data);
    return NextResponse.json(receipt, { headers: { "Cache-Control": "private, no-store" } });
  } catch (error) {
    return errorResponse(error);
  }
}
