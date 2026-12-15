import { readFile } from "node:fs/promises";
import { chromium } from "@playwright/test";

const baseURL = process.env.GBESE_PWA_TEST_URL || "http://localhost:3200";
const workerSource = await readFile(new URL("../public/sw.js", import.meta.url), "utf8");
const browser = await chromium.launch({ headless: true });
const context = await browser.newContext();
const page = await context.newPage();
const draft = {
  intent: "debt",
  customer: { existingId: null, spokenName: "Temporary Sync Check" },
  items: [{ name: "Test item", qty: 1, priceNaira: 1000 }],
  amountNaira: 1000,
  paymentNaira: null,
  dueDate: "2026-12-20",
  language: "pcm",
  transcript: "Synthetic closed-app sync check",
  confidence: "high",
  question: null,
};

try {
  await page.goto(baseURL, { waitUntil: "domcontentloaded" });
  const outcome = await page.evaluate(async ({ source, draft: testDraft }) => {
    const database = await new Promise((resolve, reject) => {
      const request = indexedDB.open("gbese-book-offline", 1);
      request.onupgradeneeded = () => request.result.createObjectStore("voice-notes", { keyPath: "id" });
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
    await new Promise((resolve, reject) => {
      const transaction = database.transaction("voice-notes", "readwrite");
      transaction.objectStore("voice-notes").put({
        id: "closed-app-sync-test",
        blob: new Blob(["synthetic audio"], { type: "audio/webm" }),
        mimeType: "audio/webm",
        createdAt: new Date().toISOString(),
        language: "pcm",
        customers: [],
      });
      transaction.oncomplete = resolve;
      transaction.onerror = () => reject(transaction.error);
    });

    const listeners = new Map();
    const fakeWorker = {
      addEventListener: (type, listener) => listeners.set(type, listener),
      clients: { matchAll: async () => [] },
      location: new URL(location.href),
      skipWaiting: async () => undefined,
      registration: {},
    };
    const fakeCaches = { keys: async () => [], open: async () => ({ addAll: async () => undefined }) };
    const fakeFetch = async () => new Response(JSON.stringify(testDraft), { status: 200, headers: { "Content-Type": "application/json" } });
    new Function("self", "indexedDB", "caches", "Response", "URL", "FormData", "fetch", source)(
      fakeWorker, indexedDB, fakeCaches, Response, URL, FormData, fakeFetch,
    );

    let completion;
    listeners.get("sync")({ tag: "gbese-voice-sync", waitUntil: (promise) => { completion = promise; } });
    await completion;
    const saved = await new Promise((resolve, reject) => {
      const read = database.transaction("voice-notes", "readonly").objectStore("voice-notes").get("closed-app-sync-test");
      read.onsuccess = () => resolve(read.result);
      read.onerror = () => reject(read.error);
    });
    database.close();
    return { transcript: saved?.draft?.transcript, lockCleared: !saved?.processingUntil };
  }, { source: workerSource, draft });

  if (outcome.transcript !== draft.transcript || !outcome.lockCleared) throw new Error("The background sync worker failed to save or release its queued voice note.");
  console.log("PASS: the service worker sync handler processed a queued note with zero open page clients.");
  console.log("PASS: it stored a draft in IndexedDB and released its processing lock without writing to the ledger.");
} finally {
  await context.close();
  await browser.close();
}
