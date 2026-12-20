import { dayDifference, lagosDate } from "@/lib/domain";
import type { Entry, LedgerSnapshot, Payment } from "@/lib/types";

/**
 * Credit history worked out from the book itself. Everything here is a pure
 * function of entries and payments, so the same numbers show in demo and
 * remote mode and nothing needs to be stored.
 */

export interface RepaidEntry {
  entry: Entry;
  paidKobo: number;
  /** When the last kobo of this entry was paid, or null if it is still open. */
  clearedAt: string | null;
}

const isoDay = (timestamp: string) => lagosDate(new Date(timestamp));

/** Walk payments in time order and pay entries oldest first, the same rule the book uses for balances. */
export function repaymentTimeline(entries: Entry[], payments: Payment[]): RepaidEntry[] {
  const rows: RepaidEntry[] = [...entries]
    .sort((a, b) => a.createdAt.localeCompare(b.createdAt))
    .map((entry) => ({ entry, paidKobo: 0, clearedAt: null }));
  const ordered = [...payments].sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  for (const payment of ordered) {
    let left = payment.amountKobo;
    for (const row of rows) {
      if (left <= 0) break;
      const owed = row.entry.amountKobo - row.paidKobo;
      if (owed <= 0) continue;
      const pay = Math.min(owed, left);
      row.paidKobo += pay;
      left -= pay;
      if (row.paidKobo === row.entry.amountKobo) row.clearedAt = payment.createdAt;
    }
  }
  return rows;
}

export type ReliabilityLevel = "new" | "good" | "mixed" | "risk";

export interface Reliability {
  level: ReliabilityLevel;
  label: string;
  detail: string;
  cleared: number;
  onTime: number;
  averageDaysLate: number;
  daysOverdue: number;
}

const LABELS: Record<ReliabilityLevel, string> = {
  new: "New in the book",
  good: "Pays on time",
  mixed: "Sometimes late",
  risk: "Often late",
};

export function customerReliability(entries: Entry[], payments: Payment[], today = lagosDate()): Reliability {
  const timeline = repaymentTimeline(entries, payments);
  const cleared = timeline.filter((row) => row.clearedAt);
  const lateness = cleared.map((row) => Math.max(0, dayDifference(row.entry.dueDate, isoDay(row.clearedAt as string))));
  const onTime = lateness.filter((days) => days === 0).length;
  const averageDaysLate = lateness.length ? Math.round(lateness.reduce((sum, days) => sum + days, 0) / lateness.length) : 0;
  const open = timeline.filter((row) => !row.clearedAt);
  const daysOverdue = open.length ? Math.max(0, ...open.map((row) => dayDifference(row.entry.dueDate, today))) : 0;

  let level: ReliabilityLevel;
  if (!cleared.length) level = daysOverdue > 14 ? "risk" : "new";
  else {
    const rate = onTime / cleared.length;
    if (daysOverdue > 14 || rate < 0.5 || averageDaysLate > 7) level = "risk";
    else if (rate >= 0.8 && daysOverdue <= 3) level = "good";
    else level = "mixed";
  }

  const detail = cleared.length
    ? `${onTime} of ${cleared.length} paid on time${averageDaysLate ? `, about ${averageDaysLate} day${averageDaysLate === 1 ? "" : "s"} late on average` : ""}`
    : "No cleared page yet";
  return { level, label: LABELS[level], detail, cleared: cleared.length, onTime, averageDaysLate, daysOverdue };
}

/**
 * A gentle check before more credit goes out. Returns a sentence for the owner,
 * or null when nothing stands out. It never blocks the entry: she decides.
 */
export function creditCheck(entries: Entry[], payments: Payment[], newAmountKobo: number, today = lagosDate()): string | null {
  const owed = entries.reduce((sum, entry) => sum + entry.amountKobo, 0) - payments.reduce((sum, payment) => sum + payment.amountKobo, 0);
  const balance = Math.max(0, owed);
  const reliability = customerReliability(entries, payments, today);
  const naira = (kobo: number) => `₦${Math.round(kobo / 100).toLocaleString("en-NG")}`;
  if (balance > 0 && reliability.daysOverdue > 0) {
    return `Already owes ${naira(balance)} and is ${reliability.daysOverdue} day${reliability.daysOverdue === 1 ? "" : "s"} late. After this, the page will be ${naira(balance + newAmountKobo)}.`;
  }
  if (reliability.level === "risk" && newAmountKobo > 0) {
    return `${reliability.label}: ${reliability.detail}. Think am well before you add more.`;
  }
  return null;
}

export interface MonthLine {
  key: string;
  label: string;
  givenKobo: number;
  collectedKobo: number;
}

export interface ShopStatement {
  from: string;
  to: string;
  days: number;
  givenKobo: number;
  collectedKobo: number;
  /** Share of credit given in the period that has already come back, 0 to 1. */
  repaidShare: number;
  onTimeShare: number;
  averageDaysToRepay: number | null;
  outstandingKobo: number;
  atRiskKobo: number;
  customers: number;
  returningCustomers: number;
  entries: number;
  payments: number;
  activeDays: number;
  months: MonthLine[];
  reliability: Record<ReliabilityLevel, number>;
}

