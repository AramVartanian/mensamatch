import { describe, expect, it } from "vitest";
import { favouriteKey, favouritesOn, readFavouriteList, readFavourites, toggleFavourite } from "../src/lib/favourites";
import { MESSAGES } from "../src/lib/i18n";
import { DEFAULT_REMINDER, parseReminderSetting, planReminders } from "../src/lib/lunchReminder";
import type { Meal, MenuResponse } from "../src/lib/menu";
import { readSavedMenu, saveMenu } from "../src/lib/savedMenus";

/** A Storage that lives only in the test. */
function memoryStorage(): Storage {
  const items = new Map<string, string>();
  const store = {
    get length() {
      return items.size;
    },
    clear: () => items.clear(),
    getItem: (key: string) => items.get(key) ?? null,
    key: (index: number) => [...items.keys()][index] ?? null,
    removeItem: (key: string) => void items.delete(key),
    setItem: (key: string, value: string) => void items.set(key, value),
  };
  // Object.keys on a real Storage lists the saved keys; the test copy does the same.
  return new Proxy(store, { ownKeys: () => [...items.keys()], getOwnPropertyDescriptor: () => ({ enumerable: true, configurable: true }) }) as Storage;
}

const meal = (name: string, location: string, code = `${location}-${name}`): Meal =>
  ({ encoded_meal_code: code, availability_date: "2026-12-22", name, location, campus: "Zentrum", university: "ETH", price_student: 7, dietary: [] }) as unknown as Meal;
const menu = (meals: Meal[], eth = true): MenuResponse => ({ date: "2026-12-22", meals, sources: { eth, uzh: false }, closed: [] }) as MenuResponse;

describe("saved menus", () => {
  it("gives back a saved menu with the time it was loaded", () => {
    const store = memoryStorage();
    saveMenu("2026-12-22", menu([meal("Ramen", "Archimedes")]), 1000, store);

    expect(readSavedMenu("2026-12-22", store)).toMatchObject({ savedAt: 1000, data: { meals: [{ name: "Ramen" }] } });
  });

  it("does not keep an answer without ETH's menus", () => {
    const store = memoryStorage();
    saveMenu("2026-12-22", menu([], false), 1000, store);

    expect(readSavedMenu("2026-12-22", store)).toBeNull();
  });

  it("forgets days more than a week in the past", () => {
    const store = memoryStorage();
    saveMenu("2026-12-01", menu([meal("Old", "Archimedes")]), Date.parse("2026-12-01T10:00:00Z"), store);
    saveMenu("2026-12-22", menu([meal("New", "Archimedes")]), Date.parse("2026-12-22T10:00:00Z"), store);

    expect(readSavedMenu("2026-12-01", store)).toBeNull();
    expect(readSavedMenu("2026-12-22", store)).not.toBeNull();
  });

  it("keeps this week when someone looks at a day in January", () => {
    const store = memoryStorage();
    const now = Date.parse("2026-12-24T10:00:00Z");
    saveMenu("2026-12-24", menu([meal("Ramen", "Archimedes")]), now, store);
    saveMenu("2027-01-04", menu([meal("Curry", "Archimedes")]), now, store);

    expect(readSavedMenu("2026-12-24", store)).not.toBeNull();
  });

  it("treats damaged data as no saved menu", () => {
    const store = memoryStorage();
    store.setItem("mensamatch:menu:2026-12-22", "{not json");

    expect(readSavedMenu("2026-12-22", store)).toBeNull();
  });
});

