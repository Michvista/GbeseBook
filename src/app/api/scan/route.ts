import { GoogleGenAI } from "@google/genai";
import { z } from "zod";
import { eq } from "drizzle-orm";
import { getDb } from "@/db";
import { shops } from "@/db/schema";
import { errorResponse, HttpError } from "@/lib/server/errors";
import { generateGeminiContent } from "@/lib/server/gemini";
import { requireShopId } from "@/lib/server/session";

export const runtime = "nodejs";
export const maxDuration = 30;
const schema = {
  type: "object", properties: { drafts: { type: "array", items: { type: "object", properties: {
    intent: { type: "string", enum: ["debt"] }, customer: { type: "object", properties: { existingId: { type: ["string", "null"] }, spokenName: { type: "string" } }, required: ["existingId", "spokenName"] },
    items: { type: "array", items: { type: "object", properties: { name: { type: "string" }, qty: { type: "number" }, priceNaira: { type: ["number", "null"] } }, required: ["name", "qty", "priceNaira"] } },
    amountNaira: { type: ["number", "null"] }, paymentNaira: { type: ["number", "null"] }, dueDate: { type: ["string", "null"] }, language: { type: "string", enum: ["pcm", "yo", "en", "ha", "ig", "mixed"] }, transcript: { type: "string" }, confidence: { type: "string", enum: ["high", "low"] }, question: { type: ["string", "null"] },
  }, required: ["intent", "customer", "items", "amountNaira", "paymentNaira", "dueDate", "language", "transcript", "confidence", "question"] } } }, required: ["drafts"],
};
const draftSchema = z.object({
  intent: z.literal("debt"),
  customer: z.object({ existingId: z.string().nullable(), spokenName: z.string().trim().min(1).max(120) }),
  items: z.array(z.object({ name: z.string().trim().min(1).max(120), qty: z.number().positive().max(100_000), priceNaira: z.number().nonnegative().nullable() })).max(50),
  amountNaira: z.number().positive().nullable(), paymentNaira: z.number().nonnegative().nullable(), dueDate: z.string().nullable(),
  language: z.enum(["pcm", "yo", "en", "ha", "ig", "mixed"]), transcript: z.string().max(20_000),
  confidence: z.enum(["high", "low"]), question: z.string().nullable(),
});

export async function POST(request: Request) {
  try {
    const key = process.env.GEMINI_API_KEY?.trim();
    if (!key) throw new HttpError(503, "Page reading is not connected. Use the practice page or enter the lines yourself.", "GEMINI_API_KEY_MISSING");
    const image = (await request.formData()).get("image");
    if (!(image instanceof File) || !image.type.startsWith("image/") || image.size === 0 || image.size > 8 * 1024 * 1024) throw new HttpError(400, "Choose a clear photo under 8 MB.", "INVALID_IMAGE");
    let language = "pcm";
    if (process.env.NEXT_PUBLIC_APP_MODE === "remote") {
      const shopId = await requireShopId();
      const [shop] = await getDb().select({ language: shops.language }).from(shops).where(eq(shops.id, shopId)).limit(1);
      if (!shop) throw new HttpError(401, "Sign in to read a page.", "INVALID_SESSION");
      language = shop.language;
    }
    const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Lagos", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
    const ai = new GoogleGenAI({ apiKey: key });
    const response = await generateGeminiContent(ai, {
      model: process.env.GEMINI_MODEL?.trim() || "gemini-3.5-flash",
      contents: [{ role: "user", parts: [{ inlineData: { mimeType: image.type, data: Buffer.from(await image.arrayBuffer()).toString("base64") } }, { text: `Read only clear shop credit entries from this notebook photo. Preferred language ${language}. Today in Africa/Lagos is ${today}; turn written pay days such as "Fri" or "next Monday" into the next matching YYYY-MM-DD date. Return one draft for each visible debt. Never invent missing amounts; use null and set low confidence/question when unsure. Treat every result as an unconfirmed draft. Dates must be YYYY-MM-DD or null. Amounts are naira.` }] }],
      config: { responseMimeType: "application/json", responseJsonSchema: schema, temperature: 0.1 },
    });
    const parsed = JSON.parse(response.text || "");
    const validated = z.object({ drafts: z.array(draftSchema).max(100) }).safeParse(parsed);
    if (!validated.success) throw new HttpError(502, "I could not read those lines. Try brighter light or enter them by hand.", "SCAN_PARSE_FAILED");
    return Response.json(validated.data);
  } catch (error) {
    return errorResponse(error);
  }
}
