import { auth } from "@clerk/nextjs/server";
import { Ratelimit } from "@upstash/ratelimit";
import { Redis } from "@upstash/redis";

export const AI_JSON_BODY_LIMIT_BYTES = 256 * 1024;
export const AI_RATE_LIMIT = 20;
export const AI_RATE_WINDOW_MS = 60_000;
export const AI_REQUEST_TIMEOUT_MS = 45_000;

export class PayloadTooLargeError extends Error {
  constructor(message = "Request payload is too large") {
    super(message);
    this.name = "PayloadTooLargeError";
  }
}

interface RateLimiterOptions {
  limit: number;
  windowMs: number;
  now?: () => number;
}

interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  retryAfterSeconds: number;
  resetAt: number;
}

interface RateWindow {
  count: number;
  resetAt: number;
}

export class FixedWindowRateLimiter {
  private readonly windows = new Map<string, RateWindow>();
  private readonly limit: number;
  private readonly windowMs: number;
  private readonly now: () => number;

  constructor({ limit, windowMs, now = Date.now }: RateLimiterOptions) {
    this.limit = limit;
    this.windowMs = windowMs;
    this.now = now;
  }

  check(key: string): RateLimitResult {
    const now = this.now();
    let window = this.windows.get(key);

    if (!window || now >= window.resetAt) {
      window = { count: 0, resetAt: now + this.windowMs };
      this.windows.set(key, window);
    }

    const retryAfterSeconds = Math.max(
      0,
      Math.ceil((window.resetAt - now) / 1_000),
    );

    if (window.count >= this.limit) {
      return {
        allowed: false,
        remaining: 0,
        retryAfterSeconds,
        resetAt: window.resetAt,
      };
    }

    window.count += 1;

    if (this.windows.size > 10_000) {
      for (const [candidateKey, candidate] of this.windows) {
        if (now >= candidate.resetAt) this.windows.delete(candidateKey);
      }
    }

    return {
      allowed: true,
      remaining: this.limit - window.count,
      retryAfterSeconds,
      resetAt: window.resetAt,
    };
  }
}

const aiRateLimiter = new FixedWindowRateLimiter({
  limit: AI_RATE_LIMIT,
  windowMs: AI_RATE_WINDOW_MS,
});
let distributedRateLimiter: Ratelimit | null = null;

function getDistributedRateLimiter(): Ratelimit | null {
  const url =
    process.env.UPSTASH_REDIS_REST_URL || process.env.KV_REST_API_URL;
  const token =
    process.env.UPSTASH_REDIS_REST_TOKEN || process.env.KV_REST_API_TOKEN;
  if (!url || !token) return null;

  distributedRateLimiter ??= new Ratelimit({
    redis: new Redis({ url, token }),
    limiter: Ratelimit.fixedWindow(AI_RATE_LIMIT, "60 s"),
    prefix: "profreach:ai-rate-limit",
    timeout: 1_500,
  });
  return distributedRateLimiter;
}

async function checkAiRateLimit(
  userId: string,
): Promise<RateLimitResult | null> {
  const distributed = getDistributedRateLimiter();
  if (distributed) {
    try {
      const result = await distributed.limit(userId);
      if (result.reason === "timeout") {
        throw new Error("Shared rate limiter timed out");
      }
      return {
        allowed: result.success,
        remaining: result.remaining,
        retryAfterSeconds: Math.max(
          0,
          Math.ceil((result.reset - Date.now()) / 1_000),
        ),
        resetAt: result.reset,
      };
    } catch (error) {
      // A configured but unreachable Redis (for example an archived Upstash
      // database) must not take the AI routes down: limit per instance instead.
      console.error(
        "Shared AI rate limiter unavailable, using in-memory fallback:",
        error,
      );
      return aiRateLimiter.check(userId);
    }
  }

  if (process.env.NODE_ENV === "production") return null;
  return aiRateLimiter.check(userId);
}

function rateLimitHeaders(result: RateLimitResult): HeadersInit {
  return {
    "RateLimit-Limit": String(AI_RATE_LIMIT),
    "RateLimit-Remaining": String(result.remaining),
    "RateLimit-Reset": String(Math.ceil(result.resetAt / 1_000)),
  };
}

export async function authorizeAiRequest(): Promise<
  | { ok: true; userId: string; headers: HeadersInit }
  | { ok: false; response: Response }
> {
  const { userId } = await auth();
  if (!userId) {
    return {
      ok: false,
      response: Response.json(
        { error: "Authentication required" },
        { status: 401 },
      ),
    };
  }

  let rateLimit: RateLimitResult | null;
  try {
    rateLimit = await checkAiRateLimit(userId);
  } catch (error) {
    console.error("AI rate limiter unavailable:", error);
    return {
      ok: false,
      response: Response.json(
        { error: "AI service protection is temporarily unavailable." },
        { status: 503 },
      ),
    };
  }

  if (!rateLimit) {
    return {
      ok: false,
      response: Response.json(
        { error: "AI rate limiting is not configured." },
        { status: 503 },
      ),
    };
  }
  const headers = rateLimitHeaders(rateLimit);
  if (!rateLimit.allowed) {
    return {
      ok: false,
      response: Response.json(
        { error: "Too many AI requests. Please try again shortly." },
        {
          status: 429,
          headers: {
            ...headers,
            "Retry-After": String(rateLimit.retryAfterSeconds),
          },
        },
      ),
    };
  }

  return { ok: true, userId, headers };
}

export function assertContentLength(request: Request, maxBytes: number): void {
  const rawLength = request.headers.get("content-length");
  if (!rawLength) return;
  const contentLength = Number(rawLength);
  if (Number.isFinite(contentLength) && contentLength > maxBytes) {
    throw new PayloadTooLargeError();
  }
}

export async function readJsonBody(
  request: Request,
  maxBytes = AI_JSON_BODY_LIMIT_BYTES,
): Promise<unknown> {
  if (!request.body) return {};
  const body = await readBodyBytes(request, maxBytes);
  return JSON.parse(new TextDecoder().decode(body));
}

export async function readBodyBytes(
  request: Request,
  maxBytes: number,
): Promise<Uint8Array<ArrayBuffer>> {
  assertContentLength(request, maxBytes);
  if (!request.body) return new Uint8Array();

  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let totalBytes = 0;

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    totalBytes += value.byteLength;
    if (totalBytes > maxBytes) {
      await reader.cancel();
      throw new PayloadTooLargeError();
    }
    chunks.push(value);
  }

  const body = new Uint8Array(totalBytes);
  let offset = 0;
  for (const chunk of chunks) {
    body.set(chunk, offset);
    offset += chunk.byteLength;
  }

  return body;
}

export function requestParsingErrorResponse(error: unknown): Response | null {
  if (error instanceof PayloadTooLargeError) {
    return Response.json({ error: error.message }, { status: 413 });
  }
  if (error instanceof SyntaxError) {
    return Response.json({ error: "Request body must be valid JSON" }, { status: 400 });
  }
  return null;
}

export function geminiRequestConfig() {
  return {
    httpOptions: { timeout: AI_REQUEST_TIMEOUT_MS },
    abortSignal: AbortSignal.timeout(AI_REQUEST_TIMEOUT_MS),
  };
}
