import { and, eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { getDb } from "@/db";
import { disputes } from "@/db/schema";
import { errorResponse, HttpError, parseJson } from "@/lib/server/errors";
import { requireShopId } from "@/lib/server/session";
import { idSchema } from "@/lib/server/validation";
import { z } from "zod";

export const runtime = "nodejs";
const updateSchema = z.object({ status: z.literal("resolved") });

export async function PATCH(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const shopId = await requireShopId();
    const { id: rawId } = await context.params;
    const id = idSchema.parse(rawId);
    await parseJson(request, updateSchema);
    const [updated] = await getDb().update(disputes).set({ status: "resolved" })
      .where(and(eq(disputes.id, id), eq(disputes.shopId, shopId), eq(disputes.status, "open"))).returning({ id: disputes.id });
    if (!updated) throw new HttpError(404, "That correction is no longer open.", "DISPUTE_NOT_FOUND");
    return NextResponse.json({ resolved: true });
  } catch (error) {
    return errorResponse(error);
  }
}
