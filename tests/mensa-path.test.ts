import { describe, expect, it } from "vitest";
import { mensaPath } from "@/lib/mensas";

describe("mensaPath", () => {
  it("links to the mensa page without a day when none is chosen", () => {
    expect(mensaPath("polyterrasse")).toBe("/mensa/polyterrasse");
  });

  it("keeps the day the menu page shows, so the mensa page opens on the same day", () => {
    expect(mensaPath("polyterrasse", "2027-01-08")).toBe("/mensa/polyterrasse?day=2027-01-08");
  });

  it("ignores anything that is not a date", () => {
    expect(mensaPath("polyterrasse", "next-friday")).toBe("/mensa/polyterrasse");
    expect(mensaPath("polyterrasse", null)).toBe("/mensa/polyterrasse");
  });
});
