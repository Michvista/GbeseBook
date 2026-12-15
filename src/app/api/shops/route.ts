import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { getDb } from "@/db";
import { shops } from "@/db/schema";
import { errorResponse, HttpError, parseJson } from "@/lib/server/errors";
import { requireShopId } from "@/lib/server/session";
import { createShopSchema } from "@/lib/server/validation";
import { serializeShop } from "@/lib/server/serialize";

export const runtime = "nodejs";

export async function POST(request: Request) {
  try {
    const activeShopId = await requireShopId();
    const body = await parseJson(request, createShopSchema);
    const db = getDb();
    const [activeShop] = await db.select().from(shops).where(eq(shops.id, activeShopId)).limit(1);
    if (!activeShop) throw new HttpError(401, "This shop session is no longer valid.", "INVALID_SESSION");
    const [shop] = await db.insert(shops).values({
      shopName: body.shopName,
      ownerName: activeShop.ownerName,
      phone: activeShop.phone,
      pinHash: activeShop.pinHash,
      language: body.language,
    }).returning();
    return NextResponse.json({ shop: serializeShop(shop) }, { status: 201 });
  } catch (error) {
    return errorResponse(error);
  }
}
