import { randomInt } from "node:crypto";
import nextEnv from "@next/env";
import postgres from "postgres";
import { request } from "@playwright/test";

nextEnv.loadEnvConfig(process.cwd());

const baseURL = process.env.GBESE_TEST_BASE_URL || "http://localhost:3000";
if (!process.env.DATABASE_URL) throw new Error("DATABASE_URL is required for cleanup of temporary test records.");
if (process.env.NEXT_PUBLIC_APP_MODE !== "remote") throw new Error("Run this only against a server configured with NEXT_PUBLIC_APP_MODE=remote.");

const db = postgres(process.env.DATABASE_URL, { max: 1, prepare: false });
const shops = [];
let associationId;
const contexts = [];
const nonce = randomInt(10_000_000, 99_999_999);

async function json(response) {
  const body = await response.json();
  if (!response.ok()) throw new Error(`Request failed (${response.status()}): ${body.error || response.statusText()}`);
  return body;
}

try {
  for (const [index, ownerName] of ["Temporary Chair", "Temporary Member"].entries()) {
    const context = await request.newContext({ baseURL });
    contexts.push(context);
    const phone = `080${String(nonce + index).slice(-8)}`;
    const result = await json(await context.post("/api/auth/register", {
      data: { shopName: `Temporary Test Kiosk ${index + 1}`, ownerName, phone, pin: "8462", language: "pcm" },
    }));
    shops.push(result.shop.id);
  }

  const [chair, member] = contexts;
  const created = await json(await chair.post("/api/associations", { data: { name: `Temporary Group ${nonce}` } }));
  associationId = created.association.id;
  const inviteCode = created.association.inviteCode;
  await json(await member.put("/api/associations", { data: { inviteCode } }));

  const saved = await json(await chair.post("/api/entries", {
    data: {
      customer: { displayName: "Temporary Private Customer" },
      items: [{ name: "Test item", qty: 1, priceKobo: 250_000 }],
      amountKobo: 250_000,
      dueDate: "2026-12-20",
      source: "manual",
      transcript: "Synthetic remote association integration test",
    },
  }));

  const chairView = await json(await chair.get("/api/associations"));
  const memberView = await json(await member.get("/api/associations"));
  const expectedTotal = 250_000;
  for (const view of [chairView, memberView]) {
    if (view.association.name !== `Temporary Group ${nonce}` || view.shops.length !== 2) throw new Error("Both authenticated shop accounts did not see the shared group.");
    if (view.shops.some((shop) => shop.customerCount !== (shop.id === shops[0] ? 1 : 0))) throw new Error("Group customer counts did not stay scoped to each shop.");
    if (view.shops.find((shop) => shop.id === shops[0])?.owingKobo !== expectedTotal) throw new Error("Group totals did not include the chair shop's test entry.");
    if (JSON.stringify(view).includes("Temporary Private Customer")) throw new Error("Group overview exposed a customer's private name.");
  }
  if (chairView.association.role !== "chair" || !chairView.association.inviteCode) throw new Error("Chair permissions or invite code are missing.");
  if (memberView.association.role !== "member" || memberView.association.inviteCode !== null) throw new Error("Member permissions are incorrect.");

  const crossShopWrite = await member.post("/api/entries", {
    data: {
      customer: { id: saved.entry.customerId, displayName: "Temporary Private Customer" },
      items: [{ name: "Should be rejected", qty: 1, priceKobo: null }],
      amountKobo: 1_000,
      dueDate: "2026-12-20",
      source: "manual",
    },
  });
  if (crossShopWrite.status() !== 404) throw new Error("A member account could write into another shop's customer record.");

  console.log("PASS: two separate remote sessions created and joined one group.");
  console.log("PASS: chair and member saw aggregate shop counts and totals, with role-appropriate invite access.");
  console.log("PASS: customer names stayed private and cross-shop customer writes were rejected.");
} finally {
  if (associationId || shops.length) {
    await db.begin(async (transaction) => {
      if (associationId) await transaction`delete from associations where id = ${associationId}::uuid`;
      for (const shopId of shops) await transaction`delete from shops where id = ${shopId}::uuid`;
    });
  }
  await Promise.all(contexts.map((context) => context.dispose()));
  await db.end();
  console.log("Temporary remote shops, group, customer, and entry were removed.");
}
