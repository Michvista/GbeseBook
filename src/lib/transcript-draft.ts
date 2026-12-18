import { nextWeekdayISO } from "@/lib/domain";
import type { Language, VoiceDraft } from "@/lib/types";

export function draftFromTranscript(
  transcript: string,
  customers: Array<{ id: string; displayName: string }>,
  language: Language,
): VoiceDraft {
  const text = transcript.trim();
  const lower = text.toLowerCase();
  const known = customers.find((customer) => lower.includes(customer.displayName.toLowerCase()));
  const name = known?.displayName ?? text.match(/^(.{2,60}?)\s+(?:collect(?:ed)?|took|take|bought|paid|don pay)\b/i)?.[1]?.trim() ?? "";
  const amountMatch = text.match(/(?:₦|\b(?:ngn|naira)\s*)\s*([\d,]+(?:\.\d{1,2})?)/i)
    ?? text.match(/\b([\d,]+(?:\.\d{1,2})?)\s*(?:naira|ngn)\b/i);
  const amount = amountMatch ? Number(amountMatch[1].replace(/,/g, "")) : null;
  const payment = /\b(?:paid|don pay|pay me)\b/i.test(text);
  const debt = /\b(?:collect(?:ed)?|took|take|bought)\b/i.test(text);
  const item = text.match(/\b(?:collect(?:ed)?|took|take|bought)\s+(.+?)(?=,|₦|\bfor\b|$)/i)?.[1]?.trim();
  const days = ["sunday", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday"];
  const day = days.findIndex((weekday) => lower.includes(weekday));
  return {
    intent: payment ? "payment" : debt ? "debt" : "unclear",
    customer: { existingId: known?.id ?? null, spokenName: name },
    items: item && !payment ? [{ name: item, qty: 1, priceNaira: null }] : [],
    amountNaira: !payment && amount && amount > 0 ? amount : null,
    paymentNaira: payment && amount && amount > 0 ? amount : null,
    dueDate: !payment && day >= 0 ? nextWeekdayISO(day) : null,
    language,
    transcript: text,
    confidence: "low",
    question: "Check the name, items, amount and due date before saving.",
  };
}
