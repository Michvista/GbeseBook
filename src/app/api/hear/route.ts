import { GoogleGenAI } from "@google/genai";
import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "@/db";
import { customers, shops } from "@/db/schema";
import { errorResponse, HttpError } from "@/lib/server/errors";
import { generateGeminiContent } from "@/lib/server/gemini";
import { transcribeWithSpitch } from "@/lib/server/spitch-transcription";
import { requireShopId } from "@/lib/server/session";
import { draftFromTranscript } from "@/lib/transcript-draft";
import type { Language } from "@/lib/types";

export const runtime = "nodejs";
export const maxDuration = 45;

const customerContextSchema = z.array(z.object({ id: z.string().max(80), displayName: z.string().trim().min(1).max(120) })).max(500);
const voiceDraftSchema = z.object({
  intent: z.enum(["debt", "payment", "unclear"]),
  customer: z.object({ existingId: z.string().nullable(), spokenName: z.string().max(120) }),
  items: z.array(z.object({ name: z.string().max(120), qty: z.number().positive().max(100_000), priceNaira: z.number().nonnegative().nullable() })).max(50),
  amountNaira: z.number().positive().nullable(),
  paymentNaira: z.number().positive().nullable(),
  dueDate: z.string().nullable(),
  language: z.enum(["pcm", "yo", "en", "ha", "ig", "mixed"]),
  transcript: z.string().max(20_000),
  confidence: z.enum(["high", "low"]),
  question: z.string().nullable(),
});

const responseJsonSchema = {
  type: "object",
  properties: {
    intent: { type: "string", enum: ["debt", "payment", "unclear"] },
    customer: { type: "object", properties: { existingId: { type: ["string", "null"] }, spokenName: { type: "string" } }, required: ["existingId", "spokenName"] },
    items: { type: "array", items: { type: "object", properties: { name: { type: "string" }, qty: { type: "number" }, priceNaira: { type: ["number", "null"] } }, required: ["name", "qty", "priceNaira"] } },
    amountNaira: { type: ["number", "null"] }, paymentNaira: { type: ["number", "null"] }, dueDate: { type: ["string", "null"] },
    language: { type: "string", enum: ["pcm", "yo", "en", "ha", "ig", "mixed"] },
    transcript: { type: "string" }, confidence: { type: "string", enum: ["high", "low"] }, question: { type: ["string", "null"] },
  },
  required: ["intent", "customer", "items", "amountNaira", "paymentNaira", "dueDate", "language", "transcript", "confidence", "question"],
};

export async function POST(request: Request) {
  try {
    const key = process.env.GEMINI_API_KEY?.trim();
    const form = await request.formData();
    const audio = form.get("audio");
    if (!(audio instanceof File) || audio.size === 0 || audio.size > 8 * 1024 * 1024) {
      throw new HttpError(400, "Add a voice note under 8 MB.", "INVALID_AUDIO");
    }
    const mimeType = audio.type.split(";")[0] || "audio/webm";
    if (!mimeType.startsWith("audio/")) throw new HttpError(415, "This audio format no fit open.", "UNSUPPORTED_AUDIO");

    let language: Language = "pcm";
    let knownCustomers: Array<{ id: string; displayName: string }> = [];
    if (process.env.NEXT_PUBLIC_APP_MODE === "remote") {
      const shopId = await requireShopId();
      const db = getDb();
      const [shop] = await db.select({ language: shops.language }).from(shops).where(eq(shops.id, shopId)).limit(1);
      if (!shop) throw new HttpError(401, "This shop session is no longer valid.", "INVALID_SESSION");
      language = shop.language;
      knownCustomers = await db.select({ id: customers.id, displayName: customers.displayName }).from(customers).where(and(eq(customers.shopId, shopId))).limit(200);
    } else {
      const submitted = form.get("customers");
      if (typeof submitted === "string") {
        const parsed = customerContextSchema.safeParse(JSON.parse(submitted));
        if (parsed.success) knownCustomers = parsed.data;
      }
      const selectedLanguage = form.get("language");
      if (["pcm", "yo", "en", "ha", "ig"].includes(String(selectedLanguage))) language = selectedLanguage as Language;
    }

    const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Lagos", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
    const prompt = `You are a careful shopkeeper's voice-note parser for a Nigerian credit ledger. Today in Africa/Lagos is ${today}. Shop language: ${language}. Existing customers (only match when clearly the same person): ${JSON.stringify(knownCustomers)}. Listen to the attached audio, including Nigerian Pidgin, English, Yoruba, Hausa, Igbo, and code-switching. Return a draft only; never claim that anything was saved or paid. Set intent to debt for goods taken on credit, payment for money received, unclear when uncertain. Put money amounts in naira, never kobo. For a debt, amountNaira is total debt and paymentNaira is null; for a payment, paymentNaira is the amount received and amountNaira is null. Items must describe goods actually spoken; do not invent item prices. Convert common relative due dates to YYYY-MM-DD using the supplied date. Use existingId from the supplied list only for a confident exact match. Keep transcript in the speaker's words. Mark low confidence and add a short question when a key fact is uncertain. For unclear audio, return intent unclear, null amounts and a helpful question.`;
    if (key) {
      try {
        const bytes = Buffer.from(await audio.arrayBuffer()).toString("base64");
        const ai = new GoogleGenAI({ apiKey: key });
        const response = await generateGeminiContent(ai, {
          model: process.env.GEMINI_MODEL?.trim() || "gemini-3.5-flash",
          contents: [{ role: "user", parts: [{ inlineData: { mimeType, data: bytes } }, { text: prompt }] }],
          config: { responseMimeType: "application/json", responseJsonSchema, temperature: 0.1 },
        });
        const parsed = voiceDraftSchema.safeParse(JSON.parse(response.text || ""));
        if (parsed.success) return Response.json(parsed.data);
      } catch (error) {
        if (!process.env.SPITCH_API_KEY?.trim()) throw error;
      }
    }
    const transcript = await transcribeWithSpitch(audio, language);
    return Response.json(draftFromTranscript(transcript, knownCustomers, language));
  } catch (error) {
    return errorResponse(error);
  }
}
