"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import {
  createAgentPlan,
  formatNaira,
  getCustomerBalance,
  itemsLabel,
  localId,
  makeReminderMessage,
  normaliseNigerianPhone,
  receiptToken,
  reminderCooldown,
} from "@/lib/domain";
import { DEMO_PIN, emptyLedger, seedLedger } from "@/lib/demo";
import { countQueuedVoiceNotes } from "@/lib/offline";
import type {
  AgentRun,
  Customer,
  Entry,
  Language,
  LedgerItem,
  LedgerSnapshot,
  PaymentMethod,
  ReceiptPayload,
  Shop,
  Tone,
} from "@/lib/types";

const STORAGE_KEY = "gbese-book:ledger:v1";
const PIN_KEY = "gbese-book:demo-pin:v1";
const APP_MODE = process.env.NEXT_PUBLIC_APP_MODE === "remote" ? "remote" : "demo";

interface NewEntryInput {
  customerId?: string | null;
  customerName: string;
  customerPhone?: string;
  customerLanguage?: Language;
  items: LedgerItem[];
  amountKobo: number;
  dueDate: string;
  source?: Entry["source"];
  transcript: string;
  voiceUrl?: string | null;
}

interface CreateBookInput {
  shopName: string;
  ownerName: string;
  phone: string;
  pin: string;
  language: Language;
}

interface Toast {
  id: number;
  message: string;
  kind: "success" | "info" | "error";
}

interface LedgerContextValue {
  snapshot: LedgerSnapshot;
  hydrated: boolean;
  mode: "demo" | "remote";
  enterDemo: () => void;
  leaveDemo: () => void;
  isOnline: boolean;
  pendingVoiceNotes: number;
  toast: Toast | null;
  createBook: (input: CreateBookInput) => Promise<void>;
  unlock: (phone: string, pin: string) => Promise<boolean>;
  updateShop: (patch: Partial<Shop>) => void;
  switchShop: (shopId: string) => void;
  createShop: (shopName: string, language: Language) => Promise<void>;
  updateCustomer: (customerId: string, patch: Partial<Pick<Customer, "displayName" | "phone" | "language">>) => Promise<void>;
  addEntry: (input: NewEntryInput) => Promise<string>;
  recordPayment: (
    customerId: string,
    amountKobo: number,
    method?: PaymentMethod,
  ) => Promise<{ full: boolean; balanceKobo: number }>;
  createReminder: (
    customerId: string,
    tone: Tone,
    language: Language,
  ) => Promise<{ message: string; whatsappUrl: string; token: string }>;
  getReceipt: (token: string) => ReceiptPayload | null;
  addDispute: (token: string, reason: string, entryId?: string) => Promise<void>;
  resolveDispute: (disputeId: string) => Promise<void>;
  dismissAgentRun: (runId: string) => Promise<void>;
  runAgent: () => Promise<AgentRun[]>;
  refreshPendingVoiceNotes: () => Promise<void>;
  resetDemo: () => void;
  showToast: (message: string, kind?: Toast["kind"]) => void;
}

const LedgerContext = createContext<LedgerContextValue | null>(null);

function validSnapshot(value: unknown): value is LedgerSnapshot {
  if (!value || typeof value !== "object") return false;
  const candidate = value as Partial<LedgerSnapshot>;
  return Boolean(
    candidate.shop &&
      Array.isArray(candidate.customers) &&
      Array.isArray(candidate.entries) &&
      Array.isArray(candidate.payments) &&
      Array.isArray(candidate.reminders),
  );
}

