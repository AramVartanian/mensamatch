// Vercel route for the AI picker. The logic lives in server/recommend.ts; this file only wires in the real parts.
import { randomUUID } from "node:crypto";
import type { AiConfig } from "../server/ai/config.js";
import { createModelCall, type ModelCall } from "../server/ai/providers.js";
import { createMenuCache } from "../server/menu-cache.js";
import { createRateLimiter, hasSharedLimits } from "../server/rate-limit.js";
import { createRecommendApi } from "../server/recommend.js";
import { loadMenu, zurichTodayStr } from "./meals.js";

const log = (event: Record<string, unknown>): void => {
  // One JSON line per request in the Vercel logs: ids, model, token counts. Never the wish or the answer.
  console.info(JSON.stringify(event));
};

const modelCalls = new Map<string, ModelCall>();

/** One client per provider and model for the life of the instance, so connections are reused. */
function modelCallFor(config: AiConfig): ModelCall {
  const key = `${config.provider}|${config.model}|${config.baseUrl}`;
  const existing = modelCalls.get(key);
  if (existing) return existing;
  const created = createModelCall(config);
  modelCalls.set(key, created);
  return created;
}

if (process.env.VERCEL && !hasSharedLimits(process.env)) {
  log({ event: "limits_in_memory_only", note: "set the Upstash Redis values for a hard daily cap" });
}

const api = createRecommendApi({
  env: process.env,
  loadMenu: createMenuCache(loadMenu),
  today: zurichTodayStr,
  limiter: createRateLimiter(process.env, (error) => log({ event: "limiter_error", errorName: error instanceof Error ? error.name : "unknown" })),
  createModelCall: modelCallFor,
  log,
  newRequestId: randomUUID,
  now: Date.now,
});

export function GET(request: Request): Response {
  return api.GET(request);
}

export function POST(request: Request): Promise<Response> {
  return api.POST(request);
}
