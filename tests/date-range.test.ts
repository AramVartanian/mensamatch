import { describe, expect, it } from "vitest";
import { isDateInRange } from "../server/date-range";

describe("isDateInRange", () => {
  const today = "2026-12-21";

  it("accepts days from a week back to three weeks ahead", () => {
    expect(isDateInRange("2026-12-21", today)).toBe(true);
    expect(isDateInRange("2026-12-14", today)).toBe(true);
    expect(isDateInRange("2027-01-11", today)).toBe(true);
  });

  it("rejects days outside that window", () => {
    expect(isDateInRange("2026-12-13", today)).toBe(false);
    expect(isDateInRange("2027-01-12", today)).toBe(false);
    expect(isDateInRange("1999-01-01", today)).toBe(false);
  });

  it("rejects days that do not exist", () => {
    expect(isDateInRange("2027-02-31", today)).toBe(false);
    expect(isDateInRange("2026-13-01", today)).toBe(false);
  });
});
