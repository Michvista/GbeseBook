import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { getDb } from "@/db";
import { shops } from "@/db/schema";
import { normaliseNigerianPhone } from "@/lib/domain";
import { errorResponse, HttpError, isUniqueViolation, parseJson } from "@/lib/server/errors";
import { getSession } from "@/lib/server/session";
import { serializeShop } from "@/lib/server/serialize";
import { registerSchema } from "@/lib/server/validation";

export const runtime = "nodejs";

export async function POST(request: Request) {
  try {
    const session = await getSession();
    const body = await parseJson(request, registerSchema);
    const phone = normaliseNigerianPhone(body.phone);
    if (!phone) throw new HttpError(400, "Enter a valid Nigerian phone number.", "INVALID_PHONE");

    const pinHash = await bcrypt.hash(body.pin, 12);
    try {
      const [shop] = await getDb()
        .insert(shops)
        .values({
          shopName: body.shopName,
          ownerName: body.ownerName,
          phone,
          pinHash,
          language: body.language,
          bankName: body.bankName?.trim() || null,
          accountNumber: body.accountNumber || null,
          accountName: body.accountName?.trim() || null,
        })
        .returning();

      session.shopId = shop.id;
      await session.save();
      return NextResponse.json({ shop: serializeShop(shop) }, { status: 201 });
    } catch (error) {
      if (isUniqueViolation(error)) {
        throw new HttpError(409, "A shop already uses this phone number.", "PHONE_IN_USE");
      }
      throw error;
    }
  } catch (error) {
    return errorResponse(error);
  }
}
