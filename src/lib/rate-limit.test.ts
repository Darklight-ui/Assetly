import { beforeEach, describe, expect, it } from "vitest";
import { clientIp, rateLimit, resetRateLimit, tooManyRequests } from "./rate-limit";

describe("rateLimit", () => {
  beforeEach(() => resetRateLimit());

  it("allows requests up to the limit and blocks the next one", () => {
    const options = { limit: 3, windowMs: 60_000 };
    expect(rateLimit("k", options).ok).toBe(true);
    expect(rateLimit("k", options).ok).toBe(true);

    const third = rateLimit("k", options);
    expect(third.ok).toBe(true);
    expect(third.remaining).toBe(0);

    const fourth = rateLimit("k", options);
    expect(fourth.ok).toBe(false);
    expect(fourth.retryAfterSeconds).toBeGreaterThan(0);
  });

  it("keeps separate budgets per key", () => {
    const options = { limit: 1, windowMs: 60_000 };
    expect(rateLimit("a", options).ok).toBe(true);
    expect(rateLimit("b", options).ok).toBe(true);
    expect(rateLimit("a", options).ok).toBe(false);
  });

  it("starts a fresh window once the previous one expires", async () => {
    const options = { limit: 1, windowMs: 25 };
    expect(rateLimit("expiry", options).ok).toBe(true);
    expect(rateLimit("expiry", options).ok).toBe(false);

    await new Promise((resolve) => setTimeout(resolve, 40));
    expect(rateLimit("expiry", options).ok).toBe(true);
  });

  it("never reports a negative remaining count", () => {
    const options = { limit: 1, windowMs: 60_000 };
    rateLimit("negative", options);
    const blocked = rateLimit("negative", options);
    expect(blocked.remaining).toBe(0);
  });
});

describe("clientIp", () => {
  it("takes the first address from x-forwarded-for", () => {
    const request = new Request("http://localhost", {
      headers: { "x-forwarded-for": " 203.0.113.7 , 10.0.0.1" },
    });
    expect(clientIp(request)).toBe("203.0.113.7");
  });

  it("falls back to x-real-ip, then to a constant", () => {
    const realIp = new Request("http://localhost", {
      headers: { "x-real-ip": "198.51.100.9" },
    });
    expect(clientIp(realIp)).toBe("198.51.100.9");
    expect(clientIp(new Request("http://localhost"))).toBe("unknown");
  });
});

describe("tooManyRequests", () => {
  it("returns a 429 with a Retry-After header", async () => {
    const response = tooManyRequests({
      ok: false,
      limit: 5,
      remaining: 0,
      retryAfterSeconds: 42,
    });
    expect(response.status).toBe(429);
    expect(response.headers.get("retry-after")).toBe("42");
    await expect(response.json()).resolves.toMatchObject({
      error: expect.stringContaining("Too many requests"),
    });
  });
});
