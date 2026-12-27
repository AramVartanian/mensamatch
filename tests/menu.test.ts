import { MESSAGES } from "../src/lib/i18n";
import { describe, expect, test } from "vitest";
import {
  NO_FILTERS,
  allergenList,
  allergensOf,
  addDays,
  campusesOf,
  countActiveFilters,
  counterName,
  dayOfMonth,
  dishTitle,
  filterGroups,
  formatPrice,
  groupByMensa,
  isIsoDate,
  isWeekend,
  longDate,
  matchesFilters,
  mensaAnchor,
  mensaName,
  mealSchema,
  nextWeekday,
  startDay,
  closedOn,
  parseMenu,
  parseServingWindow,
  priceFor,
  servingHours,
  servingLabel,
  servingState,
  sideDishes,
  weekOf,
  weekdayShort,
  zurichNow,
  type Meal,
} from "../src/lib/menu";

const meal = (over: Partial<Meal> = {}): Meal => ({
  encoded_meal_code: "code",
  availability_date: "2026-12-18",
  name: "Spaghetti Bolo",
  location: "Mensa Polyterrasse",
  campus: "Zentrum",
  university: "ETH",
  price_student: 7,
  price_staff: 11.5,
  price_extern: 14.5,
  dietary: [],
  availability: "11:15 - 14:00",
  allergens: [],
  ...over,
});

describe("prices", () => {
  test("priceFor returns the price of the visitor's role", () => {
    expect([priceFor(meal(), "student"), priceFor(meal(), "staff"), priceFor(meal(), "extern")]).toEqual([7, 11.5, 14.5]);
  });

  test("formatPrice always shows two decimals and nothing for an unknown price", () => {
    expect(formatPrice(7)).toBe("7.00");
    expect(formatPrice(3.2)).toBe("3.20");
    expect(formatPrice(undefined)).toBe("");
  });
});

describe("matchesFilters", () => {
  test("lets everything through without filters", () => {
    expect(matchesFilters(meal(), NO_FILTERS, "student")).toBe(true);
  });

  test("a dish sold per 100 g never passes a budget, since its plate price is unknown", () => {
    const buffet = meal({ price_student: 3.2, price_unit: "100g" });
    expect(matchesFilters(buffet, NO_FILTERS, "student")).toBe(true);
    expect(matchesFilters(buffet, { ...NO_FILTERS, maxPrice: 10 }, "student")).toBe(false);
  });

  test("vegetarian includes vegan dishes, vegan does not include vegetarian ones", () => {
    const veggie = meal({ dietary: ["vegetarian"] });
    const vegan = meal({ dietary: ["vegan"] });

    expect(matchesFilters(vegan, { ...NO_FILTERS, diet: "vegetarian" }, "student")).toBe(true);
    expect(matchesFilters(veggie, { ...NO_FILTERS, diet: "vegetarian" }, "student")).toBe(true);
    expect(matchesFilters(veggie, { ...NO_FILTERS, diet: "vegan" }, "student")).toBe(false);
    expect(matchesFilters(meal(), { ...NO_FILTERS, diet: "vegetarian" }, "student")).toBe(false);
  });

  test("keeps only the chosen campuses", () => {
    const filters = { ...NO_FILTERS, campuses: ["Hönggerberg", "Oerlikon"] };

    expect(matchesFilters(meal({ campus: "Oerlikon" }), filters, "student")).toBe(true);
    expect(matchesFilters(meal({ campus: "Zentrum" }), filters, "student")).toBe(false);
  });

  test("the price ceiling uses the price the visitor pays and drops dishes without a price", () => {
    const filters = { ...NO_FILTERS, maxPrice: 10 };

    expect(matchesFilters(meal(), filters, "student")).toBe(true);
    expect(matchesFilters(meal(), filters, "staff")).toBe(false);
    expect(matchesFilters(meal({ price_student: 10 }), filters, "student")).toBe(true);
    expect(matchesFilters(meal({ price_student: undefined }), filters, "student")).toBe(false);
  });

  test("leaves out dishes that contain a ticked allergen", () => {
    const filters = { ...NO_FILTERS, without: ["Soja", "Sesam"] };

    expect(matchesFilters(meal({ allergens: ["Gluten", "Soja"] }), filters, "student")).toBe(false);
    expect(matchesFilters(meal({ allergens: ["Sesam"] }), filters, "student")).toBe(false);
    expect(matchesFilters(meal({ allergens: ["Gluten", "Milch"] }), filters, "student")).toBe(true);
  });

  test("keeps dishes the mensa lists no allergens for, since nothing says they contain one", () => {
    expect(matchesFilters(meal({ allergens: [] }), { ...NO_FILTERS, without: ["Soja"] }, "student")).toBe(true);
  });

  test("allergensOf lists each allergen of the day once, in alphabetical order", () => {
    const meals = [meal({ allergens: ["Soja", "Erdnüsse"] }), meal({ allergens: ["Sellerie", "Soja"] }), meal({ allergens: [] })];

    expect(allergensOf(meals)).toEqual(["Erdnüsse", "Sellerie", "Soja"]);
    expect(allergensOf([])).toEqual([]);
  });

  test("countActiveFilters counts each choice once", () => {
    expect(countActiveFilters(NO_FILTERS)).toBe(0);
    expect(countActiveFilters({ diet: "vegan", campuses: ["Zentrum", "Irchel"], maxPrice: 12, without: ["Soja"] })).toBe(5);
  });
});

