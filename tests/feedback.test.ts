import { describe, expect, test, vi } from "vitest";
import { createFeedbackApi } from "../server/feedback.js";
import { createMemoryLimiter } from "../server/rate-limit.js";

const VOTE = { date: "2026-12-21", code: "abc123", vote: "up", rank: 1 };

function setup() {
  const log = vi.fn();
  const api = createFeedbackApi({
    limiter: createMemoryLimiter([{ name: "per_minute", max: 2, windowSeconds: 60, shared: false }]),
    log,
  });
  return { api, log };
}

const post = (body: unknown, headers: Record<string, string> = {}) =>
  new Request("https://mensa.test/api/feedback", {
    method: "POST",
    headers: { "content-type": "application/json", host: "mensa.test", origin: "https://mensa.test", "x-real-ip": "203.0.113.7", ...headers },
    body: JSON.stringify(body),
  });

describe("pick feedback", () => {
  test("a thumbs up is logged with the dish code, its place in the list and the day, and nothing typed", async () => {
    const { api, log } = setup();
    const response = await api.POST(post(VOTE));
    expect(response.status).toBe(204);
    expect(log).toHaveBeenCalledWith({ event: "pick_feedback", date: "2026-12-21", code: "abc123", vote: "up", rank: 1 });
  });

  test("a real dish code with an ampersand is accepted", async () => {
    const { api } = setup();
    expect((await api.POST(post({ ...VOTE, code: "MP-H&-6bd2" }))).status).toBe(204);
  });

  test("anything but up or down, a missing code or extra fields are refused", async () => {
    const { api, log } = setup();
    expect((await api.POST(post({ ...VOTE, vote: "meh" }))).status).toBe(400);
    expect((await api.POST(post({ ...VOTE, code: "" }))).status).toBe(400);
    expect((await api.POST(post({ ...VOTE, code: "<script>alert(1)</script>" }))).status).toBe(400);
    expect((await api.POST(post({ ...VOTE, code: "two words" }))).status).toBe(400);
    expect((await api.POST(post({ ...VOTE, rank: 9 }))).status).toBe(400);
    expect((await api.POST(post({ ...VOTE, date: "tomorrow" }))).status).toBe(400);
    expect((await api.POST(post({ ...VOTE, wish: "my secret" }))).status).toBe(400);
    expect(log).not.toHaveBeenCalled();
  });

  test("another site's page cannot send votes", async () => {
    expect((await setup().api.POST(post(VOTE, { origin: "https://evil.test" }))).status).toBe(403);
  });

  test("a visitor who votes too fast gets 429 with Retry-After", async () => {
    const { api } = setup();
    await api.POST(post(VOTE));
    await api.POST(post(VOTE));
    const limited = await api.POST(post(VOTE));
    expect(limited.status).toBe(429);
    expect(limited.headers.get("Retry-After")).toBeTruthy();
  });
});
