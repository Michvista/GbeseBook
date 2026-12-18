import { describe, expect, it } from "vitest";
import { draftFromTranscript } from "@/lib/transcript-draft";

describe("transcription drafts", () => {
  it("uses an explicitly spoken amount and matches a named customer", () => {
    const draft = draftFromTranscript(
      "Iya Bisi collect two Indomie, 1800 naira. She go pay Friday.",
      [{ id: "bisi", displayName: "Iya Bisi" }],
      "pcm",
    );
    expect(draft).toMatchObject({
      intent: "debt",
      customer: { existingId: "bisi", spokenName: "Iya Bisi" },
      amountNaira: 1800,
      confidence: "low",
    });
    expect(draft.dueDate).toBeTruthy();
  });

  it("leaves missing details for the owner to fill in", () => {
    const draft = draftFromTranscript("Two bags of rice", [{ id: "bisi", displayName: "Iya Bisi" }], "en");
    expect(draft.customer).toEqual({ existingId: null, spokenName: "" });
    expect(draft.amountNaira).toBeNull();
    expect(draft.dueDate).toBeNull();
    expect(draft.intent).toBe("unclear");
  });
});
