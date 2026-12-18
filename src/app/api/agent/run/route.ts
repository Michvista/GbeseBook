import { NextResponse } from "next/server";
import { and, eq, gte, lt } from "drizzle-orm";
import { getDb } from "@/db";
import { agentRuns } from "@/db/schema";
import { errorResponse } from "@/lib/server/errors";
import { getLedgerSnapshot } from "@/lib/server/ledger";
import { requireShopId } from "@/lib/server/session";
import { planWithGemini } from "@/lib/server/ai-agent";
import { lagosDate } from "@/lib/domain";

export const runtime = "nodejs";

export async function POST() {
  try {
    const shopId = await requireShopId();
    const snapshot = await getLedgerSnapshot(shopId);
    const plan = await planWithGemini(snapshot);
    const db = getDb();
    const start = new Date(`${lagosDate()}T00:00:00+01:00`);
    const end = new Date(start.getTime() + 86_400_000);
    const existing = await db.select({ customerId: agentRuns.customerId }).from(agentRuns)
      .where(and(eq(agentRuns.shopId, shopId), gte(agentRuns.createdAt, start), lt(agentRuns.createdAt, end)));
    const seen = new Set(existing.map((row) => row.customerId));
    const fresh = plan.filter((run) => !seen.has(run.customerId));
    if (fresh.length) await db.insert(agentRuns).values(fresh.map((run) => ({
      shopId, customerId: run.customerId, decision: run.decision, tone: run.tone,
      reason: run.reason, status: run.status,
    })));
    return NextResponse.json(plan);
  } catch (error) {
    return errorResponse(error);
  }
}
