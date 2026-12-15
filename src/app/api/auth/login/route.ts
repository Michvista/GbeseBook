import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { eq } from "drizzle-orm";
import { getDb } from "@/db";
import { shops } from "@/db/schema";
import { normaliseNigerianPhone } from "@/lib/domain";
import { errorResponse, HttpError, parseJson } from "@/lib/server/errors";
import { getSession } from "@/lib/server/session";
import { serializeShop } from "@/lib/server/serialize";
import { loginSchema } from "@/lib/server/validation";

export const runtime = "nodejs";

const LOCK_MINUTES = 10;
const MAX_FAILURES = 5;

export async function POST(request: Request) {
  try {
    const session = await getSession();
    const body = await parseJson(request, loginSchema);
    const phone = normaliseNigerianPhone(body.phone);
    if (!phone) throw new HttpError(401, "Phone number or PIN is incorrect.", "INVALID_LOGIN");

    const db = getDb();
    const [shop] = await db.select().from(shops).where(eq(shops.phone, phone)).limit(1);
    const now = Date.now();
    const lockedUntil = shop?.pinLockedUntil?.getTime() ?? 0;
    if (shop && lockedUntil > now) {
      throw new HttpError(423, "Too many failed PIN attempts. Try again later.", "PIN_LOCKED", {
        retryAfterSeconds: Math.ceil((lockedUntil - now) / 1000),
      });
    }

    const valid = shop ? await bcrypt.compare(body.pin, shop.pinHash) : false;
    if (!shop || !valid) {
      if (shop) {
        const previousFailures = shop.pinLockedUntil ? 0 : shop.failedPinAttempts;
        const failedPinAttempts = previousFailures + 1;
        const pinLockedUntil =
          failedPinAttempts >= MAX_FAILURES
            ? new Date(now + LOCK_MINUTES * 60 * 1000)
            : null;
        await db
          .update(shops)
          .set({ failedPinAttempts, pinLockedUntil })
          .where(eq(shops.id, shop.id));

        if (pinLockedUntil) {
          throw new HttpError(423, "Too many failed PIN attempts. Try again in 10 minutes.", "PIN_LOCKED", {
            retryAfterSeconds: LOCK_MINUTES * 60,
          });
        }
      }
      throw new HttpError(401, "Phone number or PIN is incorrect.", "INVALID_LOGIN");
    }

    if (shop.failedPinAttempts !== 0 || shop.pinLockedUntil) {
      await db
        .update(shops)
        .set({ failedPinAttempts: 0, pinLockedUntil: null })
        .where(eq(shops.id, shop.id));
    }

    session.shopId = shop.id;
    await session.save();
    return NextResponse.json({ shop: serializeShop(shop) });
  } catch (error) {
    return errorResponse(error);
  }
}
