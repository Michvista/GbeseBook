import { afterEach, describe, expect, it, vi } from "vitest";
import { transcribeWithSpitch } from "@/lib/server/spitch-transcription";

describe("voice transcription fallback", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
  });

  it("returns the transcript from a successful response", async () => {
    vi.stubEnv("SPITCH_API_KEY", "sample-key");
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(Response.json({ text: "Iya Bisi collect rice, 1800 naira" })));
    const audio = new File(["sample"], "note.webm", { type: "audio/webm" });
    await expect(transcribeWithSpitch(audio, "pcm")).resolves.toContain("Iya Bisi");
  });

  it("returns a retryable error when the speech service cannot be reached", async () => {
    vi.stubEnv("SPITCH_API_KEY", "sample-key");
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("Connection timed out")));
    const audio = new File(["sample"], "note.webm", { type: "audio/webm" });
    await expect(transcribeWithSpitch(audio, "pcm")).rejects.toMatchObject({ status: 503, code: "VOICE_UNAVAILABLE" });
  });
});
