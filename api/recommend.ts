// Vercel route for the AI picker. The logic lives in server/recommend.ts; this file only wires in the real parts.
import { randomUUID } from "node:crypto";
import type { AiConfig } from "../server/ai/config.js";
import { createModelCall, type ModelCall } from "../server/ai/providers.js";
import { createRateLimiter, hasSharedLimits } from "../server/rate-limit.js";
import { createRecommendApi } from "../server/recommend.js";
import { loadMenu, zurichTodayStr, type Menu } from "./meals.js";

/** A menu changes a few times a day at most, so the picker does not ask the mensas again for every wish. */
const MENU_CACHE_MS = 5 * 60 * 1000;

const log = (event: Record<string, unknown>): void => {
  // One JSON line per request in the Vercel logs: ids, model, token counts. Never the wish or the answer.
  console.info(JSON.stringify(event));
};

const menus = new Map<string, { menu: Menu; loadedAt: number }>();

async function loadMenuCached(date: string): Promise<Menu> {
  const cached = menus.get(date);
  if (cached && Date.now() - cached.loadedAt < MENU_CACHE_MS) return cached.menu;
  const menu = await loadMenu(date);
  // A day that did not load fully is asked for again next time.
  if (!menu.failed) menus.set(date, { menu, loadedAt: Date.now() });
  return menu;
}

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
  loadMenu: loadMenuCached,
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
