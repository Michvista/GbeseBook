import type {
  AgentRun,
  Customer,
  CustomerLedger,
  Entry,
  Language,
  LedgerSnapshot,
  Payment,
  Tone,
  VoiceDraft,
} from "@/lib/types";

export const KOBO_PER_NAIRA = 100;

export function formatNaira(kobo: number): string {
  const naira = kobo / KOBO_PER_NAIRA;
  const hasKobo = Math.abs(kobo % KOBO_PER_NAIRA) > 0;
  return `₦${naira.toLocaleString("en-NG", {
    minimumFractionDigits: hasKobo ? 2 : 0,
    maximumFractionDigits: hasKobo ? 2 : 0,
  })}`;
}

export function currentTimeMillis(): number {
  return Date.now();
}

export function nairaToKobo(value: number): number {
  if (!Number.isFinite(value) || value < 0) return 0;
  return Math.round(value * KOBO_PER_NAIRA);
}

export function parseNairaInput(value: string): number | null {
  const normalised = value.replace(/[₦,\s]/g, "");
  if (!/^\d+(\.\d{0,2})?$/.test(normalised)) return null;
  const naira = Number(normalised);
  if (!Number.isSafeInteger(Math.round(naira * 100)) || naira < 0) return null;
  return Math.round(naira * 100);
}

