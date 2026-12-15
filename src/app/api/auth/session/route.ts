import { NextResponse } from "next/server";
import { errorResponse } from "@/lib/server/errors";
import { getShopById } from "@/lib/server/ledger";
import { getSession } from "@/lib/server/session";

export const runtime = "nodejs";

export async function GET() {
  try {
    const session = await getSession();
    if (!session.shopId) return NextResponse.json({ authenticated: false, shop: null });

    const shop = await getShopById(session.shopId);
    if (!shop) {
      session.destroy();
      return NextResponse.json({ authenticated: false, shop: null });
    }
    return NextResponse.json({ authenticated: true, shop });
  } catch (error) {
    return errorResponse(error);
  }
}
