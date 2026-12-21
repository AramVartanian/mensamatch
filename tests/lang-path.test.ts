import { describe, expect, it } from "vitest";
import { DEFAULT_LANG, langPath, splitLangPath } from "../src/lib/langPath";

describe("langPath", () => {
  it("puts the language in front of every page", () => {
    expect(langPath("en", "/")).toBe("/en");
    expect(langPath("de", "/")).toBe("/de");
    expect(langPath("de", "/how-it-works")).toBe("/de/how-it-works");
    expect(langPath("en", "/#menus")).toBe("/en#menus");
    expect(langPath("en", "/?day=2026-12-22")).toBe("/en?day=2026-12-22");
  });
});

describe("splitLangPath", () => {
  it("reads the language and the page from the address", () => {
    expect(splitLangPath("/en")).toEqual({ lang: "en", rest: "/" });
    expect(splitLangPath("/de/")).toEqual({ lang: "de", rest: "/" });
    expect(splitLangPath("/de/how-it-works")).toEqual({ lang: "de", rest: "/how-it-works" });
  });

  it("finds no language in an address without one", () => {
    expect(splitLangPath("/")).toEqual({ lang: null, rest: "/" });
    expect(splitLangPath("/how-it-works")).toEqual({ lang: null, rest: "/how-it-works" });
    expect(splitLangPath("/fr/x")).toEqual({ lang: null, rest: "/fr/x" });
  });

  it("defaults to English", () => {
    expect(DEFAULT_LANG).toBe("en");
  });
});
