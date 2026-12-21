import { describe, expect, test, vi } from "vitest";
import { DEFAULT_DAILY_CAP, createMemoryLimiter, createRateLimiter, createUpstashLimiter, hasSharedLimits, limitRules, type LimitRule } from "../server/rate-limit.js";

const PER_MINUTE: LimitRule = { name: "per_minute", max: 2, windowSeconds: 60, shared: false };
const CAP: LimitRule = { name: "daily_cap", max: 3, windowSeconds: 86_400, shared: true };

describe("limitRules", () => {
  test("has per-visitor minute and day limits and a shared daily cap", () => {
    const rules = limitRules({});

    expect(rules.map((r) => [r.name, r.shared])).toEqual([["per_minute", false], ["per_day", false], ["daily_cap", true]]);
    expect(rules[2].max).toBe(DEFAULT_DAILY_CAP);
  });

  test("takes the daily cap from AI_DAILY_LIMIT and ignores nonsense", () => {
    expect(limitRules({ AI_DAILY_LIMIT: "200" })[2].max).toBe(200);
    expect(limitRules({ AI_DAILY_LIMIT: "-5" })[2].max).toBe(DEFAULT_DAILY_CAP);
    expect(limitRules({ AI_DAILY_LIMIT: "lots" })[2].max).toBe(DEFAULT_DAILY_CAP);
  });
});

describe("createMemoryLimiter", () => {
  test("refuses a visitor past the limit and says when to retry", async () => {
    let time = 1_000_000;
    const limiter = createMemoryLimiter([PER_MINUTE], () => time);

    await limiter.check("a");
    await limiter.check("a");
    time += 15_000;
    const verdict = await limiter.check("a");

    expect(verdict).toEqual({ allowed: false, rule: "per_minute", retryAfterSeconds: 45 });
  });

  test("counts visitors separately", async () => {
    const limiter = createMemoryLimiter([PER_MINUTE], () => 0);

    await limiter.check("a");
    await limiter.check("a");

    expect(await limiter.check("b")).toEqual({ allowed: true });
  });

  test("clears out expired counters once there are many, and keeps the live ones", async () => {
    let time = 0;
    const limiter = createMemoryLimiter([PER_MINUTE], () => time);
    for (let i = 0; i < 5_001; i += 1) await limiter.check(`old-${i}`);
    time = 30_000;
    await limiter.check("live");
    await limiter.check("live");

    time = 61_000;
    await limiter.check("newcomer");

    expect(await limiter.check("live")).toMatchObject({ allowed: false, rule: "per_minute" });
    expect(await limiter.check("old-1")).toEqual({ allowed: true });
  });

  test("lets the visitor in again when the window has passed", async () => {
    let time = 0;
    const limiter = createMemoryLimiter([PER_MINUTE], () => time);
    await limiter.check("a");
    await limiter.check("a");

    time = 60_001;

    expect(await limiter.check("a")).toEqual({ allowed: true });
  });

  test("the shared cap stops everybody once it is used up", async () => {
    const limiter = createMemoryLimiter([CAP], () => 0);
    await limiter.check("a");
    await limiter.check("b");
    await limiter.check("c");

    expect(await limiter.check("d")).toMatchObject({ allowed: false, rule: "daily_cap" });
  });

  test("a refused request does not use up the shared cap", async () => {
    const limiter = createMemoryLimiter([PER_MINUTE, CAP], () => 0);
    await limiter.check("a");
    await limiter.check("a");
    await limiter.check("a");
    await limiter.check("a");

    expect(await limiter.check("b")).toEqual({ allowed: true });
    expect(await limiter.check("c")).toMatchObject({ allowed: false, rule: "daily_cap" });
  });
});