describe("favourites", () => {
  it("knows a dish by name and mensa, so it is the same favourite next week", () => {
    expect(favouriteKey(meal("Tofu Cashew Bowl", "Rice Up!", "A"))).toBe(favouriteKey(meal("Tofu Cashew Bowl", "Rice Up!", "B")));
    expect(favouriteKey(meal("Tofu Cashew Bowl", "Rice Up!"))).not.toBe(favouriteKey(meal("Tofu Cashew Bowl", "Polyterrasse")));
  });

  it("adds a dish once and removes it on the second tap", () => {
    const store = memoryStorage();
    const ramen = meal("Ramen", "Archimedes");

    toggleFavourite(ramen, store);
    expect(readFavourites(store).has(favouriteKey(ramen))).toBe(true);
    toggleFavourite(ramen, store);
    expect(readFavourites(store).has(favouriteKey(ramen))).toBe(false);
  });

  it("lists favourites with the names to show, oldest first", () => {
    const store = memoryStorage();
    toggleFavourite(meal("TOFU CASHEW BOWL", "Rice Up!"), store);
    toggleFavourite(meal("Ramen", "Mendokoro"), store);

    expect(readFavouriteList(store)).toEqual([
      { name: "Tofu Cashew Bowl", location: "Rice Up!" },
      { name: "Ramen", location: "Mendokoro" },
    ]);
  });

  it("still knows favourites saved by the first version, which kept only lower-case keys", () => {
    const store = memoryStorage();
    store.setItem("mensamatch:favourites", JSON.stringify(["tofu cashew bowl@rice up!", "älplermagronen@mensa polyterrasse - abendessen"]));

    expect(readFavouriteList(store)).toEqual([
      { name: "Tofu Cashew Bowl", location: "Rice Up!" },
      { name: "Älplermagronen", location: "Mensa Polyterrasse - Abendessen" },
    ]);
    expect(readFavourites(store).has(favouriteKey(meal("Tofu Cashew Bowl", "Rice Up!")))).toBe(true);
  });

  it("removes an old favourite and keeps the others", () => {
    const store = memoryStorage();
    store.setItem("mensamatch:favourites", JSON.stringify(["ramen@mendokoro", "curry@archimedes"]));
    toggleFavourite(meal("Ramen", "Mendokoro"), store);

    expect(readFavouriteList(store)).toEqual([{ name: "Curry", location: "Archimedes" }]);
  });

  it("skips damaged entries", () => {
    const store = memoryStorage();
    store.setItem("mensamatch:favourites", JSON.stringify([null, 3, "no place", { name: "Ramen" }, { name: "Curry", location: "Archimedes" }]));

    expect(readFavouriteList(store)).toEqual([{ name: "Curry", location: "Archimedes" }]);
  });

  it("finds the favourites on a day's menu", () => {
    const ramen = meal("Ramen", "Archimedes");
    const favourites = new Set([favouriteKey(ramen)]);

    expect(favouritesOn([meal("Curry", "Archimedes"), ramen], favourites)).toEqual([ramen]);
  });
});

describe("the lunch reminder", () => {
  const on = { isOn: true, minutes: 11 * 60 + 30 };

  it("is planned for the weekdays of the coming week only", () => {
    // Tuesday 22 December 2026, 9:00
    const dates = planReminders(on, "2026-12-22", 9 * 60, {}, MESSAGES.en).map((reminder) => reminder.date);

    expect(dates).toEqual(["2026-12-22", "2026-12-23", "2026-12-24", "2026-12-25", "2026-12-28"]);
  });

  it("skips today once the time has passed", () => {
    const dates = planReminders(on, "2026-12-22", 12 * 60, {}, MESSAGES.en).map((reminder) => reminder.date);

    expect(dates[0]).toBe("2026-12-23");
  });

  it("names a favourite that is on, and counts the others", () => {
    const [one, two] = planReminders(on, "2026-12-22", 9 * 60, { "2026-12-22": [meal("Ramen", "Archimedes")], "2026-12-23": [meal("Ramen", "Archimedes"), meal("Curry", "Archimedes")] }, MESSAGES.en);

    expect(one.body).toBe("Ramen, Archimedes is on today.");
    expect(two.body).toBe("Ramen, Archimedes is on today, and 1 more of your favourites.");
  });

  it("says the menu is up on days without a known favourite", () => {
    expect(planReminders(on, "2026-12-22", 9 * 60, {}, MESSAGES.de)[0].body).toBe(MESSAGES.de.reminderBody);
  });

  it("plans nothing on a day every mensa is closed", () => {
    const dates = planReminders(on, "2026-12-22", 9 * 60, {}, MESSAGES.en, new Set(["2026-12-22"])).map((reminder) => reminder.date);

    expect(dates).toEqual(["2026-12-23", "2026-12-24", "2026-12-25", "2026-12-28"]);
  });

  it("plans nothing when switched off", () => {
    expect(planReminders(DEFAULT_REMINDER, "2026-12-22", 9 * 60, {}, MESSAGES.en)).toEqual([]);
  });

  it("reads only the times it offers, and nothing else from storage", () => {
    expect(parseReminderSetting('{"isOn":true,"minutes":720}')).toEqual({ isOn: true, minutes: 720 });
    expect(parseReminderSetting('{"isOn":"yes","minutes":3}')).toEqual(DEFAULT_REMINDER);
    expect(parseReminderSetting("{broken")).toEqual(DEFAULT_REMINDER);
  });
});
