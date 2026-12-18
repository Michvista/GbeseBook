import { describe, expect, it } from "vitest";
import { seedLedger } from "@/lib/demo";
import { createAgentPlan } from "@/lib/domain";
import { applyAgentCall } from "@/lib/server/ai-agent";

describe("agent tool decisions", () => {
  it("lists only overdue customers and reads their history", () => {
    const snapshot = seedLedger();
    const plan = createAgentPlan(snapshot);
    const run = plan.find((item) => item.decision === "remind")!;
    const list = applyAgentCall({ name: "listOverdue" }, plan, snapshot);
    expect(list.customers).toHaveLength(plan.length);
    expect(applyAgentCall({ name: "getHistory", args: { customerId: run.customerId } }, plan, snapshot)).toMatchObject({ eligible: true });
  });

  it("keeps reminders within the history-based tone limit", () => {
    const snapshot = seedLedger();
    const plan = createAgentPlan(snapshot);
    const run = plan.find((item) => item.decision === "remind" && item.tone === "soft")!;
    expect(applyAgentCall({ name: "draftReminder", args: { customerId: run.customerId, tone: "firm" } }, plan, snapshot)).toHaveProperty("error");
    expect(applyAgentCall({ name: "draftReminder", args: { customerId: run.customerId, tone: "soft" } }, plan, snapshot)).toMatchObject({ prepared: true });
  });

  it("defers a decision without sending anything", () => {
    const snapshot = seedLedger();
    const plan = createAgentPlan(snapshot);
    const run = plan.find((item) => item.decision === "remind")!;
    expect(applyAgentCall({ name: "skip", args: { customerId: run.customerId } }, plan, snapshot)).toMatchObject({ skipped: true });
    expect(run.status).toBe("dismissed");
    expect(applyAgentCall({ name: "draftReminder", args: { customerId: run.customerId, tone: "soft" } }, plan, snapshot)).toHaveProperty("error");
  });
});
