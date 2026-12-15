import { createHmac } from "node:crypto";
import { afterEach, describe, expect, it } from "vitest";
import { POST } from "@/app/api/paystack/webhook/route";

const savedSigningSecret = process.env.PAYSTACK_WEBHOOK_SECRET;
const savedApiSecret = process.env.PAYSTACK_SECRET_KEY;
const rawBody = '{"event":"ping"}';

function modernSignature(body: string, timestamp: string) {
  const digest = createHmac("sha512", "whsec_unit_test_secret").update(`${timestamp}.${body}`).digest("hex");
  return `t=${timestamp},v1=whk_unit_test:${digest}`;
}

function legacySignature(body: string) {
  return createHmac("sha512", "sk_test_unit_test_secret").update(body).digest("hex");
}

function request(body: string, signature: string, header = "paystack-signature") {
  return new Request("https://shop.example/api/paystack/webhook", {
    method: "POST",
    headers: { [header]: signature, "content-type": "application/json" },
    body,
  });
}

afterEach(() => {
  if (savedSigningSecret === undefined) delete process.env.PAYSTACK_WEBHOOK_SECRET;
  else process.env.PAYSTACK_WEBHOOK_SECRET = savedSigningSecret;
  if (savedApiSecret === undefined) delete process.env.PAYSTACK_SECRET_KEY;
  else process.env.PAYSTACK_SECRET_KEY = savedApiSecret;
});

describe("Paystack webhook signature verification", () => {
  it("accepts a fresh signature-secret webhook without touching the database", async () => {
    process.env.PAYSTACK_WEBHOOK_SECRET = "whsec_unit_test_secret";
    const timestamp = String(Math.floor(Date.now() / 1000));
    const response = await POST(request(rawBody, modernSignature(rawBody, timestamp)));
    expect(response.status).toBe(200);
  });

  it("rejects an old signature and a body changed after signing", async () => {
    process.env.PAYSTACK_WEBHOOK_SECRET = "whsec_unit_test_secret";
    const staleTimestamp = String(Math.floor(Date.now() / 1000) - 301);
    const stale = await POST(request(rawBody, modernSignature(rawBody, staleTimestamp)));
    const freshTimestamp = String(Math.floor(Date.now() / 1000));
    const altered = await POST(request(`${rawBody} `, modernSignature(rawBody, freshTimestamp)));
    expect(stale.status).toBe(401);
    expect(altered.status).toBe(401);
  });

  it("accepts the legacy signature while Paystack transitions webhook headers", async () => {
    process.env.PAYSTACK_WEBHOOK_SECRET = "";
    process.env.PAYSTACK_SECRET_KEY = "sk_test_unit_test_secret";
    const response = await POST(request(rawBody, legacySignature(rawBody), "x-paystack-signature"));
    expect(response.status).toBe(200);
  });
});
