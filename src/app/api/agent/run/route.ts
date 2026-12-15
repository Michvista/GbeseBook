import { NextResponse } from "next/server";
import { getDb } from "@/db";
import { agentRuns } from "@/db/schema";
import { errorResponse } from "@/lib/server/errors";
import { getLedgerSnapshot } from "@/lib/server/ledger";
import { requireShopId } from "@/lib/server/session";
import { createAgentPlan } from "@/lib/domain";

export const runtime = "nodejs";

export async function POST() {
  try {
    const shopId = await requireShopId();
    const snapshot = await getLedgerSnapshot(shopId);
    const plan = createAgentPlan(snapshot);
    const db = getDb();
    if (plan.length) await db.insert(agentRuns).values(plan.map((run) => ({
      shopId, customerId: run.customerId, decision: run.decision, tone: run.tone,
      reason: run.reason, status: run.status,
    })));
    return NextResponse.json(plan);
  } catch (error) {
    return errorResponse(error);
  }
}
