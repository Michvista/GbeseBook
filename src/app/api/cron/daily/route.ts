import { timingSafeEqual } from "node:crypto";
import { and, eq, gte, lt } from "drizzle-orm";
import { NextResponse } from "next/server";
import { getDb } from "@/db";
import { agentRuns, shops } from "@/db/schema";
import { createAgentPlan } from "@/lib/domain";
import { planWithGemini } from "@/lib/server/ai-agent";
import { errorResponse, HttpError } from "@/lib/server/errors";
import { getLedgerSnapshot } from "@/lib/server/ledger";

export const runtime = "nodejs";
export const maxDuration = 60;

function authorised(request: Request): boolean {
  const secret = process.env.CRON_SECRET?.trim();
  const supplied = request.headers.get("authorization")?.replace(/^Bearer\s+/i, "").trim();
  if (!secret || !supplied) return false;
  const expectedBytes = Buffer.from(secret);
  const suppliedBytes = Buffer.from(supplied);
  return expectedBytes.length === suppliedBytes.length && timingSafeEqual(expectedBytes, suppliedBytes);
}

export async function GET(request: Request) {
  try {
    if (!process.env.CRON_SECRET?.trim()) throw new HttpError(503, "Daily reminders are not configured yet.", "CRON_SECRET_MISSING");
    if (!authorised(request)) throw new HttpError(401, "This scheduled request is not authorised.", "CRON_UNAUTHORISED");

    const db = getDb();
    const allShops = await db.select({ id: shops.id }).from(shops);
    const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Lagos", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
    const start = new Date(`${today}T00:00:00+01:00`);
    const end = new Date(start.getTime() + 24 * 60 * 60 * 1000);
    let drafted = 0;
    const started = Date.now();

    for (const shop of allShops) {
      const [snapshot, existing] = await Promise.all([
        getLedgerSnapshot(shop.id),
        db.select({ customerId: agentRuns.customerId }).from(agentRuns).where(and(eq(agentRuns.shopId, shop.id), gte(agentRuns.createdAt, start), lt(agentRuns.createdAt, end))),
      ]);
      const seenToday = new Set(existing.map((row) => row.customerId));
      const baseline = createAgentPlan(snapshot);
      if (baseline.every((run) => seenToday.has(run.customerId))) continue;
      const candidates = Date.now() - started < 35_000 ? await planWithGemini(snapshot) : baseline;
      const plan = candidates.filter((run) => !seenToday.has(run.customerId));
      if (plan.length) {
        await db.insert(agentRuns).values(plan.map((run) => ({
          shopId: shop.id,
          customerId: run.customerId,
          decision: run.decision,
          tone: run.tone,
          reason: run.reason,
          status: run.status,
        })));
        drafted += plan.length;
      }
    }

    return NextResponse.json({ shopsChecked: allShops.length, remindersDrafted: drafted, sent: 0 });
  } catch (error) {
    return errorResponse(error);
  }
}
