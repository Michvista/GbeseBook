import { afterEach, describe, expect, it, vi } from "vitest";
import { seedLedger } from "@/lib/demo";
import { createAgentPlan } from "@/lib/domain";
import { planWithGemini } from "@/lib/server/ai-agent";

const { generateContent } = vi.hoisted(() => ({ generateContent: vi.fn() }));
vi.mock("@google/genai", async (original) => {
  const actual = await original<typeof import("@google/genai")>();
  return { ...actual, GoogleGenAI: class { models = { generateContent }; } };
});

describe("Gemini agent loop", () => {
  afterEach(() => { vi.unstubAllEnvs(); generateContent.mockReset(); });

  it("returns tool responses to the model and keeps decisions as drafts", async () => {
    vi.stubEnv("GEMINI_API_KEY", "sample-key");
    const snapshot = seedLedger();
    const run = createAgentPlan(snapshot).find((item) => item.decision === "remind")!;
    const call = { name: "draftReminder", args: { customerId: run.customerId, tone: "soft" } };
    generateContent.mockResolvedValueOnce({ functionCalls: [call], candidates: [{ content: { role: "model", parts: [{ functionCall: call }] } }] })
      .mockResolvedValueOnce({ functionCalls: [] });
    const plan = await planWithGemini(snapshot);
    expect(generateContent).toHaveBeenCalledTimes(2);
    expect(plan.find((item) => item.customerId === run.customerId)).toMatchObject({ tone: "soft", status: "draft" });
    expect(generateContent.mock.calls[1][0].contents.at(-1).parts[0].functionResponse.response).toMatchObject({ prepared: true });
  });

  it("uses the ledger plan when the provider fails", async () => {
    vi.stubEnv("GEMINI_API_KEY", "sample-key");
    generateContent.mockRejectedValue(new Error("Unavailable"));
    const snapshot = seedLedger();
    const decisions = (runs: ReturnType<typeof createAgentPlan>) => runs.map(({ createdAt, ...run }) => { void createdAt; return run; });
    expect(decisions(await planWithGemini(snapshot))).toEqual(decisions(createAgentPlan(snapshot)));
  });
});