export function shopStatement(snapshot: LedgerSnapshot, now = new Date(), days = 90): ShopStatement {
  const to = lagosDate(now);
  const sinceMs = now.getTime() - days * 86_400_000;
  const from = lagosDate(new Date(sinceMs));
  const inWindow = (timestamp: string) => {
    const t = new Date(timestamp).getTime();
    return t >= sinceMs && t <= now.getTime();
  };
  const customers = snapshot.customers.filter((customer) => customer.shopId === snapshot.shop.id);
  const ids = new Set(customers.map((customer) => customer.id));
  const entries = snapshot.entries.filter((entry) => ids.has(entry.customerId));
  const payments = snapshot.payments.filter((payment) => ids.has(payment.customerId));

  let givenKobo = 0, repaidOfGiven = 0, clearedCount = 0, onTimeCount = 0, repayDays = 0;
  let outstandingKobo = 0, atRiskKobo = 0;
  const reliability: Record<ReliabilityLevel, number> = { new: 0, good: 0, mixed: 0, risk: 0 };
  const activeCustomers = new Set<string>();
  const entryCount = new Map<string, number>();

  for (const customer of customers) {
    const own = entries.filter((entry) => entry.customerId === customer.id);
    const paid = payments.filter((payment) => payment.customerId === customer.id);
    if (!own.length && !paid.length) continue;
    reliability[customerReliability(own, paid, to).level] += 1;
    for (const row of repaymentTimeline(own, paid)) {
      const open = row.entry.amountKobo - row.paidKobo;
      outstandingKobo += open;
      if (open > 0 && dayDifference(row.entry.dueDate, to) > 14) atRiskKobo += open;
      if (!inWindow(row.entry.createdAt)) continue;
      activeCustomers.add(customer.id);
      entryCount.set(customer.id, (entryCount.get(customer.id) ?? 0) + 1);
      givenKobo += row.entry.amountKobo;
      repaidOfGiven += row.paidKobo;
      if (row.clearedAt) {
        clearedCount += 1;
        if (dayDifference(row.entry.dueDate, isoDay(row.clearedAt)) <= 0) onTimeCount += 1;
        repayDays += Math.max(0, dayDifference(isoDay(row.entry.createdAt), isoDay(row.clearedAt)));
      }
    }
  }

  const windowPayments = payments.filter((payment) => inWindow(payment.createdAt));
  const windowEntries = entries.filter((entry) => inWindow(entry.createdAt));
  const activeDays = new Set([...windowEntries.map((entry) => isoDay(entry.createdAt)), ...windowPayments.map((payment) => isoDay(payment.createdAt))]).size;

  const months: MonthLine[] = [];
  const cursor = new Date(`${to.slice(0, 7)}-01T12:00:00Z`);
  for (let i = 2; i >= 0; i -= 1) {
    const d = new Date(Date.UTC(cursor.getUTCFullYear(), cursor.getUTCMonth() - i, 1, 12));
    const key = d.toISOString().slice(0, 7);
    months.push({
      key,
      label: d.toLocaleDateString("en-NG", { month: "short", timeZone: "UTC" }),
      givenKobo: windowEntries.filter((entry) => isoDay(entry.createdAt).startsWith(key)).reduce((sum, entry) => sum + entry.amountKobo, 0),
      collectedKobo: windowPayments.filter((payment) => isoDay(payment.createdAt).startsWith(key)).reduce((sum, payment) => sum + payment.amountKobo, 0),
    });
  }

  return {
    from, to, days,
    givenKobo,
    collectedKobo: windowPayments.reduce((sum, payment) => sum + payment.amountKobo, 0),
    repaidShare: givenKobo ? repaidOfGiven / givenKobo : 0,
    onTimeShare: clearedCount ? onTimeCount / clearedCount : 0,
    averageDaysToRepay: clearedCount ? Math.round(repayDays / clearedCount) : null,
    outstandingKobo,
    atRiskKobo,
    customers: activeCustomers.size,
    returningCustomers: [...entryCount.values()].filter((count) => count > 1).length,
    entries: windowEntries.length,
    payments: windowPayments.length,
    activeDays,
    months,
    reliability,
  };
}

/** Plain text a shop owner can paste into WhatsApp or send to a lender. */
export function statementText(statement: ShopStatement, shopName: string): string {
  const naira = (kobo: number) => `₦${Math.round(kobo / 100).toLocaleString("en-NG")}`;
  const pct = (share: number) => `${Math.round(share * 100)}%`;
  return [
    `${shopName}: credit record from Gbese Book`,
    `${statement.from} to ${statement.to} (${statement.days} days)`,
    ``,
    `Credit given: ${naira(statement.givenKobo)} across ${statement.entries} entries to ${statement.customers} customers`,
    `Money collected: ${naira(statement.collectedKobo)} in ${statement.payments} payments`,
    `Already repaid: ${pct(statement.repaidShare)} of credit given`,
    `Paid on or before the due day: ${pct(statement.onTimeShare)}`,
    statement.averageDaysToRepay === null ? `Average days to repay: not enough cleared pages yet` : `Average days to repay: ${statement.averageDaysToRepay}`,
    `Still outstanding: ${naira(statement.outstandingKobo)} (${naira(statement.atRiskKobo)} more than 2 weeks late)`,
    `Book kept on ${statement.activeDays} different days`,
    ``,
    `This summary comes from the shop's own records in Gbese Book. It is not a credit score.`,
  ].join("\n");
}
