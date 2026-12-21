// Thumbs up or down on a pick. Each vote becomes one JSON line in the server logs: the day, the dish code, its
// place in the list and the vote. Nothing the visitor typed is stored, so the log holds no personal text.
import { z } from "zod";
import { isSameSite, readJsonBody, visitorKey } from "./http.js";
import type { LimitRule, RateLimiter } from "./rate-limit.js";

const MAX_BODY_CHARS = 400;
const MAX_CODE_CHARS = 120;
/** The picker returns at most three dishes. */
const MAX_RANK = 3;

/** Votes cost nothing, so one per-visitor limit is enough to keep the log clean. */
export const FEEDBACK_LIMITS: readonly LimitRule[] = [{ name: "feedback_per_minute", max: 20, windowSeconds: 60, shared: false }];

const voteSchema = z
  .object({
    date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    // A dish code is one short token, like "MP-H&-6bd2": no spaces, quotes or angle brackets.
    code: z.string().min(1).max(MAX_CODE_CHARS).regex(/^[^\s<>"'`\\]+$/),
    vote: z.enum(["up", "down"]),
    rank: z.number().int().min(1).max(MAX_RANK),
  })
  .strict();

export type PickVote = z.infer<typeof voteSchema>;

export interface FeedbackDeps {
  limiter: RateLimiter;
  log(event: Record<string, unknown>): void;
}

const json = (body: unknown, status: number, headers: Record<string, string> = {}): Response =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json", ...headers } });

export function createFeedbackApi(deps: FeedbackDeps): { POST(request: Request): Promise<Response> } {
  return {
    async POST(request) {
      if (!isSameSite(request)) return json({ error: "forbidden" }, 403);
      const parsed = voteSchema.safeParse(await readJsonBody(request, MAX_BODY_CHARS));
      if (!parsed.success) return json({ error: "invalid_request" }, 400);

      const verdict = await deps.limiter.check(visitorKey(request));
      if (!verdict.allowed) return json({ error: "rate_limited" }, 429, { "Retry-After": String(verdict.retryAfterSeconds) });

      deps.log({ event: "pick_feedback", ...parsed.data });
      return new Response(null, { status: 204 });
    },
  };
}
