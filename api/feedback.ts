// Vercel route for thumbs up or down on a pick. The logic lives in server/feedback.ts.
import { createFeedbackApi, FEEDBACK_LIMITS } from "../server/feedback.js";
import { createMemoryLimiter } from "../server/rate-limit.js";

const api = createFeedbackApi({
  limiter: createMemoryLimiter(FEEDBACK_LIMITS),
  log: (event) => console.info(JSON.stringify(event)),
});

export function POST(request: Request): Promise<Response> {
  return api.POST(request);
}
