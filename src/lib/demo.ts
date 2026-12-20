import { addDaysISO, createAgentPlan, lagosDate } from "@/lib/domain";
import type { Customer, Entry, LedgerSnapshot, Payment, Reminder, Shop } from "@/lib/types";

export const DEMO_PHONE = "08030000000";
export const DEMO_PIN = "1234";

export const DEMO_SHOP_2: Shop = {
  id: "shop_iya_oloja",
  shopName: "Iya Oloja Kiosk",
  ownerName: "Iya Oloja",
  phone: "08040000000",
  language: "yo",
  bankName: "Demo Bank",
  accountNumber: "9876543210",
  accountName: "Iya Oloja Kiosk",
};

export function seedLedger(): LedgerSnapshot {
  const today = lagosDate();
  const shop: Shop = {
    id: "shop_mama_tolu",
    shopName: "Mama Tolu Provisions",
    ownerName: "Mama Tolu",
    phone: DEMO_PHONE,
    language: "pcm",
    bankName: "Demo Bank",
    accountNumber: "0123456789",
    accountName: "Mama Tolu Provisions",
  };
  const shops: Shop[] = [shop, DEMO_SHOP_2];
  const customers: Customer[] = [
    ["cust_bisi", "Iya Bisi", "08031234567", "pcm", shop.id],
    ["cust_emeka", "Emeka", "08062345678", "en", shop.id],
    ["cust_nkechi", "Mama Nkechi", "08034567890", "pcm", shop.id],
    ["cust_sade", "Sade", "08075678901", "yo", shop.id],
    ["cust_kunle", "Kunle", "08026789012", "en", shop.id],
    ["cust_tunde", "Tunde", "08087890123", "pcm", shop.id],
    ["cust_hauwa", "Hauwa", "08091234567", "ha", DEMO_SHOP_2.id],
    ["cust_chidi", "Chidi", "08012345678", "ig", DEMO_SHOP_2.id],
  ].map(([id, displayName, phone, language, shopId], index) => ({
    id,
    shopId: shopId as string,
    displayName,
    phone,
    language: language as Customer["language"],
    createdAt: new Date(Date.now() - (95 - index) * 86_400_000).toISOString(),
  }));

  const entry = (
    id: string,
    customerId: string,
    amountKobo: number,
    dueOffset: number,
    createdOffset: number,
    itemName: string,
    qty = 1,
  ): Entry => {
    const cust = customers.find((c) => c.id === customerId);
    return {
      id,
      shopId: cust?.shopId ?? shop.id,
      customerId,
      items: [{ name: itemName, qty, priceKobo: null }],
      amountKobo,
      dueDate: addDaysISO(today, dueOffset),
      source: "voice",
      transcript: `${cust?.displayName} collect ${itemName}, ${amountKobo / 100} naira.`,
      createdAt: new Date(Date.now() + createdOffset * 86_400_000).toISOString(),
    };
  };

  const entries: Entry[] = [
    entry("entry_bisi_1", "cust_bisi", 180_000, 3, -1, "Indomie and Peak milk", 1),
    entry("entry_emeka_1", "cust_emeka", 550_000, -2, -9, "Rice and groundnut oil"),
    entry("entry_nkechi_1", "cust_nkechi", 320_000, -7, -14, "Soap and provisions"),
    entry("entry_sade_1", "cust_sade", 400_000, -1, -5, "Milo and milk"),
    entry("entry_kunle_1", "cust_kunle", 400_000, 1, -3, "Bread and eggs"),
    entry("entry_tunde_1", "cust_tunde", 250_000, -4, -12, "Indomie carton"),
    entry("entry_hauwa_1", "cust_hauwa", 150_000, -3, -6, "Garri and sugar"),
    entry("entry_chidi_1", "cust_chidi", 280_000, 2, -2, "Palm oil and salt"),
  ];
  // Older pages that were already cleared, so the credit history and the
  // reliability badges have something real to read. Each old debt is matched
  // by a payment of the same amount, so today's balances do not change.
  const history: Array<[string, number, number, number, string, Payment["method"]]> = [
    // customer, amount, created days ago, days after creation it was paid, item, method (due 7 days after creation)
    ["cust_bisi", 150_000, 75, 6, "Rice", "cash"],
    ["cust_bisi", 220_000, 50, 5, "Indomie carton", "transfer"],
    ["cust_bisi", 90_000, 25, 7, "Sugar and Milo", "cash"],
    ["cust_emeka", 300_000, 70, 12, "Groundnut oil", "cash"],
    ["cust_emeka", 120_000, 45, 7, "Bread and eggs", "transfer"],
    ["cust_emeka", 260_000, 30, 9, "Rice", "cash"],
    ["cust_nkechi", 180_000, 80, 20, "Detergent", "cash"],
    ["cust_nkechi", 240_000, 55, 19, "Soap and Omo", "cash"],
    ["cust_nkechi", 150_000, 35, 18, "Provisions", "transfer"],
    ["cust_sade", 200_000, 60, 6, "Milk and Milo", "transfer"],
    ["cust_sade", 160_000, 40, 7, "Indomie", "cash"],
    ["cust_kunle", 110_000, 65, 3, "Bread", "cash"],
    ["cust_kunle", 130_000, 20, 5, "Eggs and bread", "transfer"],
    ["cust_tunde", 300_000, 85, 10, "Indomie carton", "cash"],
    ["cust_tunde", 175_000, 40, 6, "Spaghetti and oil", "cash"],
  ];
  const historyPayments: Payment[] = [];
  history.forEach(([customerId, amountKobo, ago, paidAfter, item, method], index) => {
    const old = entry(`entry_old_${index}`, customerId, amountKobo, 7 - ago, -ago, item);
    entries.push(old);
    historyPayments.push({ id: `payment_old_${index}`, shopId: shop.id, customerId, amountKobo, method, createdAt: new Date(Date.now() - (ago - paidAfter) * 86_400_000).toISOString() });
  });

  const payments: Payment[] = [
    ...historyPayments,
    {
      id: "payment_emeka_1",
      shopId: shop.id,
      customerId: "cust_emeka",
      amountKobo: 200_000,
      method: "cash",
      createdAt: new Date(Date.now() - 2 * 86_400_000).toISOString(),
    },
    {
      id: "payment_kunle_1",
      shopId: shop.id,
      customerId: "cust_kunle",
      amountKobo: 220_000,
      method: "transfer",
      createdAt: new Date(Date.now() - 86_400_000).toISOString(),
    },
    {
      id: "payment_tunde_1",
      shopId: shop.id,
      customerId: "cust_tunde",
      amountKobo: 250_000,
      method: "cash",
      createdAt: new Date(Date.now() - 4 * 86_400_000).toISOString(),
    },
    {
      id: "payment_hauwa_1",
      shopId: DEMO_SHOP_2.id,
      customerId: "cust_hauwa",
      amountKobo: 50_000,
      method: "moniepoint",
      createdAt: new Date(Date.now() - 86_400_000).toISOString(),
    },
  ];
  const reminders: Reminder[] = [
    {
      id: "reminder_emeka_old",
      shopId: shop.id,
      customerId: "cust_emeka",
      tone: "soft",
      language: "en",
      message: "A gentle reminder about your outstanding balance.",
      createdAt: new Date(Date.now() - 5 * 86_400_000).toISOString(),
    },
  ];

  const snapshot = { shop, shops, customers, entries, payments, reminders, disputes: [], agentRuns: [] };
  return { ...snapshot, agentRuns: createAgentPlan(snapshot) };
}

export function emptyLedger(shop: Shop): LedgerSnapshot {
  return { shop, shops: [shop], customers: [], entries: [], payments: [], reminders: [], disputes: [], agentRuns: [] };
}
