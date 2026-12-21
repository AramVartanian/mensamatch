// Limits on the AI route: a few requests a minute and a few dozen a day per visitor, plus one cap on the whole
// day so the bill has a ceiling. Counts live in Upstash Redis when it is configured. Without it they live in
// memory, which only protects one server instance: fine for local work, not a real cap in production.
import { Ratelimit } from "@upstash/ratelimit";
import { Redis } from "@upstash/redis";
import type { Env } from "./ai/config.js";

export interface LimitRule {
  name: string;
  max: number;
  windowSeconds: number;
  /** true: one counter for everybody. false: one per visitor. */
  shared: boolean;
}

export type LimitVerdict = { allowed: true } | { allowed: false; rule: string; retryAfterSeconds: number };

export interface RateLimiter {
  check(visitor: string): Promise<LimitVerdict>;
}

const DAY_SECONDS = 86_400;
/** Redis gets this long to answer. After that the memory limiter decides, so a slow Redis never means no limit. */
export const REDIS_TIMEOUT_MS = 1_500;
/** Past this many counters the memory limiter clears out the expired ones. */
const SWEEP_ABOVE = 5_000;
export const DEFAULT_DAILY_CAP = 1_500;

export function limitRules(env: Env): LimitRule[] {
  const cap = Number(env.AI_DAILY_LIMIT);
  return [
    { name: "per_minute", max: 5, windowSeconds: 60, shared: false },
    { name: "per_day", max: 40, windowSeconds: DAY_SECONDS, shared: false },
    { name: "daily_cap", max: Number.isInteger(cap) && cap > 0 ? cap : DEFAULT_DAILY_CAP, windowSeconds: DAY_SECONDS, shared: true },
  ];
}

const counterKey = (rule: LimitRule, visitor: string) => (rule.shared ? "everyone" : visitor);

/** Fixed windows in memory. The clock is passed in so tests can move time. */
export function createMemoryLimiter(rules: readonly LimitRule[], now: () => number = Date.now): RateLimiter {
  const counters = new Map<string, { count: number; resetAt: number }>();
  return {
    async check(visitor) {
      const time = now();
      if (counters.size > SWEEP_ABOVE) {
        for (const [key, entry] of counters) if (entry.resetAt <= time) counters.delete(key);
      }
      // Look at every rule before counting, so a refused request does not use up the other budgets.
      for (const rule of rules) {
        const entry = counters.get(`${rule.name}:${counterKey(rule, visitor)}`);
        if (entry && entry.resetAt > time && entry.count >= rule.max) {
          return { allowed: false, rule: rule.name, retryAfterSeconds: Math.max(1, Math.ceil((entry.resetAt - time) / 1000)) };
        }
      }
      for (const rule of rules) {
        const key = `${rule.name}:${counterKey(rule, visitor)}`;
        const entry = counters.get(key);
        if (entry && entry.resetAt > time) counters.set(key, { ...entry, count: entry.count + 1 });
        else counters.set(key, { count: 1, resetAt: time + rule.windowSeconds * 1000 });
      }
      return { allowed: true };
    },
  };
}

interface UpstashLimit {
  limit(key: string): Promise<{ success: boolean; reset: number }>;
}

function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const expiry = new Promise<never>((_resolve, reject) => {
    timer = setTimeout(() => reject(new Error("rate limit store timed out")), ms);
  });
  return Promise.race([promise, expiry]).finally(() => clearTimeout(timer));
}

/**
 * Upstash counters, with the memory limiter as the net when Redis is down or slow.
 * Visitor rules are asked before the shared cap, so one throttled visitor cannot use up everybody's day.
 */
export function createUpstashLimiter(
  rules: readonly LimitRule[],
  makeLimit: (rule: LimitRule) => UpstashLimit,
  fallback: RateLimiter,
  onError: (error: unknown) => void,
  now: () => number = Date.now,
  timeoutMs: number = REDIS_TIMEOUT_MS,
): RateLimiter {
  const limits = rules.map((rule) => ({ rule, limit: makeLimit(rule) }));
  return {
    async check(visitor) {
      try {
        for (const { rule, limit } of limits) {
          const result = await withTimeout(limit.limit(counterKey(rule, visitor)), timeoutMs);
          if (!result.success) {
            return { allowed: false, rule: rule.name, retryAfterSeconds: Math.max(1, Math.ceil((result.reset - now()) / 1000)) };
          }
        }
        return { allowed: true };
      } catch (error) {
        onError(error);
        return fallback.check(visitor);
      }
    },
  };
}

/** Vercel's Upstash integration names the same two values KV_REST_API_*. */
function redisAccess(env: Env): { url: string; token: string } | null {
  const url = env.UPSTASH_REDIS_REST_URL ?? env.KV_REST_API_URL;
  const token = env.UPSTASH_REDIS_REST_TOKEN ?? env.KV_REST_API_TOKEN;
  return url && token ? { url, token } : null;
}

/** false means the limits live in memory only, which is not a hard cap once the site runs on several instances. */
export const hasSharedLimits = (env: Env): boolean => redisAccess(env) !== null;

export function createRateLimiter(env: Env, onError: (error: unknown) => void): RateLimiter {
  const rules = limitRules(env);
  const memory = createMemoryLimiter(rules);
  const access = redisAccess(env);
  if (!access) return memory;

  const redis = new Redis(access);
  // timeout 0: the library's own timeout lets the request through when Redis is slow. Ours falls back to memory instead.
  const makeLimit = (rule: LimitRule) =>
    new Ratelimit({ redis, limiter: Ratelimit.fixedWindow(rule.max, `${rule.windowSeconds} s`), prefix: `mensamatch:ai:${rule.name}`, timeout: 0 });
  return createUpstashLimiter(rules, makeLimit, memory, onError);
}