describe("dish text", () => {
  test("sideDishes turns the mensa's pipes into commas", () => {
    expect(sideDishes("Linsenbolognese | Vegane Reibkäse |  Salat ")).toBe("Linsenbolognese, Vegane Reibkäse, Salat");
    expect(sideDishes(undefined)).toBe("");
  });

  test("dishTitle joins piped names and calms names written in capitals", () => {
    expect(dishTitle("Currywurst | Pommes Frites")).toBe("Currywurst, Pommes Frites");
    expect(dishTitle("INDISCHES GEMÜSE CURRY")).toBe("Indisches Gemüse Curry");
    expect(dishTitle("BULGOGI")).toBe("Bulgogi");
    expect(dishTitle("ÄLPLER-MAGRONEN (VEGI)")).toBe("Älpler-Magronen (Vegi)");
  });

  test("mensaName and mensaAnchor make a readable name and a link-safe id", () => {
    expect(mensaName("Mensa Polyterrasse - Abendessen")).toBe("Mensa Polyterrasse, dinner");
    expect(mensaName("food&lab")).toBe("food&lab");
    expect(mensaAnchor("Mensa Polyterrasse - Abendessen")).toBe("mensa-mensa-polyterrasse-abendessen");
    expect(mensaAnchor("Rice Up!")).toBe("mensa-rice-up");
    expect(mensaAnchor("Zentrum für Zahnmedizin")).toBe("mensa-zentrum-fur-zahnmedizin");
  });

  test("dishTitle leaves normal names and short abbreviations alone", () => {
    expect(dishTitle("Hong Kong Rice")).toBe("Hong Kong Rice");
    expect(dishTitle("BBQ")).toBe("BBQ");
  });
});

describe("groupByMensa", () => {
  const meals = [
    meal({ encoded_meal_code: "a", location: "Octavo", campus: "Oerlikon" }),
    meal({ encoded_meal_code: "b", location: "Clausiusbar", campus: "Zentrum" }),
    meal({ encoded_meal_code: "c", location: "Mensa Polyterrasse", campus: "Zentrum" }),
    meal({ encoded_meal_code: "d", location: "Mensa Polyterrasse", campus: "Zentrum" }),
    meal({ encoded_meal_code: "e", location: "food market", campus: "Hönggerberg" }),
    meal({ encoded_meal_code: "f", location: "Platte", campus: "Other", university: "UZH" }),
    meal({ encoded_meal_code: "g", location: "Untere Mensa", campus: "Irchel", university: "UZH" }),
  ];

  test("orders campuses Zentrum, Hönggerberg, Irchel, Oerlikon, then the rest, biggest mensa first", () => {
    const groups = groupByMensa(meals);

    expect(groups.map((g) => g.location)).toEqual(["Mensa Polyterrasse", "Clausiusbar", "food market", "Untere Mensa", "Octavo", "Platte"]);
    expect(groups[0].meals.map((m) => m.encoded_meal_code)).toEqual(["c", "d"]);
    expect(campusesOf(groups)).toEqual(["Zentrum", "Hönggerberg", "Irchel", "Oerlikon", "Other"]);
  });

  test("filterGroups keeps the order and drops mensas left empty", () => {
    const groups = filterGroups(groupByMensa(meals), (m) => m.campus !== "Zentrum" || m.encoded_meal_code === "b");

    expect(groups.map((g) => g.location)).toEqual(["Clausiusbar", "food market", "Untere Mensa", "Octavo", "Platte"]);
  });

  test("does not change the list it was given", () => {
    const before = JSON.stringify(meals);

    groupByMensa(meals);

    expect(JSON.stringify(meals)).toBe(before);
  });
});

