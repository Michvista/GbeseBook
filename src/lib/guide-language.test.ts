import { describe, expect, it } from "vitest";
import { guideWords, weeklySummaryText } from "@/lib/guide-language";
import type { Language } from "@/lib/types";

describe("guide and weekly summaries", () => {
  it.each<Language>(["pcm", "en", "yo", "ha", "ig"])("provides every step and summary in %s", (language) => {
    expect(guideWords[language].steps).toHaveLength(5);
    expect(guideWords[language].steps.every((step) => step.title && step.text)).toBe(true);
    const summary = weeklySummaryText(language, 7, 1_430_000, 2, 320_000);
    expect(summary).toContain("₦14,300");
    expect(summary).toContain("₦3,200");
  });
});
