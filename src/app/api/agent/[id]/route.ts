import { and, eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { getDb } from "@/db";
import { agentRuns } from "@/db/schema";
import { errorResponse, HttpError, parseJson } from "@/lib/server/errors";
import { requireShopId } from "@/lib/server/session";
import { idSchema } from "@/lib/server/validation";
import { z } from "zod";

export const runtime = "nodejs";
const updateSchema = z.object({ status: z.literal("dismissed") });

export async function PATCH(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const shopId = await requireShopId();
    const { id: rawId } = await context.params;
    const id = idSchema.parse(rawId);
    await parseJson(request, updateSchema);
    const [updated] = await getDb().update(agentRuns).set({ status: "dismissed" })
      .where(and(eq(agentRuns.id, id), eq(agentRuns.shopId, shopId), eq(agentRuns.status, "draft"))).returning({ id: agentRuns.id });
    if (!updated) throw new HttpError(404, "That reminder is no longer waiting.", "AGENT_RUN_NOT_FOUND");
    return NextResponse.json({ dismissed: true });
  } catch (error) {
    return errorResponse(error);
  }
}