describe("days", () => {
  test("isIsoDate accepts real dates only", () => {
    expect(isIsoDate("2026-12-18")).toBe(true);
    expect(isIsoDate("2026-13-45")).toBe(false);
    expect(isIsoDate("18.12.2026")).toBe(false);
    expect(isIsoDate(null)).toBe(false);
  });

  test("weekOf returns Monday to Sunday, across a month and a year end", () => {
    expect(weekOf("2026-12-18")).toEqual(["2026-12-14", "2026-12-15", "2026-12-16", "2026-12-17", "2026-12-18", "2026-12-19", "2026-12-20"]);
    expect(weekOf("2026-12-20")[0]).toBe("2026-12-14");
    expect(weekOf("2027-01-01")).toEqual(["2026-12-28", "2026-12-29", "2026-12-30", "2026-12-31", "2027-01-01", "2027-01-02", "2027-01-03"]);
  });

  test("addDays crosses the clock change without skipping a day", () => {
    expect(addDays("2026-03-28", 1)).toBe("2026-03-29");
    expect(addDays("2026-03-29", 1)).toBe("2026-03-30");
    expect(addDays("2026-12-14", -7)).toBe("2026-12-07");
  });

  test("startDay is today until the evening, then the next weekday", () => {
    expect(startDay({ date: "2026-12-17", minutes: 12 * 60 })).toBe("2026-12-17");
    expect(startDay({ date: "2026-12-17", minutes: 21 * 60 })).toBe("2026-12-18");
    expect(startDay({ date: "2026-12-18", minutes: 21 * 60 })).toBe("2026-12-21");
    expect(startDay({ date: "2026-12-19", minutes: 9 * 60 })).toBe("2026-12-21");
  });

  test("nextWeekday skips the weekend", () => {
    expect(nextWeekday("2026-12-17")).toBe("2026-12-18");
    expect(nextWeekday("2026-12-18")).toBe("2026-12-21");
    expect(nextWeekday("2026-12-20")).toBe("2026-12-21");
    expect(isWeekend("2026-12-19")).toBe(true);
    expect(isWeekend("2026-12-18")).toBe(false);
  });

  test("labels read like a calendar", () => {
    expect(weekdayShort("2026-12-18")).toBe("Fri");
    expect(dayOfMonth("2026-12-18")).toBe(18);
    expect(longDate("2026-12-18")).toBe("Friday, 18 December");
    expect(longDate("2026-12-18", "de-CH")).toBe("Freitag, 18. Dezember");
    expect(weekdayShort("2026-12-18", "de-CH")).toBe("Fr");
  });

  test("zurichNow gives the Zurich day and minute, also when UTC is still on the day before", () => {
    expect(zurichNow(new Date("2026-12-17T23:30:00Z"))).toEqual({ date: "2026-12-18", minutes: 30 });
    expect(zurichNow(new Date("2026-07-01T10:05:00Z"))).toEqual({ date: "2026-07-01", minutes: 12 * 60 + 5 });
  });
});

describe("serving times", () => {
  test("parseServingWindow reads the mensa's time span", () => {
    expect(parseServingWindow("11:15 - 14:00")).toEqual({ start: 675, end: 840 });
    expect(parseServingWindow(" 7:30-10:00 ")).toEqual({ start: 450, end: 600 });
  });

  test.each(["", "lunch", "14:00 - 11:00", "11:00 - 25:00"])("parseServingWindow rejects %j", (text) => {
    expect(parseServingWindow(text)).toBeNull();
  });

  test("servingState follows the clock", () => {
    const window = { start: 675, end: 840 };

    expect(servingState(window, 600)).toBe("later");
    expect(servingState(window, 675)).toBe("open");
    expect(servingState(window, 809)).toBe("open");
    expect(servingState(window, 810)).toBe("closing");
    expect(servingState(window, 840)).toBe("over");
  });

  test("servingLabel says what matters now on today's menu", () => {
    expect(servingLabel("11:15 - 14:00", true, 600)).toEqual({ text: "Opens 11:15", state: "later" });
    expect(servingLabel("11:15 - 14:00", true, 700, MESSAGES.de)).toEqual({ text: "Schliesst 14:00", state: "open" });
    expect(servingLabel("11:15 - 14:00", true, 700)).toEqual({ text: "Closes 14:00", state: "open" });
    expect(servingLabel("11:15 - 14:00", true, 825)).toEqual({ text: "Closes in 15 min", state: "closing" });
    expect(servingLabel("11:15 - 14:00", true, 900)).toEqual({ text: "Closed since 14:00", state: "over" });
  });

  test("servingLabel shows plain hours on other days and passes odd text through", () => {
    expect(servingLabel("11:15 - 14:00", false, 700)).toEqual({ text: "11:15 to 14:00", state: "plain" });
    expect(servingLabel("all day", true, 700)).toEqual({ text: "all day", state: "plain" });
    expect(servingHours({ start: 450, end: 600 })).toBe("07:30 to 10:00");
  });
});

