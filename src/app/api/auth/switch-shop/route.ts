import { NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "@/db";
import { shops } from "@/db/schema";
import { errorResponse, HttpError, parseJson } from "@/lib/server/errors";
import { getSession } from "@/lib/server/session";

export const runtime = "nodejs";
const switchSchema = z.object({ shopId: z.string().uuid() });

export async function POST(request: Request) {
  try {
    const session = await getSession();
    if (!session.shopId) throw new HttpError(401, "Please sign in to continue.", "UNAUTHENTICATED");
    const { shopId } = await parseJson(request, switchSchema);
    const db = getDb();
    const [activeShop] = await db.select({ phone: shops.phone }).from(shops).where(eq(shops.id, session.shopId)).limit(1);
    if (!activeShop) throw new HttpError(401, "This shop session is no longer valid.", "INVALID_SESSION");
    const [targetShop] = await db.select({ id: shops.id }).from(shops)
      .where(and(eq(shops.id, shopId), eq(shops.phone, activeShop.phone))).limit(1);
    if (!targetShop) throw new HttpError(404, "That book is not connected to this login.", "SHOP_NOT_FOUND");
    session.shopId = targetShop.id;
    await session.save();
    return NextResponse.json({ ok: true });
  } catch (error) {
    return errorResponse(error);
  }
}
