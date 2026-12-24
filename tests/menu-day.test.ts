import { describe, expect, it } from "vitest";
import type { MenuResponse } from "../src/lib/menu";
import { askedDay, dayAfterClosed, isClosedDay } from "../src/lib/menuDay";
import { savedMenuTime } from "../src/lib/savedMenus";

const TODAY = "2026-12-24";
const menu = (dishes: number, eth = true): MenuResponse => ({ date: TODAY, meals: Array(dishes).fill({}), sources: { eth, uzh: false }, closed: [] }) as unknown as MenuResponse;

describe("the day in the address", () => {
  it("is shown while it can have a menu", () => {
    expect(askedDay("2026-12-28", TODAY)).toBe("2026-12-28");
  });

  it.each([["an old shared link", "2026-12-10"], ["a day far ahead", "2027-03-01"], ["not a date", "tomorrow"], ["a day that does not exist", "2026-12-32"], ["none", null]])("is ignored for %s", (_case, day) => {
    expect(askedDay(day, TODAY)).toBeNull();
  });
});

describe("moving on from a closed day", () => {
  it("goes to the next weekday", () => {
    expect(dayAfterClosed(menu(0), "2026-12-25", TODAY)).toBe("2026-12-28");
  });

  it("stays on a day with dishes", () => {
    expect(dayAfterClosed(menu(2), TODAY, TODAY)).toBeNull();
  });

  it("stays put when ETH did not answer, because that is no holiday", () => {
    expect(isClosedDay(menu(0, false))).toBe(false);
    expect(dayAfterClosed(menu(0, false), TODAY, TODAY)).toBeNull();
  });

  it("gives up two weeks after the opening day", () => {
    expect(dayAfterClosed(menu(0), "2027-01-07", TODAY)).toBeNull();
  });
});

describe("the time on a saved menu", () => {
  const saved = Date.parse("2026-12-21T08:12:00Z");

  it("is only the time on the same day", () => {
    expect(savedMenuTime(saved, "2026-12-21", "en-GB")).toBe("09:12");
  });

  it("names the day when it is from an earlier one", () => {
    expect(savedMenuTime(saved, TODAY, "en-GB")).toMatch(/Monday.*21 December.*09:12/);
  });
});