describe("menu schemas", () => {
  const raw = { encoded_meal_code: "x", availability_date: "2026-12-18", name: "Rice", location: "Octavo", campus: "Oerlikon", university: "ETH" };

  test("fill in empty lists for a dish that lacks them", () => {
    expect(mealSchema.parse(raw)).toMatchObject({ dietary: [], allergens: [], availability: "" });
  });

  test("parseMenu leaves out a malformed dish and keeps the rest", () => {
    const menu = parseMenu({ date: "2026-12-18", meals: [raw, { ...raw, name: "" }, "junk"], sources: { eth: true, uzh: false } });

    expect(menu.meals.map((m) => m.name)).toEqual(["Rice"]);
    expect(menu.sources).toEqual({ eth: true, uzh: false });
    expect(menu.closed).toEqual([]);
  });

  test("parseMenu reads the mensas with no menu and drops entries it cannot read", () => {
    const menu = parseMenu({
      date: "2026-12-21",
      meals: [raw],
      sources: { eth: true, uzh: false },
      closed: [{ name: "Archimedes", campus: "Zentrum" }, { name: "" }, "junk"],
    });

    expect(menu.closed).toEqual([{ name: "Archimedes", campus: "Zentrum", hours: "", dinnerHours: "" }]);
  });

  test("closedOn keeps every closed mensa without a campus filter, and only the chosen campuses with one", () => {
    const closed = [
      { name: "Archimedes", campus: "Zentrum", hours: "", dinnerHours: "" },
      { name: "Mendokoro", campus: "Hönggerberg", hours: "", dinnerHours: "" },
    ];

    expect(closedOn(closed, [])).toEqual(closed);
    expect(closedOn(closed, ["Hönggerberg"])).toEqual([{ name: "Mendokoro", campus: "Hönggerberg", hours: "", dinnerHours: "" }]);
  });

  test("parseMenu throws when the answer as a whole is not a menu", () => {
    expect(() => parseMenu({ date: "2026-12-18", meals: [raw] })).toThrow();
    expect(() => parseMenu("<html>")).toThrow();
  });
});

describe("what a dish row shows", () => {
  test("allergenList sorts a dish's allergens alphabetically without changing the dish", () => {
    const dish = meal({ allergens: ["Soja", "Gluten", "Ei", "Sesam", "Fisch"] });

    expect(allergenList(dish.allergens, "de")).toEqual(["Ei", "Fisch", "Gluten", "Sesam", "Soja"]);
    expect(dish.allergens).toEqual(["Soja", "Gluten", "Ei", "Sesam", "Fisch"]);
  });

  test("allergenList keeps a two-word allergen together so the commas between allergens stay readable", () => {
    expect(allergenList(["Sellerie", "Milch, Laktose"], "de")).toEqual(["Milch/Laktose", "Sellerie"]);
  });

  test("allergenList speaks English, sorts by the English names and keeps a word it does not know", () => {
    expect(allergenList(["Schalenfrüchte", "Ei", "Milch, Laktose", "Neues Allergen"], "en")).toEqual(["Egg", "Milk/Lactose", "Neues Allergen", "Tree nuts"]);
  });

  test("allergenList drops blanks and repeats", () => {
    expect(allergenList(["Soja", " ", "Soja"], "de")).toEqual(["Soja"]);
    expect(allergenList([], "de")).toEqual([]);
  });

  test("counterName writes the counter in capitals, the way ETH signs it", () => {
    expect(counterName("STREET", "Tori Ramen")).toBe("STREET");
    expect(counterName("  wok street ", "SENTOSA")).toBe("WOK STREET");
    expect(counterName("green daily", "Rotes Thai Curry")).toBe("GREEN DAILY");
  });

  test("counterName is empty when the mensa gives none or only repeats the dish name", () => {
    expect(counterName(undefined, "Tori Ramen")).toBe("");
    expect(counterName("  ", "Tori Ramen")).toBe("");
    expect(counterName("Rice Up! Bowl", "Rice Up! Bowl")).toBe("");
    expect(counterName(" Tofu Cashew Bowl", "Tofu Cashew Bowl")).toBe("");
  });
});
