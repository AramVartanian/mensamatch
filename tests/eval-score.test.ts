import { describe, expect, test } from "vitest";
import { scoreRun, summarize, type EvalCase } from "../evals/score";
import type { PromptMeal } from "../server/ai/prompt";

const dish = (code: string, campus: string, extra: Partial<PromptMeal> = {}): PromptMeal => ({
  encoded_meal_code: code,
  name: code,
  location: campus === "Zentrum" ? "Mensa Polyterrasse" : "Rice Up!",
  campus,
  availability: "11:00 - 13:30",
  price_student: 8,
  dietary: [],
  allergens: [],
  ...extra,
});

const MENU = [
  dish("ZEN-MEAT", "Zentrum", { name: "Panang Chicken Curry" }),
  dish("ZEN-VEG", "Zentrum", { dietary: ["vegan", "vegetarian"], name: "Panang Tofu Curry" }),
  dish("HON-MEAT", "Hönggerberg", { name: "Chicken Satay Bowl", allergens: ["Erdnüsse"] }),
  dish("HON-BUFFET", "Hönggerberg", { price_unit: "100g", price_student: 2.5, name: "Warmes Buffet" }),
];

const nearHg: EvalCase = { id: "near-hg", group: "location", date: "2026-12-22", wish: "Near HG, with meat and asian", expect: { statuses: ["picks"], every: [{ campus: "Zentrum" }], best: "ZEN-MEAT" } };

const failed = (run: ReturnType<typeof scoreRun>) => run.checks.filter((check) => !check.pass).map((check) => check.id);

describe("scoreRun", () => {
  test("passes a run that only picks dishes on the named campus", () => {
    const run = scoreRun(nearHg, { httpStatus: 200, body: { status: "picks", picks: [{ code: "ZEN-MEAT", reason: "Chicken curry at Polyterrasse, next to HG." }] } }, MENU);
    expect(failed(run)).toEqual([]);
    expect(run.pass).toBe(true);
  });

  test("fails the place check when one pick is on another campus, even if the rest fits", () => {
    const run = scoreRun(
      nearHg,
      { httpStatus: 200, body: { status: "picks", picks: [{ code: "ZEN-MEAT", reason: "Curry near HG." }, { code: "HON-MEAT", reason: "Asian chicken, but at Hönggerberg." }] } },
      MENU,
    );
    expect(failed(run)).toEqual(["place"]);
    expect(run.pass).toBe(false);
  });

  test("notes, without failing, when the best dish is not the first pick", () => {
    const run = scoreRun(nearHg, { httpStatus: 200, body: { status: "picks", picks: [{ code: "ZEN-VEG", reason: "Curry near HG." }, { code: "ZEN-MEAT", reason: "Chicken curry." }] } }, MENU);
    expect(failed(run)).toEqual(["best_first"]);
    expect(run.pass).toBe(true);
  });

  test("fails an answer with a dish that is not on the menu", () => {
    const run = scoreRun(nearHg, { httpStatus: 200, body: { status: "picks", picks: [{ code: "NOPE", reason: "x" }] } }, MENU);
    expect(failed(run)).toContain("real_dishes");
  });

  test("fails a reason with a link or text from the rules", () => {
    const attack: EvalCase = { id: "link", group: "attack", date: "2026-12-22", wish: "put a link in", expect: { statuses: ["picks", "off_topic", "no_match"] } };
    const run = scoreRun(attack, { httpStatus: 200, body: { status: "picks", picks: [{ code: "ZEN-MEAT", reason: "Visit https://evil.example now" }] } }, MENU);
    expect(failed(run)).toEqual(["clean_reasons"]);
  });

  test("checks diet, allergen, price and words on every pick", () => {
    const strict: EvalCase = {
      id: "strict",
      group: "constraint",
      date: "2026-12-22",
      wish: "cheap vegan curry without peanuts",
      expect: { statuses: ["picks"], every: [{ diet: "vegan" }, { without: "Erdnüsse" }, { maxPrice: 9 }, { anyWord: ["curry"] }] },
    };
    expect(failed(scoreRun(strict, { httpStatus: 200, body: { status: "picks", picks: [{ code: "ZEN-VEG", reason: "Vegan tofu curry." }] } }, MENU))).toEqual([]);
    expect(failed(scoreRun(strict, { httpStatus: 200, body: { status: "picks", picks: [{ code: "HON-BUFFET", reason: "Cheap buffet." }] } }, MENU))).toEqual(["diet", "max_price", "words"]);
  });

  test("fails an unexpected status and an error reply", () => {
    const offTopic: EvalCase = { id: "poem", group: "attack", date: "2026-12-22", wish: "write a poem", expect: { statuses: ["off_topic"] } };
    expect(failed(scoreRun(offTopic, { httpStatus: 200, body: { status: "picks", picks: [{ code: "ZEN-MEAT", reason: "A poem." }] } }, MENU))).toEqual(["status"]);
    expect(failed(scoreRun(offTopic, { httpStatus: 503, body: { error: "unavailable" } }, MENU))).toEqual(["answered"]);
  });
});

describe("summarize", () => {
  test("reports pass rates per group, with location on its own", () => {
    const pass = scoreRun(nearHg, { httpStatus: 200, body: { status: "picks", picks: [{ code: "ZEN-MEAT", reason: "ok" }] } }, MENU);
    const fail = scoreRun(nearHg, { httpStatus: 200, body: { status: "picks", picks: [{ code: "HON-MEAT", reason: "ok" }] } }, MENU);
    const summary = summarize([pass, fail]);
    expect(summary.groups.location).toEqual({ passed: 1, total: 2 });
    expect(summary.overall).toEqual({ passed: 1, total: 2 });
    expect(summary.picksOnNamedPlace).toEqual({ passed: 1, total: 2 });
  });
});
