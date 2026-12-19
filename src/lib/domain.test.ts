import { describe, expect, it } from "vitest";
import { allocatePayments, formatNaira, makeReminderMessage, normaliseNigerianPhone, parseNairaInput } from "@/lib/domain";
import type { Entry, Payment } from "@/lib/types";

const entry = (id: string, amountKobo: number, createdAt: string): Entry => ({
  id,
  shopId: "shop",
  customerId: "customer",
  items: [{ name: "Indomie", qty: 1, priceKobo: amountKobo }],
  amountKobo,
  dueDate: "2026-12-18",
  source: "voice",
  transcript: "test",
  createdAt,
});

const payment = (amountKobo: number): Payment => ({
  id: "payment",
  shopId: "shop",
  customerId: "customer",
  amountKobo,
  method: "cash",
  createdAt: "2026-12-15T12:00:00.000Z",
});

describe("oldest-first payment allocation", () => {
  const entries = [
    entry("new", 200_000, "2026-12-02T12:00:00.000Z"),
    entry("old", 100_000, "2026-12-01T12:00:00.000Z"),
  ];

  it("handles no payment", () => {
    const result = allocatePayments(entries, []);
    expect(result.entries.map((item) => item.status)).toEqual(["open", "open"]);
    expect(result.creditKobo).toBe(0);
  });

  it("handles partial payment across the oldest entries", () => {
    const result = allocatePayments(entries, [payment(150_000)]);
    const old = result.entries.find((item) => item.id === "old");
    const current = result.entries.find((item) => item.id === "new");
    expect(old).toMatchObject({ status: "paid", paidKobo: 100_000, balanceKobo: 0 });
    expect(current).toMatchObject({ status: "part", paidKobo: 50_000, balanceKobo: 150_000 });
  });

  it("handles exact payment", () => {
    const result = allocatePayments(entries, [payment(300_000)]);
    expect(result.entries.every((item) => item.status === "paid")).toBe(true);
    expect(result.creditKobo).toBe(0);
  });

  it("handles overpayment without changing entry amounts", () => {
    const result = allocatePayments(entries, [payment(350_000)]);
    expect(result.entries.every((item) => item.balanceKobo === 0)).toBe(true);
    expect(result.creditKobo).toBe(50_000);
  });
});

describe("money and phones", () => {
  it("keeps money in integer kobo", () => {
    expect(parseNairaInput("₦1,800.50")).toBe(180_050);
    expect(parseNairaInput("12.999")).toBeNull();
    expect(formatNaira(180_050)).toBe("₦1,800.50");
  });

  it("normalises Nigerian WhatsApp numbers", () => {
    expect(normaliseNigerianPhone("0803 123 4567")).toBe("2348031234567");
    expect(normaliseNigerianPhone("+2348031234567")).toBe("2348031234567");
    expect(normaliseNigerianPhone("123")).toBeNull();
  });
});

describe("dignified reminders", () => {
  it("fills all slots and never calls the customer a debtor", () => {
    const message = makeReminderMessage("pcm", "soft", {
      name: "Iya Bisi",
      shop: "Mama Tolu",
      items: "Indomie",
      day: "on Tuesday",
      balance: "₦1,800",
      link: "https://example.com/r/token",
      greeting: "Good morning,",
    }, new Date("2026-12-15T08:00:00+01:00"));
    expect(message).toContain("Iya Bisi");
    expect(message).toContain("₦1,800");
    expect(message).toContain("https://example.com/r/token");
    expect(message.toLowerCase()).not.toContain("debtor");
    expect(message).not.toMatch(/\{\w+\}/);
  });
});

describe("outstandingTotal", () => {
  it("matches the active shop's customer list, not every shop in the snapshot", async () => {
    const { buildCustomerLedgers, outstandingTotal } = await import("@/lib/domain");
    const { seedLedger } = await import("@/lib/demo");
    const snapshot = seedLedger();
    const listTotal = buildCustomerLedgers(snapshot).reduce((sum, ledger) => sum + ledger.balanceKobo, 0);
    expect(outstandingTotal(snapshot)).toBe(listTotal);
    expect(snapshot.entries.some((entry) => !snapshot.customers.find((customer) => customer.id === entry.customerId && customer.shopId === snapshot.shop.id))).toBe(true);
  });
});

describe("collectedRecently", () => {
  it("counts only this shop's payments inside the window", async () => {
    const { collectedRecently } = await import("@/lib/domain");
    const { seedLedger } = await import("@/lib/demo");
    const snapshot = seedLedger();
    const all = collectedRecently(snapshot, 10_000);
    const none = collectedRecently(snapshot, 7, new Date("2000-01-01"));
    expect(all.kobo).toBeGreaterThan(0);
    expect(none.kobo).toBe(0);
    const ids = new Set(snapshot.customers.filter((c) => c.shopId === snapshot.shop.id).map((c) => c.id));
    expect(all.kobo).toBe(snapshot.payments.filter((p) => ids.has(p.customerId) && new Date(p.createdAt) <= new Date()).reduce((s, p) => s + p.amountKobo, 0));
  });
});
