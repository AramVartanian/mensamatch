import { describe, expect, test } from "vitest";
import { dishShareUrl, pickSharePayload, pickShareText, wrapLines } from "../src/lib/share";
import { MESSAGES } from "../src/lib/i18n";
import type { Meal } from "../src/lib/menu";

const meal = (name: string, location: string, price: number): Meal => ({
  encoded_meal_code: name,
  availability_date: "2026-12-18",
  name,
  location,
  campus: "Hönggerberg",
  university: "ETH",
  price_student: price,
  dietary: [],
  availability: "11:00 - 13:30",
  allergens: [],
});

describe("pickShareText", () => {
  test("asks friends to vote: numbered options, a reply hint, then the link", () => {
    const text = pickShareText({
      picks: [meal("Tofu Cashew Bowl", "Rice Up!", 9.9), { ...meal("Protein Buffet", "FUSION meal", 2.5), price_unit: "100g" }],
      dateLabel: "Friday, 18 December",
      role: "student",
      url: "https://mensamatch.vercel.app/?day=2026-12-18",
      t: MESSAGES.en,
    });
    expect(text).toBe(
      "Mensa on Friday, 18 December? Which one:\n" +
        "1. Tofu Cashew Bowl, Rice Up! (Hönggerberg), CHF 9.90\n" +
        "2. Protein Buffet, FUSION meal (Hönggerberg), CHF 2.50 per 100 g\n" +
        "Reply with a number.\n\n" +
        "All menus on MensaMatch: https://mensamatch.vercel.app/?day=2026-12-18",
    );
  });

  test("leaves out a price the mensa does not list", () => {
    const text = pickShareText({ picks: [{ ...meal("Salad", "Octavo", 0), price_student: undefined }], dateLabel: "Monday", role: "student", url: "u", t: MESSAGES.en });
    expect(text).toContain("Salad, Octavo (Hönggerberg)\n\n");
  });

  test("the share sheet gets the link on its own, so apps show it as a link and not as a picture", () => {
    const payload = pickSharePayload({ picks: [meal("Salad", "Octavo", 7)], dateLabel: "Monday", role: "student", url: "https://mensamatch.vercel.app/?day=2026-12-21", t: MESSAGES.en });
    expect(payload.url).toBe("https://mensamatch.vercel.app/?day=2026-12-21");
    expect(payload.text).toBe("Mensa on Monday? I\u2019m thinking:\nSalad, Octavo (Hönggerberg), CHF 7.00");
    expect(payload.text).not.toContain("http");
    expect(payload.title).toBe(MESSAGES.en.shareTitle);
  });
});

describe("sharing one dish", () => {
  test("a single dish suggests where and when to eat, with the link to that dish at the end", () => {
    const text = pickShareText({ picks: [meal("Salad", "Octavo", 7)], dateLabel: "Monday, 21 December", role: "student", url: "https://mensamatch.vercel.app/?day=2026-12-21&dish=Salad", t: MESSAGES.en, kind: "dish" });
    expect(text).toBe("Let\u2019s eat at Octavo (Hönggerberg) on Monday, 21 December?\nI\u2019d get: Salad, CHF 7.00\n\nThis is the menu: https://mensamatch.vercel.app/?day=2026-12-21&dish=Salad");
  });

  test("reads naturally in German too", () => {
    const text = pickShareText({ picks: [meal("Salat", "Octavo", 7)], dateLabel: "Montag, 21. Dezember", role: "student", url: "u", t: MESSAGES.de, kind: "dish" });
    expect(text).toBe("Essen wir am Montag, 21. Dezember im Octavo (Hönggerberg)?\nIch nehme: Salat, CHF 7.00\n\nHier ist das Menü: u");
  });

  test("the link opens the day and the dish", () => {
    expect(dishShareUrl("https://mensamatch.vercel.app/en", "2026-12-21", "MP H/76 14")).toBe("https://mensamatch.vercel.app/en?day=2026-12-21&dish=MP+H%2F76+14");
  });
});

describe("wrapLines", () => {
  const byChars = (text: string) => text.length * 10;

  test("breaks between words so no line is wider than the space", () => {
    expect(wrapLines("Tofu Cashew Bowl with rice", 120, byChars, 3)).toEqual(["Tofu Cashew", "Bowl with", "rice"]);
  });

  test("ends the last allowed line with an ellipsis when the text is longer", () => {
    expect(wrapLines("one two three four five six", 90, byChars, 2)).toEqual(["one two", "three…"]);
  });

  test("cuts a single word that is wider than the line", () => {
    expect(wrapLines("Gemüsebouquetplatte", 100, byChars, 1)).toEqual(["Gemüsebou…"]);
  });
});
