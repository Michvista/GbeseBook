import { describe, expect, it } from "vitest";
import { creditCheck, customerReliability, repaymentTimeline, shopStatement, statementText } from "@/lib/credit";
import { outstandingTotal } from "@/lib/domain";
import { seedLedger } from "@/lib/demo";
import type { Entry, Payment } from "@/lib/types";

const entry = (id: string, amountKobo: number, createdAt: string, dueDate: string): Entry => ({
  id, shopId: "shop", customerId: "c", items: [{ name: "Rice", qty: 1, priceKobo: null }], amountKobo, dueDate, source: "voice", transcript: "", createdAt,
});
const pay = (id: string, amountKobo: number, createdAt: string): Payment => ({ id, shopId: "shop", customerId: "c", amountKobo, method: "cash", createdAt });

describe("repayment timeline", () => {
  it("clears the oldest entry first and records when it cleared", () => {
    const rows = repaymentTimeline(
      [entry("b", 2000, "2026-11-05T10:00:00Z", "2026-11-12"), entry("a", 1000, "2026-11-01T10:00:00Z", "2026-11-08")],
      [pay("p1", 1500, "2026-11-07T10:00:00Z"), pay("p2", 1500, "2026-11-20T10:00:00Z")],
    );
    expect(rows.map((row) => [row.entry.id, row.paidKobo, row.clearedAt])).toEqual([
      ["a", 1000, "2026-11-07T10:00:00Z"],
      ["b", 2000, "2026-11-20T10:00:00Z"],
    ]);
  });
});

describe("customer reliability", () => {
  it("calls a customer who always paid by the due day reliable", () => {
    const r = customerReliability(
      [entry("a", 1000, "2026-11-01T10:00:00Z", "2026-11-08"), entry("b", 1000, "2026-11-10T10:00:00Z", "2026-11-17")],
      [pay("p1", 1000, "2026-11-07T10:00:00Z"), pay("p2", 1000, "2026-11-16T10:00:00Z")],
      "2026-12-01",
    );
    expect(r.level).toBe("good");
    expect(r.detail).toBe("2 of 2 paid on time");
  });

  it("flags someone who usually pays weeks late", () => {
    const r = customerReliability(
      [entry("a", 1000, "2026-10-01T10:00:00Z", "2026-10-08"), entry("b", 1000, "2026-10-20T10:00:00Z", "2026-10-27")],
      [pay("p1", 1000, "2026-10-25T10:00:00Z"), pay("p2", 1000, "2026-11-20T10:00:00Z")],
      "2026-12-01",
    );
    expect(r.level).toBe("risk");
    expect(r.onTime).toBe(0);
  });

  it("treats a first-time customer as new, not risky", () => {
    expect(customerReliability([entry("a", 1000, "2026-11-30T10:00:00Z", "2026-12-07")], [], "2026-12-01").level).toBe("new");
  });
});

describe("credit check before adding more", () => {
  it("warns when the customer is already late", () => {
    const message = creditCheck([entry("a", 300_000, "2026-11-01T10:00:00Z", "2026-11-08")], [], 50_000, "2026-11-12");
    expect(message).toBe("Already owes ₦3,000 and is 4 days late. After this, the page will be ₦3,500.");
  });

  it("stays quiet for a customer in good standing", () => {
    expect(creditCheck([entry("a", 1000, "2026-11-01T10:00:00Z", "2026-11-08")], [pay("p", 1000, "2026-11-05T10:00:00Z")], 500, "2026-11-12")).toBeNull();
  });
});

describe("shop statement", () => {
  it("summarises the demo book without changing its balances", () => {
    const snapshot = seedLedger();
    const statement = shopStatement(snapshot);
    expect(statement.outstandingKobo).toBe(outstandingTotal(snapshot));
    expect(statement.givenKobo).toBeGreaterThan(statement.outstandingKobo);
    expect(statement.repaidShare).toBeGreaterThan(0.5);
    expect(statement.repaidShare).toBeLessThanOrEqual(1);
    expect(statement.months).toHaveLength(3);
    expect(statement.reliability.risk).toBeGreaterThan(0);
    expect(statement.reliability.good).toBeGreaterThan(0);
    const text = statementText(statement, snapshot.shop.shopName);
    expect(text).toContain("It is not a credit score.");
    expect(text).not.toContain("—");
  });
});
