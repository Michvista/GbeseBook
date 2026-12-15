import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { POST } from "./route";

describe("Spitch speech route", () => {
  beforeEach(() => {
    vi.stubEnv("TTS_PROVIDER", "spitch");
    vi.stubEnv("SPITCH_API_KEY", "server-only-test-token");
    vi.stubEnv("SPITCH_VOICE", "");
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  it("uses the language voice and returns the provider audio", async () => {
    const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      void input;
      void init;
      return new Response(new Uint8Array([1, 2, 3]), { headers: { "Content-Type": "audio/mpeg" } });
    });
    vi.stubGlobal("fetch", fetchMock);
    const response = await POST(new Request("http://localhost/api/say", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text: "Ndewo", language: "ig" }),
    }));

    expect(response.status).toBe(200);
    expect(response.headers.get("Content-Type")).toBe("audio/mpeg");
    expect(new Uint8Array(await response.arrayBuffer())).toEqual(new Uint8Array([1, 2, 3]));
    const [, request] = fetchMock.mock.calls[0];
    expect(String(fetchMock.mock.calls[0][0])).toContain("api.spitch.app/v1/speech");
    expect((request?.headers as Record<string, string>).Authorization).toBe("Bearer server-only-test-token");
    expect(JSON.parse(String(request?.body))).toMatchObject({ text: "Ndewo", voice: "ngozi", language: "ig" });
    expect(JSON.stringify([...response.headers])).not.toContain("server-only-test-token");
  });

  it("returns a clear unavailable response if Spitch has no server key", async () => {
    vi.stubEnv("SPITCH_API_KEY", "");
    const response = await POST(new Request("http://localhost/api/say", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text: "Hello", language: "en" }),
    }));
    expect(response.status).toBe(503);
  });
});