export function lagosDate(date = new Date()): string {
  const parts = new Intl.DateTimeFormat("en", {
    timeZone: "Africa/Lagos",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(date);
  const get = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find((part) => part.type === type)?.value ?? "";
  return `${get("year")}-${get("month")}-${get("day")}`;
}

export function addDaysISO(isoDate: string, days: number): string {
  const date = new Date(`${isoDate}T12:00:00Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

export function dayDifference(fromISO: string, toISO: string): number {
  const from = new Date(`${fromISO}T12:00:00Z`).getTime();
  const to = new Date(`${toISO}T12:00:00Z`).getTime();
  return Math.round((to - from) / 86_400_000);
}

export function nextWeekdayISO(weekday: number, fromISO = lagosDate()): string {
  const date = new Date(`${fromISO}T12:00:00Z`);
  const delta = (weekday - date.getUTCDay() + 7) % 7 || 7;
  date.setUTCDate(date.getUTCDate() + delta);
  return date.toISOString().slice(0, 10);
}

export type AllocatedEntry = Entry & {
  paidKobo: number;
  balanceKobo: number;
  status: "open" | "part" | "paid";
};

export function allocatePayments(
  entries: Entry[],
  payments: Payment[],
): { entries: AllocatedEntry[]; creditKobo: number } {
  let remaining = payments.reduce((sum, payment) => sum + payment.amountKobo, 0);
  const orderedEntries = [...entries].sort((a, b) =>
    a.createdAt.localeCompare(b.createdAt),
  );

  const allocated = orderedEntries.map((entry) => {
    const paidKobo = Math.min(entry.amountKobo, Math.max(0, remaining));
    remaining -= paidKobo;
    const balanceKobo = entry.amountKobo - paidKobo;
    return {
      ...entry,
      paidKobo,
      balanceKobo,
      status: balanceKobo === 0 ? "paid" : paidKobo > 0 ? "part" : "open",
    } satisfies AllocatedEntry;
  });

  return { entries: allocated, creditKobo: Math.max(0, remaining) };
}

export function getCustomerBalance(
  customerId: string,
  entries: Entry[],
  payments: Payment[],
): number {
  const debt = entries
    .filter((entry) => entry.customerId === customerId)
    .reduce((sum, entry) => sum + entry.amountKobo, 0);
  const paid = payments
    .filter((payment) => payment.customerId === customerId)
    .reduce((sum, payment) => sum + payment.amountKobo, 0);
  return Math.max(0, debt - paid);
}

export function buildCustomerLedgers(
  snapshot: LedgerSnapshot,
  today = lagosDate(),
): CustomerLedger[] {
  return snapshot.customers
    .filter((customer) => customer.shopId === snapshot.shop.id)
    .map((customer) => {
      const entries = snapshot.entries.filter(
        (entry) => entry.customerId === customer.id,
      );
      const payments = snapshot.payments.filter(
        (payment) => payment.customerId === customer.id,
      );
      const reminders = snapshot.reminders
        .filter((reminder) => reminder.customerId === customer.id)
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
      const allocation = allocatePayments(entries, payments);
      const openEntries = allocation.entries.filter(
        (entry) => entry.status !== "paid",
      );
      const oldestDueDate = openEntries.length
        ? openEntries.map((entry) => entry.dueDate).sort()[0]
        : null;
      const daysOverdue = oldestDueDate
        ? Math.max(0, dayDifference(oldestDueDate, today))
        : 0;

      return {
        customer,
        entries: [...entries].sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
        payments: [...payments].sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
        reminders,
        balanceKobo: getCustomerBalance(customer.id, entries, payments),
        oldestDueDate,
        daysOverdue,
        lastReminderAt: reminders[0]?.createdAt ?? null,
      };
    })
    .sort((a, b) => {
      if ((a.balanceKobo === 0) !== (b.balanceKobo === 0)) {
        return a.balanceKobo === 0 ? 1 : -1;
      }
      if (a.daysOverdue !== b.daysOverdue) return b.daysOverdue - a.daysOverdue;
      return b.balanceKobo - a.balanceKobo;
    });
}

export function outstandingTotal(snapshot: LedgerSnapshot): number {
  // Sum per-customer balances for the active shop only, so the headline total
  // always matches the list below it and one customer's overpayment never
  // hides another customer's debt.
  return buildCustomerLedgers(snapshot).reduce((sum, ledger) => sum + ledger.balanceKobo, 0);
}

/** Money that came back into the active shop's book in the last `days` days. */
export function collectedRecently(snapshot: LedgerSnapshot, days = 7, now = new Date()): { kobo: number; customers: number } {
  const shopCustomers = new Set(snapshot.customers.filter((customer) => customer.shopId === snapshot.shop.id).map((customer) => customer.id));
  const since = now.getTime() - days * 24 * 60 * 60 * 1000;
  const recent = snapshot.payments.filter((payment) => shopCustomers.has(payment.customerId) && new Date(payment.createdAt).getTime() >= since && new Date(payment.createdAt).getTime() <= now.getTime());
  return { kobo: recent.reduce((sum, payment) => sum + payment.amountKobo, 0), customers: new Set(recent.map((payment) => payment.customerId)).size };
}

export function normaliseNigerianPhone(input: string): string | null {
  const digits = input.replace(/\D/g, "");
  if (/^0[789][01]\d{8}$/.test(digits)) return `234${digits.slice(1)}`;
  if (/^234[789][01]\d{8}$/.test(digits)) return digits;
  if (/^[789][01]\d{8}$/.test(digits)) return `234${digits}`;
  return null;
}

export function reminderCooldown(
  lastReminderAt: string | null,
  now = new Date(),
): { allowed: boolean; daysSince: number; label: string } {
  if (!lastReminderAt) return { allowed: true, daysSince: Infinity, label: "" };
  const elapsed = now.getTime() - new Date(lastReminderAt).getTime();
  const daysSince = Math.max(0, Math.floor(elapsed / 86_400_000));
  const allowed = elapsed >= 3 * 86_400_000;
  const dayWord = daysSince === 1 ? "day" : "days";
  return {
    allowed,
    daysSince,
    label: allowed
      ? ""
      : `You remind am ${daysSince === 0 ? "today" : `${daysSince} ${dayWord} ago`}`,
  };
}

interface MessageSlots {
  name: string;
  shop: string;
  items: string;
  day: string;
  balance: string;
  link: string;
  greeting?: string;
}

const templates: Record<Language, Record<Tone, string>> = {
  pcm: {
    soft: "{greeting} {name}. Na {shop}. I just wan remind you say the {items} wey you collect {day} still remain {balance}. Whenever e reach your hand, no wahala. See am or pay with card or transfer here: {link}. God bless you.",
    normal: "{greeting} {name}. Na {shop}. The {balance} for {items} wey you collect {day} never complete. Abeg try send am this week. See the details or pay with card or transfer here: {link}. Thank you.",
    firm: "{greeting} {name}. Na {shop}. The {balance} from {day} don pass two weeks now. Abeg make you settle am before Saturday. Pay or see details here: {link}. Thank you.",
  },
  en: {
    soft: "{greeting} {name}. This is {shop}. A gentle reminder about the {items} you collected {day}, with {balance} still outstanding. Whenever you are able, no pressure. You can see the details or pay by card or transfer here: {link}. Thank you.",
    normal: "{greeting} {name}. This is {shop}. The {balance} balance for the {items} you collected {day} is still outstanding. Please try to send it this week. See the details or pay by card or transfer here: {link}. Thank you.",
    firm: "{greeting} {name}. This is {shop}. The {balance} from {day} is now more than two weeks overdue. Please settle it before Saturday. Pay or see details here: {link}. Thank you.",
  },
  yo: {
    soft: "{greeting} {name}. {shop} ni. Mo kan fẹ́ rán yín létí pé {balance} ló kù fún {items} tí ẹ gbà {day}. Tí owó bá tó ẹ, kò sí wàhálà. Ẹ wò ó tàbí kí ẹ sanwó níbí: {link}. Ẹ ṣé.",
    normal: "{greeting} {name}. {shop} ni. {balance} ló ṣì kù fún {items} tí ẹ gbà {day}. Jọ̀wọ́ ẹ gbìyànjú láti fi ránṣẹ́ láàárín ọsẹ̀ yìí. Àlàyé rẹ̀ àti ibi tí ẹ ti lè sanwó wà níbí: {link}. Ẹ ṣé.",
    firm: "{greeting} {name}. {shop} ni. {balance} láti {day} ti kọjá ọsẹ̀ méjì. Jọ̀wọ́ ẹ san án kí ọsẹ̀ tó parí. Ẹ sanwó tàbí ẹ wo àlàyé níbí: {link}. Ẹ ṣé.",
  },
  ha: {
    soft: "{greeting} {name}. Daga {shop} ne. Ina son in tuna maka da {items} da ka karɓa {day}, har yanzu {balance} ya rage. Idan ka samu damar biya, babu matsala. Ga bayani, ko ka biya a nan: {link}. Allah ya albarkaci ka.",
    normal: "{greeting} {name}. Daga {shop} ne. {balance} na {items} da ka karɓa {day} bai cika ba. Don Allah ka ƙoƙari ka biya wannan mako. Ga cikakken bayani, ko ka biya a nan: {link}. Na gode.",
    firm: "{greeting} {name}. Daga {shop} ne. {balance} tun daga {day} ya wuce makonni biyu. Don Allah ka biya kafin Asabar. Biya ko duba bayani a nan: {link}. Na gode.",
  },
  ig: {
    soft: "{greeting} {name}. Ọ bụ {shop}. Achọrọ m ichetara gị maka {items} i buru {day}, {balance} ka dị. Mgbe o ruru gị aka, ọ nweghị nsogbu. Lee ya, ma ọ bụ kwụọ ụgwọ ebe a: {link}. Chineke gozie gị.",
    normal: "{greeting} {name}. Ọ bụ {shop}. {balance} maka {items} i buru {day} ezuchabeghị. Biko nwaa ziga ya izu a. Nkọwa niile dị ebe a, ị nwekwara ike ịkwụ ụgwọ: {link}. Daalụ.",
    firm: "{greeting} {name}. Ọ bụ {shop}. {balance} site na {day} agafeela izu abụọ ugbu a. Biko kwụọ ya tupu Satọdee. Kwụọ ụgwọ ma ọ bụ lee nkọwa ebe a: {link}. Daalụ.",
  },
};

export function greetingForLagos(now = new Date()): Record<Language, string> {
  const hour = Number(
    new Intl.DateTimeFormat("en", {
      timeZone: "Africa/Lagos",
      hour: "2-digit",
      hourCycle: "h23",
    }).format(now),
  );
  // Before 5am the customer is still in last night, so keep the evening greeting.
  const period = hour >= 5 && hour < 12 ? "morning" : hour >= 12 && hour < 17 ? "afternoon" : "evening";
  return {
    en: `Good ${period},`,
    pcm: period === "morning" ? "Good morning," : period === "afternoon" ? "Good afternoon," : "Good evening,",
    yo: period === "morning" ? "Ẹ káàárọ̀," : period === "afternoon" ? "Ẹ káàsán," : "Ẹ káalẹ́,",
    ha: period === "morning" ? "Ina kwana," : period === "afternoon" ? "Barka da rana," : "Barka da yamma,",
    ig: period === "morning" ? "Ụtụtụ ọma," : period === "afternoon" ? "Ehihie ọma," : "Mgbede ọma,",
  };
}

export function makeReminderMessage(
  language: Language,
  tone: Tone,
  slots: MessageSlots,
  now = new Date(),
): string {
  const values = { ...slots, greeting: slots.greeting ?? greetingForLagos(now)[language] };
  return templates[language][tone].replace(/\{(\w+)\}/g, (_, key: keyof MessageSlots) =>
    String(values[key] ?? ""),
  );
}

export function friendlyDay(isoDate: string, today = lagosDate()): string {
  const difference = dayDifference(today, isoDate);
  if (difference === 0) return "today";
  if (difference === 1) return "tomorrow";
  if (difference === -1) return "yesterday";
  return `on ${new Intl.DateTimeFormat("en-NG", {
    day: "numeric",
    month: "short",
    timeZone: "UTC",
  }).format(new Date(`${isoDate}T12:00:00Z`))}`;
}

export function createAgentPlan(
  snapshot: LedgerSnapshot,
  now = new Date(),
): AgentRun[] {
  const today = lagosDate(now);
  const ledgers = buildCustomerLedgers(snapshot, today).filter(
    (ledger) => ledger.balanceKobo > 0,
  );
  const runs: AgentRun[] = [];

  for (const ledger of ledgers) {
    const { customer, daysOverdue, reminders } = ledger;
    if (daysOverdue <= 0) continue;
    const cooldown = reminderCooldown(ledger.lastReminderAt, now);
    if (!cooldown.allowed) {
      runs.push({
        id: `agent-${customer.id}-${today}`,
        customerId: customer.id,
        decision: "skip",
        tone: "soft",
        reason: `You remind am ${cooldown.daysSince === 0 ? "today" : `${cooldown.daysSince} days ago`}. Make we give am small time.`,
        status: "dismissed",
        createdAt: now.toISOString(),
      });
      continue;
    }

    const tone: Tone = reminders.length >= 2 && daysOverdue >= 7 ? "firm" : reminders.length === 1 ? "normal" : "soft";
    const reason = reminders.length
      ? `${daysOverdue} days don pass and you don remind am ${reminders.length} time${reminders.length === 1 ? "" : "s"}. ${tone === "firm" ? "Firm but respectful" : "Normal tone"} — no shaming.`
      : `${daysOverdue} day${daysOverdue === 1 ? "" : "s"} don pass. Never remind am before, so soft tone first.`;
    runs.push({
      id: `agent-${customer.id}-${today}`,
      customerId: customer.id,
      decision: "remind",
      tone,
      reason,
      status: "draft",
      createdAt: now.toISOString(),
    });
  }
  return runs;
}

function cleanName(value: string): string {
  return value.toLowerCase().replace(/[^a-z0-9]/g, "");
}

export function matchCustomer(spokenName: string, customers: Customer[]): Customer | null {
  const target = cleanName(spokenName);
  if (!target) return null;
  const exact = customers.find((customer) => cleanName(customer.displayName) === target);
  if (exact) return exact;
  const aliases: Record<string, string[]> = {
    iyabisi: ["bisimama", "mamabisi"],
    mamatolu: ["iyatolу", "tolu"],
  };
  return customers.find((customer) => {
    const name = cleanName(customer.displayName);
    return aliases[name]?.includes(target) || name.includes(target) || target.includes(name);
  }) ?? null;
}

function spokenAmount(transcript: string): number | null {
  const lower = transcript.toLowerCase().replace(/₦/g, " ");
  const numeric = lower.match(/(?:^|\s)(\d[\d,]*(?:\.\d{1,2})?)(\s?k)?(?:\s|$)/);
  if (numeric) {
    const value = Number(numeric[1].replace(/,/g, ""));
    return numeric[2] ? value * 1000 : value;
  }
  if (/eighteen\s+hundred|one\s+thousand\s+eight\s+hundred/.test(lower)) return 1800;
  if (/one\s+k\b/.test(lower)) return 1000;
  if (/half\s+a\s+k\b/.test(lower)) return 500;
  if (/two[-\s]fifty\b/.test(lower)) return 250;
  return null;
}

export function parsePracticeVoice(
  transcript: string,
  customers: Customer[],
  today = lagosDate(),
): VoiceDraft {
  const lower = transcript.toLowerCase();
  const isPayment = /don pay|\bpay me\b|\bpaid\b|\bbring\b/.test(lower);
  const nameMatch = transcript.match(/(?:iya|mama|mrs?\.?|mr\.?)\s+[a-zà-ž]+/i);
  const spokenName = nameMatch?.[0] ?? customers[0]?.displayName ?? "New customer";
  const customer = matchCustomer(spokenName, customers);
  const amountNaira = spokenAmount(transcript);
  const items: VoiceDraft["items"] = [];
  if (/indomie/i.test(transcript)) {
    items.push({ name: "Indomie", qty: /two|2/i.test(transcript) ? 2 : 1, priceNaira: null });
  }
  if (/peak/i.test(transcript)) items.push({ name: "Peak milk", qty: 1, priceNaira: null });
  if (!items.length && !isPayment) items.push({ name: "Market items", qty: 1, priceNaira: null });

  return {
    intent: amountNaira === null ? "unclear" : isPayment ? "payment" : "debt",
    customer: { existingId: customer?.id ?? null, spokenName: customer?.displayName ?? spokenName },
    items,
    amountNaira: isPayment ? null : amountNaira,
    paymentNaira: isPayment ? amountNaira : null,
    dueDate: isPayment ? null : /friday/i.test(lower) ? nextWeekdayISO(5, today) : addDaysISO(today, 7),
    language: /don|wey|collect|abeg|na\s/.test(lower) ? "pcm" : "en",
    transcript,
    confidence: amountNaira === null ? "low" : "high",
    question: amountNaira === null ? "How much be the money?" : null,
  };
}

export function itemsLabel(entry: Entry): string {
  return entry.items.map((item) => `${item.qty > 1 ? `${item.qty} ` : ""}${item.name}`).join(" and ");
}

export function localId(prefix: string): string {
  const bytes = new Uint8Array(10);
  crypto.getRandomValues(bytes);
  return `${prefix}_${Array.from(bytes, (byte) => byte.toString(36).padStart(2, "0")).join("").slice(0, 16)}`;
}

export function receiptToken(): string {
  const alphabet = "23456789abcdefghijkmnopqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ";
  const bytes = new Uint8Array(22);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (byte) => alphabet[byte % alphabet.length]).join("");
}

export function buildSundaySummary(snapshot: LedgerSnapshot, language: Language): string {
  const today = lagosDate();
  const ledgers = buildCustomerLedgers(snapshot, today).filter((l) => l.balanceKobo > 0);
  const totalOwed = ledgers.reduce((sum, l) => sum + l.balanceKobo, 0);
  const paidThisWeek = snapshot.payments
    .filter((p) => p.shopId === snapshot.shop.id)
    .filter((p) => {
      const daysAgo = dayDifference(p.createdAt.slice(0, 10), today);
      return daysAgo >= 0 && daysAgo <= 7;
    })
    .reduce((sum, p) => sum + p.amountKobo, 0);

  const messages: Record<Language, string> = {
    pcm: `This week, ${ledgers.length} people owe you ${formatNaira(totalOwed)}. ${paidThisWeek > 0 ? `${formatNaira(paidThisWeek)} don enter.` : "Nobody pay yet."} Open your book make you see who due.`,
    en: `This week, ${ledgers.length} people owe you ${formatNaira(totalOwed)}. ${paidThisWeek > 0 ? `${formatNaira(paidThisWeek)} has been collected.` : "No payments received yet."} Check your book for details.`,
    yo: `Ọsẹ̀ yìí, ènìyàn ${ledgers.length} jẹ́ ẹ ní ${formatNaira(totalOwed)}. ${paidThisWeek > 0 ? `A ti gba ${formatNaira(paidThisWeek)}.` : "Kò sí owó tí a gba síbẹ̀."} Ṣí ìwé rẹ láti rí àlàyé.`,
    ha: `Wannan mako, mutane ${ledgers.length} suna bin ka ${formatNaira(totalOwed)}. ${paidThisWeek > 0 ? `An karɓi ${formatNaira(paidThisWeek)}.` : "Ba a karɓi kuɗi ba tukuna."} Bude littafin ka don ganin cikakken bayani.`,
    ig: `Izu a, mmadụ ${ledgers.length} ji gị ${formatNaira(totalOwed)}. ${paidThisWeek > 0 ? `A natara ${formatNaira(paidThisWeek)}.` : "Onweghị ego a natara."} Mepee akwụkwọ gị ka ị hụ nkọwa.`,
  };
  return messages[language];
}
