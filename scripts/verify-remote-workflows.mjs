import { randomInt } from "node:crypto";
import nextEnv from "@next/env";
import { chromium, request } from "@playwright/test";
import postgres from "postgres";

nextEnv.loadEnvConfig(process.cwd());
if (!process.env.DATABASE_URL || process.env.NEXT_PUBLIC_APP_MODE !== "remote") {
  throw new Error("This check requires a remote-mode app and DATABASE_URL for temporary record cleanup.");
}

const baseURL = process.env.GBESE_TEST_BASE_URL || "http://127.0.0.1:3201";
const db = postgres(process.env.DATABASE_URL, { max: 1, prepare: false });
const context = await request.newContext({ baseURL, timeout: 90_000 });
let shopId;
let browser;
const failures = [];

async function read(response, label) {
  if (!response.ok()) throw new Error(`${label} returned HTTP ${response.status()}.`);
  return response.json();
}

try {
  const nonce = randomInt(10_000_000, 90_000_000);
  const registered = await read(await context.post("/api/auth/register", {
    data: { shopName: `Temporary Workflow ${nonce}`, ownerName: "Test Shopkeeper", phone: `080${nonce}`, pin: "8462", language: "pcm" },
  }), "Shop registration");
  shopId = registered.shop.id;
  const saved = await read(await context.post("/api/entries", {
    data: {
      customer: { displayName: "Iya Bisi Test", phone: "08030000001" },
      items: [{ name: "Indomie and Peak milk", qty: 1, priceKobo: 180_000 }],
      amountKobo: 180_000,
      dueDate: "2026-12-20",
      source: "manual",
      transcript: "Synthetic workflow test",
    },
  }), "Ledger entry");
  const reminder = await read(await context.post("/api/reminders", {
    data: { customerId: saved.entry.customerId, tone: "soft", language: "pcm" },
  }), "Reminder preview");
  if (!reminder.reminder.message.includes("Iya Bisi Test") || !reminder.reminder.message.includes(`/r/${reminder.token}`)) {
    throw new Error("The reminder did not contain the customer and receipt link.");
  }
  console.log("PASS: remote shop, entry and reminder preview.");

  try {
    const speech = await context.post("/api/say", { data: { text: "Iya Bisi collect Indomie and Peak milk, one thousand eight hundred naira.", language: "pcm" } });
    if (!speech.ok()) throw new Error(`Speech playback returned HTTP ${speech.status()}.`);
    const audio = await speech.body();
    const audioType = speech.headers()["content-type"]?.split(";")[0] || "audio/mpeg";
    if (!audio.length || !audioType.startsWith("audio/")) throw new Error("Speech playback returned no audio.");
    const voice = await read(await context.post("/api/hear", {
      multipart: { audio: { name: "sample.mp3", mimeType: audioType, buffer: audio } },
    }), "Voice draft");
    if (!voice.transcript || !voice.customer) throw new Error("Voice draft was incomplete.");
    console.log("PASS: speech playback and voice draft using synthetic audio.");
  } catch (error) {
    failures.push("Voice");
    console.error("FAIL:", String(error.message).split("\n")[0]);
  }

  if (process.env.GBESE_SKIP_SCAN !== "1") try {
    browser = await chromium.launch({ headless: true });
    const page = await browser.newPage();
    const imageData = await page.evaluate(() => {
      const canvas = document.createElement("canvas");
      canvas.width = 1000;
      canvas.height = 600;
      const ctx = canvas.getContext("2d");
      ctx.fillStyle = "white";
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.fillStyle = "#183374";
      ctx.font = "36px sans-serif";
      ctx.fillText("Iya Bisi: Indomie and Peak milk, 1800 naira", 40, 100);
      ctx.fillText("Emeka: rice and oil, 2500 naira", 40, 180);
      return canvas.toDataURL("image/png").split(",")[1];
    });
    const scan = await read(await context.post("/api/scan", {
      multipart: { image: { name: "sample.png", mimeType: "image/png", buffer: Buffer.from(imageData, "base64") } },
    }), "Page scan");
    if (!scan.drafts.length) throw new Error("Page scan returned no drafts for the synthetic page.");
    console.log(`PASS: page scan returned ${scan.drafts.length} draft lines.`);
  } catch (error) {
    failures.push("Scan");
    console.error("FAIL:", String(error.message).split("\n")[0]);
  }
  if (failures.length) process.exitCode = 1;
} catch (error) {
  console.error("FAIL:", String(error.message).split("\n")[0]);
  process.exitCode = 1;
} finally {
  if (shopId) {
    try {
      await db`delete from shops where id = ${shopId}::uuid`;
      console.log("Temporary shop and its records were removed.");
    } catch {
      console.error(`Temporary test shop ${shopId} could not be removed. Retry cleanup when the database is available.`);
      process.exitCode = 1;
    }
  }
  await browser?.close();
  await context.dispose();
  await db.end();
}
