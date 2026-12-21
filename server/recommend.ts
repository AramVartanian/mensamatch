// The AI picker's API. GET says whether the picker is on. POST takes a wish and a day, loads that day's menu
// on the server, asks the model to choose from it, checks the answer and returns up to three dishes.
// Order of the gates: kill switch, same-site check, input check, rate limit, and only then the model.
import { z } from "zod";
import { isDateInRange } from "./date-range.js";
import { readAiConfig, type AiConfig, type Env } from "./ai/config.js";
import { InvalidModelOutputError, parsePicks, type Pick } from "./ai/picks.js";
import { NO_PICKER_FILTERS, keepsMeal, pickerFiltersSchema } from "./ai/filters.js";
import { ANSWER_LANGUAGES, MAX_WISH_CHARS, PRICE_ROLES, buildMenuPrompt, buildWish, cleanText, type PromptMeal } from "./ai/prompt.js";
import { ModelUnavailableError, type ModelCall } from "./ai/providers.js";
import type { RateLimiter } from "./rate-limit.js";
import { isSameSite, readJsonBody, visitorKey } from "./http.js";

const MAX_BODY_CHARS = 2_000;
const MIN_WISH_CHARS = 2;
/** Menus exist for the current and the coming weeks only, so other dates are not worth a model call. */

const requestSchema = z
  .object({
    date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    // Cleaned before the length check, so a wish made only of brackets or invisible characters is refused.
    query: z
      .string()
      .max(MAX_WISH_CHARS)
      .transform((query) => cleanText(query, MAX_WISH_CHARS))
      .pipe(z.string().min(MIN_WISH_CHARS)),
    role: z.enum(PRICE_ROLES).default("student"),
    // The page's filters: the model only sees the dishes they leave.
    filters: pickerFiltersSchema.default(NO_PICKER_FILTERS),
    language: z.enum(ANSWER_LANGUAGES).default("en"),
  })
  .strict();

export type RecommendResponse =
  | { status: "picks"; picks: Pick[] }
  | { status: "no_match" }
  | { status: "off_topic" }
  | { status: "no_menu" };

export type RecommendErrorCode = "invalid_request" | "forbidden" | "rate_limited" | "disabled" | "unavailable";

export interface RecommendDeps {
  env: Env;
  /** sources.eth false means the main menu source did not answer, which is not the same as an empty day */
  loadMenu(date: string): Promise<{ meals: readonly PromptMeal[]; sources: { eth: boolean } }>;
  /** today in Zurich, YYYY-MM-DD */
  today(): string;
  limiter: RateLimiter;
  createModelCall(config: AiConfig): ModelCall;
  log(event: Record<string, unknown>): void;
  newRequestId(): string;
  now(): number;
}

const json = (body: unknown, status = 200, headers: Record<string, string> = {}): Response =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json", "Cache-Control": "no-store", ...headers } });

const failure = (error: RecommendErrorCode, message: string, status: number, headers?: Record<string, string>): Response =>
  json({ error, message }, status, headers);

export function createRecommendApi(deps: RecommendDeps): { GET(request: Request): Response; POST(request: Request): Promise<Response> } {
  return {
    GET() {
      return json({ enabled: readAiConfig(deps.env).enabled }, 200, { "Cache-Control": "public, s-maxage=60" });
    },

    async POST(request) {
      const requestId = deps.newRequestId();
      const startedAt = deps.now();
      const ai = readAiConfig(deps.env);
      if (!ai.enabled) return failure("disabled", "The picker is switched off right now.", 503);
      if (!isSameSite(request)) return failure("forbidden", "This request did not come from the site.", 403);

      const parsed = requestSchema.safeParse(await readJsonBody(request, MAX_BODY_CHARS));
      if (!parsed.success || !isDateInRange(parsed.data.date, deps.today())) {
        return failure("invalid_request", "Send a day and a wish of 2 to 300 characters.", 400);
      }
      const { date, query, role, filters, language } = parsed.data;

      const verdict = await deps.limiter.check(visitorKey(request));
      if (!verdict.allowed) {
        deps.log({ event: "picker_limited", requestId, rule: verdict.rule });
        return failure("rate_limited", "Too many requests. Try again in a moment.", 429, { "Retry-After": String(verdict.retryAfterSeconds) });
      }

      const { provider, model } = ai.config;
      const finish = (outcome: string, extra: Record<string, unknown> = {}): void =>
        deps.log({ event: "picker", requestId, provider, model, outcome, ms: deps.now() - startedAt, ...extra });

      try {
        const { meals, sources } = await deps.loadMenu(date);
        if (meals.length === 0 && !sources.eth) {
          finish("menu_unavailable");
          return failure("unavailable", "The menu could not be loaded. Try again in a moment.", 503);
        }
        if (meals.length === 0) {
          finish("no_menu");
          return json({ status: "no_menu" } satisfies RecommendResponse);
        }

        const allowed = meals.filter((meal) => keepsMeal(meal, filters, role));
        if (allowed.length === 0) {
          finish("no_match", { reason: "filters leave no dish" });
          return json({ status: "no_match" } satisfies RecommendResponse);
        }

        const prompt = buildMenuPrompt(date, role, allowed, language);
        const reply = await deps.createModelCall(ai.config)({ instructions: prompt.instructions, menu: prompt.menu, wish: buildWish(query) });
        if (reply.status === "truncated") throw new InvalidModelOutputError("the model's answer was cut off");

        const result = reply.status === "refusal" ? { picks: [], offTopic: true } : parsePicks(reply.raw, prompt.codeById);
        const body: RecommendResponse = result.offTopic
          ? { status: "off_topic" }
          : result.picks.length === 0
            ? { status: "no_match" }
            : { status: "picks", picks: result.picks };
        finish(body.status, { ...reply.usage });
        return json(body);
      } catch (error) {
        // Only the messages of our own two error types are logged: they are written here and carry no visitor text.
        const isBadAnswer = error instanceof InvalidModelOutputError;
        const reason = isBadAnswer || error instanceof ModelUnavailableError ? error.message : "unexpected error";
        finish("failed", { reason, errorName: error instanceof Error ? error.name : "unknown" });
        return failure("unavailable", "The picker could not answer. Try again in a moment.", isBadAnswer ? 502 : 503);
      }
    },
  };
}