describe("createUpstashLimiter", () => {
  const allowAll = { check: async () => ({ allowed: true as const }) };

  test("asks Upstash per visitor for visitor rules and with one key for the shared cap", async () => {
    const keys: string[] = [];
    const makeLimit = (rule: LimitRule) => ({
      limit: async (key: string) => {
        keys.push(`${rule.name}:${key}`);
        return { success: true, reset: 0 };
      },
    });

    const verdict = await createUpstashLimiter([PER_MINUTE, CAP], makeLimit, allowAll, () => {}).check("visitor-1");

    expect(verdict).toEqual({ allowed: true });
    expect(keys).toEqual(["per_minute:visitor-1", "daily_cap:everyone"]);
  });

  test("refuses with the seconds until Upstash resets the window", async () => {
    const makeLimit = () => ({ limit: async () => ({ success: false, reset: 130_000 }) });

    const verdict = await createUpstashLimiter([PER_MINUTE], makeLimit, allowAll, () => {}, () => 100_000).check("v");

    expect(verdict).toEqual({ allowed: false, rule: "per_minute", retryAfterSeconds: 30 });
  });

  test("a visitor already over their own limit never touches the shared cap", async () => {
    const asked: string[] = [];
    const makeLimit = (rule: LimitRule) => ({
      limit: async () => {
        asked.push(rule.name);
        return { success: rule.name !== "per_minute", reset: 60_000 };
      },
    });

    await createUpstashLimiter([PER_MINUTE, CAP], makeLimit, allowAll, () => {}, () => 0).check("v");

    expect(asked).toEqual(["per_minute"]);
  });

  test("falls back to the memory limiter when Redis is too slow, and never just lets the request through", async () => {
    const onError = vi.fn();
    const makeLimit = () => ({ limit: () => new Promise<{ success: boolean; reset: number }>(() => {}) });
    const fallback = { check: vi.fn(async () => ({ allowed: false as const, rule: "daily_cap", retryAfterSeconds: 5 })) };

    const verdict = await createUpstashLimiter([PER_MINUTE], makeLimit, fallback, onError, Date.now, 10).check("v");

    expect(verdict).toEqual({ allowed: false, rule: "daily_cap", retryAfterSeconds: 5 });
    expect(onError).toHaveBeenCalledOnce();
  });

  test("falls back to the memory limiter and reports the error when Redis is unreachable", async () => {
    const onError = vi.fn();
    const makeLimit = () => ({
      limit: async () => {
        throw new Error("redis down");
      },
    });
    const fallback = { check: vi.fn(async () => ({ allowed: false as const, rule: "per_minute", retryAfterSeconds: 9 })) };

    const verdict = await createUpstashLimiter([PER_MINUTE], makeLimit, fallback, onError).check("v");

    expect(verdict).toEqual({ allowed: false, rule: "per_minute", retryAfterSeconds: 9 });
    expect(onError).toHaveBeenCalledOnce();
    expect(fallback.check).toHaveBeenCalledWith("v");
  });
});

describe("createRateLimiter", () => {
  test("works in memory when Upstash is not configured", async () => {
    const limiter = createRateLimiter({}, () => {});

    expect(await limiter.check("v")).toEqual({ allowed: true });
  });

  test("hasSharedLimits tells whether Redis is configured, under either set of names", () => {
    expect(hasSharedLimits({})).toBe(false);
    expect(hasSharedLimits({ UPSTASH_REDIS_REST_URL: "https://redis.test" })).toBe(false);
    expect(hasSharedLimits({ UPSTASH_REDIS_REST_URL: "https://redis.test", UPSTASH_REDIS_REST_TOKEN: "t" })).toBe(true);
    expect(hasSharedLimits({ KV_REST_API_URL: "https://redis.test", KV_REST_API_TOKEN: "t" })).toBe(true);
  });

  test("builds an Upstash limiter when its address and token are set", () => {
    const limiter = createRateLimiter({ UPSTASH_REDIS_REST_URL: "https://redis.test", UPSTASH_REDIS_REST_TOKEN: "t" }, () => {});

    expect(limiter.check).toBeTypeOf("function");
  });
});
