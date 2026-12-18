import { GoogleGenAI, Type, type Content, type FunctionCall, type FunctionDeclaration } from "@google/genai";
import { buildCustomerLedgers, createAgentPlan } from "@/lib/domain";
import type { AgentRun, LedgerSnapshot, Tone } from "@/lib/types";

const idParameter = { type: Type.STRING, description: "Customer ID returned by listOverdue" };
const declarations: FunctionDeclaration[] = [
  { name: "listOverdue", description: "List overdue customer IDs, balances and days late.", parameters: { type: Type.OBJECT, properties: {} } },
  { name: "getHistory", description: "Get counts and timing for one overdue customer.", parameters: { type: Type.OBJECT, properties: { customerId: idParameter }, required: ["customerId"] } },
  { name: "draftReminder", description: "Prepare a template reminder for an eligible customer. This never sends a message.", parameters: { type: Type.OBJECT, properties: { customerId: idParameter, tone: { type: Type.STRING, enum: ["soft", "normal", "firm"] } }, required: ["customerId", "tone"] } },
  { name: "skip", description: "Defer a customer for owner review.", parameters: { type: Type.OBJECT, properties: { customerId: idParameter }, required: ["customerId"] } },
];

export function applyAgentCall(call: FunctionCall, plan: AgentRun[], snapshot: LedgerSnapshot): Record<string, unknown> {
  const args = call.args ?? {};
  const run = plan.find((item) => item.customerId === args.customerId);
  if (call.name === "listOverdue") {
    const ledgers = buildCustomerLedgers(snapshot);
    return { customers: plan.map((item) => {
      const ledger = ledgers.find((entry) => entry.customer.id === item.customerId);
      return { customerId: item.customerId, daysLate: ledger?.daysOverdue ?? 0, balanceKobo: ledger?.balanceKobo ?? 0, eligible: item.decision === "remind" };
    }) };
  }
  if (!run) return { error: "Customer is not on today's overdue list." };
  if (call.name === "getHistory") {
    const ledger = buildCustomerLedgers(snapshot).find((item) => item.customer.id === run.customerId);
    return { daysLate: ledger?.daysOverdue ?? 0, paymentCount: ledger?.payments.length ?? 0, reminderCount: ledger?.reminders.length ?? 0, eligible: run.decision === "remind" };
  }
  if (call.name === "draftReminder") {
    if (run.decision !== "remind") return { error: "Reminder cooldown is active." };
    const tone = args.tone as Tone;
    if (!["soft", "normal", "firm"].includes(tone)) return { error: "Choose a supported tone." };
    // Keep the ledger's conservative tone limit.
    const rank = { soft: 0, normal: 1, firm: 2 };
    if (rank[tone] > rank[run.tone]) return { error: "Requested tone exceeds the history-based limit." };
    run.tone = tone;
    return { prepared: true, tone };
  }
  if (call.name === "skip") {
    run.decision = "skip";
    run.status = "dismissed";
    run.reason = "The assistant suggests reviewing this reminder later. No message was sent.";
    return { skipped: true };
  }
  return { error: "Unknown action." };
}

export async function planWithGemini(snapshot: LedgerSnapshot): Promise<AgentRun[]> {
  const baseline = createAgentPlan(snapshot);
  const key = process.env.GEMINI_API_KEY?.trim();
  if (!key || !baseline.some((run) => run.decision === "remind")) return baseline;
  const plan = baseline.map((run) => ({ ...run }));
  const ai = new GoogleGenAI({ apiKey: key });
  const signal = AbortSignal.timeout(10_000);
  const contents: Content[] = [{ role: "user", parts: [{ text: "Review today's overdue list with listOverdue and getHistory. For each eligible customer call draftReminder with a respectful tone, or skip if human review is needed. Never send messages. Use only IDs returned by the tools." }] }];
  try {
    for (let round = 0; round < 3; round += 1) {
      const response = await ai.models.generateContent({
        model: process.env.GEMINI_MODEL?.trim() || "gemini-3.5-flash",
        contents,
        config: { tools: [{ functionDeclarations: declarations }], automaticFunctionCalling: { disable: true }, abortSignal: signal },
      });
      const calls = response.functionCalls ?? [];
      const content = response.candidates?.[0]?.content;
      if (!calls.length || !content) break;
      contents.push(content);
      contents.push({ role: "user", parts: calls.map((call) => ({
        functionResponse: { name: call.name, ...(call.id ? { id: call.id } : {}), response: applyAgentCall(call, plan, snapshot) },
      })) });
    }
    return plan;
  } catch {
    // The ledger rules still produce a usable plan when the provider is unavailable.
    return baseline;
  }
}
