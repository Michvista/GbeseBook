import { NextResponse } from "next/server";
import { errorResponse } from "@/lib/server/errors";
import { getLedgerSnapshot } from "@/lib/server/ledger";
import { requireShopId } from "@/lib/server/session";

export const runtime = "nodejs";

export async function GET() {
  try {
    const shopId = await requireShopId();
    return NextResponse.json(await getLedgerSnapshot(shopId));
  } catch (error) {
    return errorResponse(error);
  }
}
