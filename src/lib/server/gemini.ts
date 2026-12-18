import { HttpError } from "@/lib/server/errors";
import type { GenerateContentParameters, GoogleGenAI } from "@google/genai";

function statusOf(error: unknown): number | undefined {
  if (!error || typeof error !== "object" || !("status" in error)) return undefined;
  const status = Number((error as { status?: unknown }).status);
  return Number.isFinite(status) ? status : undefined;
}

async function generateWithDeadline(ai: GoogleGenAI, params: GenerateContentParameters) {
  const controller = new AbortController();
  let timer: ReturnType<typeof setTimeout> | undefined;
  const deadline = new Promise<never>((_, reject) => {
    timer = setTimeout(() => {
      reject(Object.assign(new Error("Draft generation timed out."), { status: 504 }));
      controller.abort();
    }, 12_000);
  });
  try {
    return await Promise.race([
      ai.models.generateContent({ ...params, config: { ...params.config, abortSignal: controller.signal } }),
      deadline,
    ]);
  } finally {
    if (timer) clearTimeout(timer);
  }
}

export async function generateGeminiContent(ai: GoogleGenAI, params: GenerateContentParameters) {
  try {
    return await generateWithDeadline(ai, params);
  } catch (primaryError) {
    const status = statusOf(primaryError);
    if (![404, 429, 500, 502, 503, 504].includes(status ?? 0)) throw primaryError;
    const fallbackModel = params.model === "gemini-3.1-flash-lite" ? "gemini-3.5-flash" : "gemini-3.1-flash-lite";
    try {
      return await generateWithDeadline(ai, { ...params, model: fallbackModel });
    } catch (fallbackError) {
      console.error("Gemini draft generation failed on primary and fallback models", { primaryStatus: status, fallbackStatus: statusOf(fallbackError) });
      throw new HttpError(503, "AI is busy right now. Your photo or voice note is still here; try again in a moment.", "AI_TEMPORARILY_UNAVAILABLE");
    }
  }
}
