/**
 * Process-local fixed-window rate limiter.
 *
 * This is deliberately dependency-free and works in both the Node and Edge
 * runtimes. It protects expensive or abusable endpoints (registration, sign-in
 * and the paid AI routes) from casual abuse.
 *
 * Limitation: the counters live in memory, so each running instance keeps its
 * own window. For a multi-instance deployment, move this to a shared store
 * (Redis or the platform's rate-limiting product) by keeping the same
 * `rateLimit` signature.
 */

export type RateLimitOptions = {
  limit: number;
  windowMs: number;
};

export type RateLimitResult = {
  ok: boolean;
  limit: number;
  remaining: number;
  retryAfterSeconds: number;
};

type Bucket = {
  count: number;
  resetAt: number;
};

const buckets = new Map<string, Bucket>();
let callsSinceSweep = 0;

const SWEEP_INTERVAL = 500;

function sweep(now: number) {
  callsSinceSweep += 1;
  if (callsSinceSweep < SWEEP_INTERVAL) return;
  callsSinceSweep = 0;
  for (const [key, bucket] of buckets) {
    if (bucket.resetAt <= now) buckets.delete(key);
  }
}

/** Count a hit against `key`. Cheap; safe to call on every request. */
export function rateLimit(key: string, options: RateLimitOptions): RateLimitResult {
  const now = Date.now();
  sweep(now);

  const existing = buckets.get(key);
  if (!existing || existing.resetAt <= now) {
    buckets.set(key, { count: 1, resetAt: now + options.windowMs });
    return {
      ok: true,
      limit: options.limit,
      remaining: Math.max(0, options.limit - 1),
      retryAfterSeconds: Math.max(1, Math.ceil(options.windowMs / 1000)),
    };
  }

  existing.count += 1;
  const ok = existing.count <= options.limit;
  return {
    ok,
    limit: options.limit,
    remaining: Math.max(0, options.limit - existing.count),
    retryAfterSeconds: Math.max(1, Math.ceil((existing.resetAt - now) / 1000)),
  };
}

export function clientIp(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) {
    const first = forwarded.split(",")[0]?.trim();
    if (first) return first;
  }
  return request.headers.get("x-real-ip")?.trim() || "unknown";
}

/** Standard 429 response with a Retry-After header. */
export function tooManyRequests(result: RateLimitResult): Response {
  return new Response(
    JSON.stringify({
      error: "Too many requests. Please slow down and try again shortly.",
    }),
    {
      status: 429,
      headers: {
        "content-type": "application/json",
        "retry-after": String(result.retryAfterSeconds),
      },
    },
  );
}

/** Test helper: clear all counters. */
export function resetRateLimit() {
  buckets.clear();
  callsSinceSweep = 0;
}
