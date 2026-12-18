import { describe, expect, it, vi } from "vitest";
import { GoogleGenAI, type GenerateContentParameters } from "@google/genai";
import { generateGeminiContent } from "@/lib/server/gemini";

const params: GenerateContentParameters = {
  model: "gemini-3.5-flash",
  contents: "Return a short draft.",
};

describe("Gemini draft generation", () => {
  it("tries the fallback when the primary model stops responding", async () => {
    vi.useFakeTimers();
    try {
      const generateContent = vi.fn()
        .mockImplementationOnce(() => new Promise(() => {}))
        .mockResolvedValueOnce({ text: '{"ok":true}' });
      const ai = { models: { generateContent } } as unknown as GoogleGenAI;
      const result = generateGeminiContent(ai, params);
      await vi.advanceTimersByTimeAsync(12_000);
      await expect(result).resolves.toMatchObject({ text: '{"ok":true}' });
      expect(generateContent).toHaveBeenCalledTimes(2);
    } finally {
      vi.useRealTimers();
    }
  });

  it("falls back to Flash Lite when the configured model is missing or busy", async () => {
    const generateContent = vi.fn()
      .mockRejectedValueOnce(Object.assign(new Error("not available"), { status: 503 }))
      .mockResolvedValueOnce({ text: '{"ok":true}' });
    const ai = { models: { generateContent } } as unknown as GoogleGenAI;

    const result = await generateGeminiContent(ai, params);

    expect(result.text).toBe("{\"ok\":true}");
    expect(generateContent.mock.calls.map(([call]) => call.model)).toEqual(["gemini-3.5-flash", "gemini-3.1-flash-lite"]);
  });

  it("returns a clear retryable error when both supported models are unavailable", async () => {
    const generateContent = vi.fn().mockRejectedValue(Object.assign(new Error("busy"), { status: 503 }));
    const ai = { models: { generateContent } } as unknown as GoogleGenAI;

    await expect(generateGeminiContent(ai, params)).rejects.toMatchObject({ status: 503, code: "AI_TEMPORARILY_UNAVAILABLE" });
  });
});
