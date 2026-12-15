import { NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { getDb } from "@/db";
import { customers } from "@/db/schema";
import { errorResponse, HttpError, parseJson } from "@/lib/server/errors";
import { requireShopId } from "@/lib/server/session";
import { languageSchema } from "@/lib/server/validation";
import { z } from "zod";

export const runtime = "nodejs";
const patchSchema = z.object({ displayName: z.string().trim().min(1).max(120).optional(), phone: z.string().trim().max(24).optional(), language: languageSchema.optional() }).refine((value) => Object.keys(value).length > 0);

export async function PATCH(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const shopId = await requireShopId();
    const { id } = await context.params;
    const patch = await parseJson(request, patchSchema);
    const [customer] = await getDb().update(customers).set(patch).where(and(eq(customers.id, id), eq(customers.shopId, shopId))).returning({ id: customers.id });
    if (!customer) throw new HttpError(404, "Customer not found in this shop.", "CUSTOMER_NOT_FOUND");
    return NextResponse.json({ ok: true });
  } catch (error) {
    return errorResponse(error);
  }
}
