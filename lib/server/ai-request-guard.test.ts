import { afterEach, describe, expect, it, vi } from "vitest";

const authMock = vi.hoisted(() => vi.fn());
const distributedLimitMock = vi.hoisted(() => vi.fn());
vi.mock("@clerk/nextjs/server", () => ({ auth: authMock }));
vi.mock("@upstash/redis", () => ({ Redis: class Redis {} }));
vi.mock("@upstash/ratelimit", () => ({
  Ratelimit: class Ratelimit {
    static fixedWindow() {
      return {};
    }

    limit = distributedLimitMock;
  },
}));

import {
  AI_RATE_LIMIT,
  authorizeAiRequest,
  FixedWindowRateLimiter,
  PayloadTooLargeError,
  readBodyBytes,
  readJsonBody,
} from "./ai-request-guard";

afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
  authMock.mockReset();
  distributedLimitMock.mockReset();
});

describe("authorizeAiRequest", () => {
  it("fails closed in production when a shared limiter is not configured", async () => {
    authMock.mockResolvedValue({ userId: "user-1" });
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("UPSTASH_REDIS_REST_URL", "");
    vi.stubEnv("UPSTASH_REDIS_REST_TOKEN", "");
    vi.stubEnv("KV_REST_API_URL", "");
    vi.stubEnv("KV_REST_API_TOKEN", "");

    const result = await authorizeAiRequest();

    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.response.status).toBe(503);
  });

  it("uses credentials injected by the Vercel Upstash integration", async () => {
    authMock.mockResolvedValue({ userId: "user-1" });
    distributedLimitMock.mockResolvedValue({
      success: true,
      remaining: 19,
      reset: Date.now() + 60_000,
      reason: undefined,
    });
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("UPSTASH_REDIS_REST_URL", "");
    vi.stubEnv("UPSTASH_REDIS_REST_TOKEN", "");
    vi.stubEnv("KV_REST_API_URL", "https://example.upstash.io");
    vi.stubEnv("KV_REST_API_TOKEN", "test-token");

    const result = await authorizeAiRequest();

    expect(result.ok).toBe(true);
  });

  describe("when the shared limiter is configured but unreachable", () => {
    function stubUnreachableSharedLimiter() {
      vi.stubEnv("NODE_ENV", "production");
      vi.stubEnv("KV_REST_API_URL", "https://example.upstash.io");
      vi.stubEnv("KV_REST_API_TOKEN", "test-token");
      vi.spyOn(console, "error").mockImplementation(() => {});
    }

    it("allows the request when the shared limiter times out", async () => {
      authMock.mockResolvedValue({ userId: "user-timeout" });
      stubUnreachableSharedLimiter();
      // @upstash/ratelimit resolves like this when its timeout wins the race.
      distributedLimitMock.mockResolvedValue({
        success: true,
        remaining: 0,
        reset: 0,
        reason: "timeout",
      });

      const result = await authorizeAiRequest();

      expect(result.ok).toBe(true);
    });

    it("allows the request when the shared limiter throws", async () => {
      authMock.mockResolvedValue({ userId: "user-throw" });
      stubUnreachableSharedLimiter();
      distributedLimitMock.mockRejectedValue(new Error("fetch failed"));

      const result = await authorizeAiRequest();

      expect(result.ok).toBe(true);
    });

    it("still enforces the per-user limit in memory", async () => {
      authMock.mockResolvedValue({ userId: "user-over-limit" });
      stubUnreachableSharedLimiter();
      distributedLimitMock.mockRejectedValue(new Error("fetch failed"));

      for (let i = 0; i < AI_RATE_LIMIT; i += 1) {
        expect((await authorizeAiRequest()).ok).toBe(true);
      }
      const result = await authorizeAiRequest();

      expect(result.ok).toBe(false);
      if (!result.ok) expect(result.response.status).toBe(429);
    });
  });
});

describe("FixedWindowRateLimiter", () => {
  it("blocks requests beyond the per-user window and resets afterwards", () => {
    let now = 1_000;
    const limiter = new FixedWindowRateLimiter({
      limit: 2,
      windowMs: 60_000,
      now: () => now,
    });

    expect(limiter.check("user-1")).toMatchObject({ allowed: true, remaining: 1 });
    expect(limiter.check("user-1")).toMatchObject({ allowed: true, remaining: 0 });
    expect(limiter.check("user-1")).toMatchObject({
      allowed: false,
      remaining: 0,
      retryAfterSeconds: 60,
    });

    now += 60_000;
    expect(limiter.check("user-1")).toMatchObject({ allowed: true, remaining: 1 });
  });
});

describe("readJsonBody", () => {
  it("stops a chunked request after the byte limit", async () => {
    const encoder = new TextEncoder();
    const request = new Request("http://localhost/api/gemini/email", {
      method: "POST",
      body: new ReadableStream({
        start(controller) {
          controller.enqueue(encoder.encode('{"value":"'));
          controller.enqueue(encoder.encode("too large"));
          controller.enqueue(encoder.encode('"}'));
          controller.close();
        },
      }),
      // Required by Node when a Request body is a stream.
      duplex: "half",
    } as RequestInit & { duplex: "half" });

    await expect(readJsonBody(request, 12)).rejects.toBeInstanceOf(
      PayloadTooLargeError,
    );
  });
});

describe("readBodyBytes", () => {
  it("enforces the byte limit even without a content-length header", async () => {
    const encoder = new TextEncoder();
    const request = new Request("http://localhost/api/gemini/resume", {
      method: "POST",
      body: new ReadableStream({
        start(controller) {
          controller.enqueue(encoder.encode("123456"));
          controller.enqueue(encoder.encode("789"));
          controller.close();
        },
      }),
      duplex: "half",
    } as RequestInit & { duplex: "half" });

    await expect(readBodyBytes(request, 8)).rejects.toBeInstanceOf(
      PayloadTooLargeError,
    );
  });
});
