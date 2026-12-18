import { HttpError } from "@/lib/server/errors";
import type { Language } from "@/lib/types";

export async function transcribeWithSpitch(audio: File, language: Language): Promise<string> {
  const key = process.env.SPITCH_API_KEY?.trim();
  if (!key) throw new HttpError(503, "Voice reading is busy. Type the entry or try again.", "VOICE_UNAVAILABLE");
  const form = new FormData();
  form.append("content", audio, audio.name || "voice.webm");
  if (language !== "pcm") form.append("language", language);
  let response: Response;
  try {
    response = await fetch("https://api.spitch.app/v1/transcriptions", {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "X-Data-Retention": "false" },
      body: form,
      signal: AbortSignal.timeout(12_000),
    });
  } catch {
    throw new HttpError(503, "Voice reading is busy. Type the entry or try again.", "VOICE_UNAVAILABLE");
  }
  if (!response.ok) throw new HttpError(503, "Voice reading is busy. Type the entry or try again.", "VOICE_UNAVAILABLE");
  const result = await response.json() as { text?: unknown };
  if (typeof result.text !== "string" || !result.text.trim()) {
    throw new HttpError(502, "I could not hear the words clearly. Type the entry or try again.", "VOICE_UNCLEAR");
  }
  return result.text.slice(0, 20_000);
}
