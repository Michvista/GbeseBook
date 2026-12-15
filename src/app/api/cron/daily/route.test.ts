import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { GET } from "./route";

describe("daily agent cron", () => {
  beforeEach(() => vi.stubEnv("CRON_SECRET", "a-long-test-secret-for-cron-auth"));
  afterEach(() => vi.unstubAllEnvs());

  it("rejects requests without the configured bearer secret", async () => {
    const response = await GET(new Request("https://example.test/api/cron/daily"));
    expect(response.status).toBe(401);
  });

  it("fails clearly when a deployment has not configured the cron secret", async () => {
    vi.stubEnv("CRON_SECRET", "");
    const response = await GET(new Request("https://example.test/api/cron/daily", { headers: { Authorization: "Bearer anything" } }));
    expect(response.status).toBe(503);
  });
});
