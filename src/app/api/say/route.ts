import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { errorResponse, HttpError, parseJson } from "@/lib/server/errors";
import { saySchema } from "@/lib/server/validation";

export const runtime = "nodejs";
export const maxDuration = 20;
const BASE = "https://api.yarngpt.ai/api/v1";

export async function POST(request: Request) {
  try {
    const body = await parseJson(request, saySchema);
    if (process.env.TTS_PROVIDER?.trim().toLowerCase() === "spitch") {
      const key = process.env.SPITCH_API_KEY?.trim();
      if (!key) throw new HttpError(503, "Voice playback is unavailable right now.", "VOICE_NOT_CONFIGURED");
      const voices = { pcm: "justice", yo: "sade", ha: "amina", ig: "ngozi", en: "lina" } as const;
      const voice = voices[body.language];
      const language = body.language === "pcm" ? undefined : ({ yo: "yo", ha: "ha", ig: "ig", en: "en" } as const)[body.language];
      const response = await fetch("https://api.spitch.app/v1/speech", {
        method: "POST",
        headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
        body: JSON.stringify({ text: body.text.slice(0, 1000), voice, ...(language ? { language } : {}) }),
        cache: "no-store",
        signal: AbortSignal.timeout(20_000),
      });
      if (!response.ok) throw new HttpError(502, "Voice playback could not finish. Try again or use the phone's voice.", "VOICE_PROVIDER_ERROR");
      const contentType = response.headers.get("content-type") || "audio/mpeg";
      if (!contentType.startsWith("audio/")) throw new HttpError(502, "Voice playback returned an invalid audio file.", "VOICE_PROVIDER_INVALID_AUDIO");
      return new NextResponse(await response.arrayBuffer(), { headers: { "Content-Type": contentType, "Cache-Control": "private, no-store" } });
    }
    const key = process.env.YARNGPT_API_KEY?.trim();
    if (!key) throw new HttpError(503, "Voice playback is unavailable right now.", "VOICE_NOT_CONFIGURED");
    const headers = { Authorization: `Bearer ${key}`, "Content-Type": "application/json", "Idempotency-Key": randomUUID() };
    const queued = await fetch(`${BASE}/tts`, { method: "POST", headers, body: JSON.stringify({ text: body.text.slice(0, 1000), output_format: "mp3", target_language: body.language, ...(process.env.YARNGPT_VOICE ? { voice: process.env.YARNGPT_VOICE } : {}) }), cache: "no-store" });
    const job = await queued.json();
    if (!queued.ok || typeof job.job_id !== "string") throw new HttpError(502, "Voice playback could not start. Try the phone's voice instead.", "VOICE_PROVIDER_ERROR");
    for (let attempt = 0; attempt < 8; attempt += 1) {
      await new Promise((resolve) => setTimeout(resolve, 700));
      const statusResponse = await fetch(`${BASE}/status/${encodeURIComponent(job.job_id)}`, { headers: { Authorization: `Bearer ${key}` }, cache: "no-store" });
      const status = await statusResponse.json();
      if (!statusResponse.ok || status.status === "failed") throw new HttpError(502, status.user_message || "Voice playback did not finish. Try the phone's voice instead.", "VOICE_SYNTHESIS_FAILED");
      if (status.status === "completed" && typeof status.audio_url === "string") {
        const audioResponse = await fetch(status.audio_url, { cache: "no-store" });
        if (!audioResponse.ok) break;
        return new NextResponse(await audioResponse.arrayBuffer(), { headers: { "Content-Type": audioResponse.headers.get("content-type") || "audio/mpeg", "Cache-Control": "private, no-store" } });
      }
    }
    throw new HttpError(504, "Voice playback is taking too long. Tap again or use the phone's voice.", "VOICE_TIMEOUT");
  } catch (error) {
    return errorResponse(error);
  }
}