async function api<T>(url: string, init?: RequestInit): Promise<T> {
  const response = await fetch(url, {
    ...init,
    headers: {
      ...(init?.body && !(init.body instanceof FormData) ? { "Content-Type": "application/json" } : {}),
      ...init?.headers,
    },
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error || "Something no work. Try again.");
  return data as T;
}

export function LedgerProvider({ children }: { children: ReactNode }) {
  const [mode, setMode] = useState<"demo" | "remote">(APP_MODE);
  const [snapshot, setSnapshot] = useState<LedgerSnapshot>(() => seedLedger());
  const [hydrated, setHydrated] = useState(false);
  const [isOnline, setIsOnline] = useState(true);
  const [pendingVoiceNotes, setPendingVoiceNotes] = useState(0);
  const [toast, setToast] = useState<Toast | null>(null);
  const modeRef = useRef<"demo" | "remote">(APP_MODE);
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const showToast = useCallback((message: string, kind: Toast["kind"] = "success") => {
    if (toastTimer.current) clearTimeout(toastTimer.current);
    setToast({ id: Date.now(), message, kind });
    toastTimer.current = setTimeout(() => setToast(null), 4200);
  }, []);

  const refreshPendingVoiceNotes = useCallback(async () => {
    setPendingVoiceNotes(await countQueuedVoiceNotes());
  }, []);

  const refreshRemote = useCallback(async () => {
    const remote = await api<LedgerSnapshot>("/api/ledger");
    if (modeRef.current === "remote") setSnapshot(remote);
  }, []);

  const enterDemo = useCallback(() => {
    window.sessionStorage.setItem("gbese-app-mode", "demo");
    window.localStorage.removeItem(STORAGE_KEY);
    modeRef.current = "demo";
    setSnapshot(seedLedger());
    setMode("demo");
    setHydrated(true);
    setToast(null);
  }, []);

  const leaveDemo = useCallback(() => {
    window.sessionStorage.removeItem("gbese-app-mode");
    modeRef.current = APP_MODE;
    setMode(APP_MODE);
    if (APP_MODE === "remote") void refreshRemote().catch(() => showToast("Your shop book could not load. Check the connection and try again.", "error"));
  }, [refreshRemote, showToast]);

  useEffect(() => {
    let active = true;
    const demoSession = window.sessionStorage.getItem("gbese-app-mode") === "demo";
    const stored = window.localStorage.getItem(STORAGE_KEY);
    if ((APP_MODE === "demo" || demoSession) && stored) {
      try {
        const parsed: unknown = JSON.parse(stored);
        if (validSnapshot(parsed)) {
          // Hydrate the persisted client-side demo after mount to avoid server/client storage access.
          // eslint-disable-next-line react-hooks/set-state-in-effect
          setSnapshot({
            ...parsed,
            shops: Array.isArray(parsed.shops) && parsed.shops.length ? parsed.shops : [parsed.shop],
            disputes: parsed.disputes ?? [],
            agentRuns: parsed.agentRuns ?? [],
          });
        }
      } catch {
        window.localStorage.removeItem(STORAGE_KEY);
      }
    }
    setIsOnline(navigator.onLine);
    setHydrated(true);
    void refreshPendingVoiceNotes();

    if (demoSession) {
      modeRef.current = "demo";
      window.setTimeout(() => { if (active) setMode("demo"); }, 0);
    }

    if (APP_MODE === "remote" && !demoSession) {
      void refreshRemote().catch(() => {
        if (active && modeRef.current === "remote") showToast("Remote book never load. Check your login and network.", "error");
      });
    }
    return () => {
      active = false;
    };
  }, [refreshPendingVoiceNotes, refreshRemote, showToast]);

  useEffect(() => {
    if (!hydrated || mode !== "demo") return;
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(snapshot));
  }, [hydrated, mode, snapshot]);

  useEffect(() => {
    const online = () => {
      setIsOnline(true);
      void refreshPendingVoiceNotes();
    };
    const offline = () => setIsOnline(false);
    window.addEventListener("online", online);
    window.addEventListener("offline", offline);
    return () => {
      window.removeEventListener("online", online);
      window.removeEventListener("offline", offline);
    };
  }, [refreshPendingVoiceNotes]);

  const createBook = useCallback(async (input: CreateBookInput) => {
    if (mode === "remote") {
      await api("/api/auth/register", { method: "POST", body: JSON.stringify(input) });
      await refreshRemote();
      return;
    }
    const shop: Shop = {
      id: localId("shop"),
      shopName: input.shopName.trim(),
      ownerName: input.ownerName.trim(),
      phone: input.phone.trim(),
      language: input.language,
    };
    window.localStorage.setItem(PIN_KEY, input.pin);
    setSnapshot(emptyLedger(shop));
  }, [mode, refreshRemote]);

  const unlock = useCallback(async (phone: string, pin: string) => {
    if (mode === "remote") {
      try {
        await api("/api/auth/login", { method: "POST", body: JSON.stringify({ phone, pin }) });
        await refreshRemote();
        return true;
      } catch {
        return false;
      }
    }
    const savedPin = window.localStorage.getItem(PIN_KEY) ?? DEMO_PIN;
    return pin === savedPin;
  }, [mode, refreshRemote]);

  const updateShop = useCallback((patch: Partial<Shop>) => {
    setSnapshot((current) => ({ ...current, shop: { ...current.shop, ...patch } }));
  }, []);

  const switchShop = useCallback((shopId: string) => {
    if (mode === "remote") {
      void api("/api/auth/switch-shop", { method: "POST", body: JSON.stringify({ shopId }) })
        .then(() => refreshRemote())
        .catch((error) => showToast(error instanceof Error ? error.message : "Could not open that book.", "error"));
      return;
    }
    setSnapshot((current) => {
      const next = current.shops.find((s) => s.id === shopId);
      if (!next) return current;
      return { ...current, shop: next };
    });
  }, [mode, refreshRemote, showToast]);

  const createShop = useCallback(async (shopName: string, language: Language) => {
    const name = shopName.trim();
    if (name.length < 2) throw new Error("Give this shop a name first.");
    if (mode === "remote") {
      await api("/api/shops", { method: "POST", body: JSON.stringify({ shopName: name, language }) });
      await refreshRemote();
      return;
    }
    const shop: Shop = {
      id: localId("shop"), shopName: name, ownerName: snapshot.shop.ownerName,
      phone: snapshot.shop.phone, language,
    };
    setSnapshot((current) => ({ ...current, shops: [...current.shops, shop] }));
  }, [mode, refreshRemote, snapshot.shop.ownerName, snapshot.shop.phone]);

  const updateCustomer = useCallback(async (
    customerId: string,
    patch: Partial<Pick<Customer, "displayName" | "phone" | "language">>,
  ) => {
    if (mode === "remote") {
      await api(`/api/customers/${customerId}`, { method: "PATCH", body: JSON.stringify(patch) });
      await refreshRemote();
      return;
    }
    setSnapshot((current) => ({
      ...current,
      customers: current.customers.map((customer) =>
        customer.id === customerId ? { ...customer, ...patch } : customer,
      ),
    }));
  }, [mode, refreshRemote]);

  const addEntry = useCallback(async (input: NewEntryInput) => {
    if (!input.amountKobo || input.amountKobo <= 0) throw new Error("Add the correct amount first.");
    if (mode === "remote") {
      if (!navigator.onLine) throw new Error("You dey offline. Your voice note dey safe—sync am when network return.");
      await api("/api/entries", {
        method: "POST",
        body: JSON.stringify({
          customer: {
            id: input.customerId,
            displayName: input.customerName,
            phone: input.customerPhone,
            language: input.customerLanguage,
          },
          items: input.items,
          amountKobo: input.amountKobo,
          dueDate: input.dueDate,
          source: input.source ?? "voice",
          transcript: input.transcript,
          voiceUrl: input.voiceUrl,
        }),
      });
      await refreshRemote();
      return input.customerId ?? "";
    }

    const customerId = input.customerId || localId("cust");
    const now = new Date().toISOString();
    setSnapshot((current) => {
      const customerExists = current.customers.some((customer) => customer.id === customerId);
      const customers = customerExists
        ? current.customers
        : [
            ...current.customers,
            {
              id: customerId,
              shopId: current.shop.id,
              displayName: input.customerName.trim() || "New customer",
              phone: input.customerPhone ?? "",
              language: input.customerLanguage ?? current.shop.language,
              createdAt: now,
            },
          ];
      return {
        ...current,
        customers,
        entries: [
          ...current.entries,
          {
            id: localId("entry"),
            shopId: current.shop.id,
            customerId,
            items: input.items,
            amountKobo: input.amountKobo,
            dueDate: input.dueDate,
            source: input.source ?? "voice",
            transcript: input.transcript,
            voiceUrl: input.voiceUrl,
            createdAt: now,
          },
        ],
      };
    });
    return customerId;
  }, [mode, refreshRemote]);

  const recordPayment = useCallback(async (
    customerId: string,
    amountKobo: number,
    method: PaymentMethod = "cash",
  ) => {
    if (amountKobo <= 0) throw new Error("Payment must pass zero.");
    if (mode === "remote") {
      await api("/api/payments", {
        method: "POST",
        body: JSON.stringify({ customerId, amountKobo, method }),
      });
      await refreshRemote();
      const balanceKobo = getCustomerBalance(customerId, snapshot.entries, [
        ...snapshot.payments,
        { amountKobo } as never,
      ]);
      return { full: balanceKobo === 0, balanceKobo };
    }
    const previousBalance = getCustomerBalance(customerId, snapshot.entries, snapshot.payments);
    const balanceKobo = Math.max(0, previousBalance - amountKobo);
    setSnapshot((current) => ({
      ...current,
      payments: [
        ...current.payments,
        {
          id: localId("payment"),
          shopId: current.shop.id,
          customerId,
          amountKobo,
          method,
          createdAt: new Date().toISOString(),
        },
      ],
    }));
    return { full: balanceKobo === 0, balanceKobo };
  }, [mode, refreshRemote, snapshot.entries, snapshot.payments]);

  const createReminder = useCallback(async (customerId: string, tone: Tone, language: Language) => {
    const customer = snapshot.customers.find((item) => item.id === customerId);
    if (!customer) throw new Error("Customer no dey this book.");
    const latestReminder = snapshot.reminders
      .filter((reminder) => reminder.customerId === customerId)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))[0];
    const cooldown = reminderCooldown(latestReminder?.createdAt ?? null);
    if (!cooldown.allowed) throw new Error(`${cooldown.label}. Give am small time before another reminder.`);
    const phone = normaliseNigerianPhone(customer.phone);
    if (!phone) throw new Error("Add a correct Nigerian WhatsApp number for this customer first.");
    if (mode === "remote") {
      const result = await api<{ token: string; reminder: { message: string } }>("/api/reminders", {
        method: "POST",
        body: JSON.stringify({ customerId, tone, language, message: "" }),
      });
      await refreshRemote();
      return {
        token: result.token,
        message: result.reminder.message,
        whatsappUrl: `https://wa.me/${phone}?text=${encodeURIComponent(result.reminder.message)}`,
      };
    }

    const token = receiptToken();
    const link = `${window.location.origin}/r/${token}`;
    const entries = snapshot.entries.filter((entry) => entry.customerId === customerId);
    const balanceKobo = getCustomerBalance(customerId, entries, snapshot.payments);
    const itemText = entries.length ? itemsLabel(entries[entries.length - 1]) : "your items";
    const day = entries.length
      ? new Intl.DateTimeFormat("en-NG", { day: "numeric", month: "short", timeZone: "UTC" }).format(new Date(`${entries[entries.length - 1].dueDate}T12:00:00Z`))
      : "recently";
    const message = makeReminderMessage(language, tone, {
      name: customer.displayName,
      shop: snapshot.shop.shopName,
      items: itemText,
      day,
      balance: formatNaira(balanceKobo),
      link,
    });
    setSnapshot((current) => ({
      ...current,
      reminders: [
        ...current.reminders,
        {
          id: localId("reminder"),
          shopId: current.shop.id,
          customerId,
          tone,
          language,
          message,
          receiptToken: token,
          createdAt: new Date().toISOString(),
          openedAt: new Date().toISOString(),
        },
      ],
      agentRuns: current.agentRuns.map((run) =>
        run.customerId === customerId && run.status === "draft" ? { ...run, status: "approved" as const } : run,
      ),
    }));
    return { token, message, whatsappUrl: `https://wa.me/${phone}?text=${encodeURIComponent(message)}` };
  }, [mode, refreshRemote, snapshot]);

  const getReceipt = useCallback((token: string): ReceiptPayload | null => {
    const reminder = snapshot.reminders.find((item) => item.receiptToken === token);
    if (!reminder) return null;
    const customer = snapshot.customers.find((item) => item.id === reminder.customerId);
    if (!customer) return null;
    const entries = snapshot.entries.filter((entry) => entry.customerId === customer.id);
    const payments = snapshot.payments.filter((payment) => payment.customerId === customer.id);
    return {
      token,
      shop: {
        shopName: snapshot.shop.shopName,
        ownerName: snapshot.shop.ownerName,
        bankName: snapshot.shop.bankName,
        accountNumber: snapshot.shop.accountNumber,
        accountName: snapshot.shop.accountName,
      },
      customer: { id: customer.id, displayName: customer.displayName, language: customer.language },
      entries,
      payments,
      balanceKobo: getCustomerBalance(customer.id, entries, payments),
      expiresAt: new Date(new Date(reminder.createdAt).getTime() + 30 * 86_400_000).toISOString(),
    };
  }, [snapshot]);

  const addDispute = useCallback(async (token: string, reason: string, entryId?: string) => {
    if (mode === "remote") {
      await api("/api/disputes", { method: "POST", body: JSON.stringify({ token, reason, entryId }) });
      return;
    }
    const reminder = snapshot.reminders.find((item) => item.receiptToken === token);
    if (!reminder) throw new Error("This receipt link no dey work again.");
    setSnapshot((current) => ({
      ...current,
      disputes: [
        ...current.disputes,
        {
          id: localId("dispute"),
          shopId: current.shop.id,
          customerId: reminder.customerId,
          entryId,
          reason,
          status: "open",
          createdAt: new Date().toISOString(),
        },
      ],
    }));
  }, [mode, snapshot.reminders]);

  const resolveDispute = useCallback(async (disputeId: string) => {
    if (mode === "remote") {
      await api(`/api/disputes/${disputeId}`, { method: "PATCH", body: JSON.stringify({ status: "resolved" }) });
      await refreshRemote();
      return;
    }
    setSnapshot((current) => ({
      ...current,
      disputes: current.disputes.map((dispute) =>
        dispute.id === disputeId ? { ...dispute, status: "resolved" } : dispute,
      ),
    }));
  }, [mode, refreshRemote]);

  const dismissAgentRun = useCallback(async (runId: string) => {
    if (mode === "remote") {
      await api(`/api/agent/${runId}`, { method: "PATCH", body: JSON.stringify({ status: "dismissed" }) });
      await refreshRemote();
      return;
    }
    setSnapshot((current) => ({
      ...current,
      agentRuns: current.agentRuns.map((run) =>
        run.id === runId ? { ...run, status: "dismissed" as const } : run,
      ),
    }));
  }, [mode, refreshRemote]);

  const runAgent = useCallback(async () => {
    if (mode === "remote") {
      const runs = await api<AgentRun[]>("/api/agent/run", { method: "POST" });
      setSnapshot((current) => ({ ...current, agentRuns: runs }));
      return runs;
    }
    const runs = createAgentPlan(snapshot);
    setSnapshot((current) => ({ ...current, agentRuns: runs }));
    return runs;
  }, [mode, snapshot]);

  const resetDemo = useCallback(() => {
    if (mode !== "demo") return;
    window.localStorage.removeItem(PIN_KEY);
    setSnapshot(seedLedger());
    showToast("Demo book don reset.", "info");
  }, [mode, showToast]);

  const value = useMemo<LedgerContextValue>(() => ({
    snapshot,
    hydrated,
    mode,
    enterDemo,
    leaveDemo,
    isOnline,
    pendingVoiceNotes,
    toast,
    createBook,
    unlock,
    updateShop,
    switchShop,
    createShop,
    updateCustomer,
    addEntry,
    recordPayment,
    createReminder,
    getReceipt,
    addDispute,
    resolveDispute,
    dismissAgentRun,
    runAgent,
    refreshPendingVoiceNotes,
    resetDemo,
    showToast,
  }), [
    snapshot, hydrated, mode, isOnline, pendingVoiceNotes, toast, createBook, unlock, enterDemo, leaveDemo,
    updateShop, switchShop, createShop, updateCustomer, addEntry, recordPayment, createReminder, getReceipt, addDispute,
    resolveDispute, dismissAgentRun, runAgent, refreshPendingVoiceNotes, resetDemo, showToast,
  ]);

  return (
    <LedgerContext.Provider value={value}>
      {children}
      {toast ? (
        <div className={`toast toast--${toast.kind}`} role={toast.kind === "error" ? "alert" : "status"} aria-live={toast.kind === "error" ? "assertive" : "polite"} key={toast.id}>
          {toast.message}
        </div>
      ) : null}
    </LedgerContext.Provider>
  );
}

export function useLedger(): LedgerContextValue {
  const context = useContext(LedgerContext);
  if (!context) throw new Error("useLedger must be used inside LedgerProvider");
  return context;
}
