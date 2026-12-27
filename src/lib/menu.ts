// Everything the menu page works out from the day's dishes: prices per role, filters, grouping by mensa,
// the week strip and whether a mensa is serving right now. Pure functions, no React.
import { z } from "zod";
import { MESSAGES, type Lang, type Messages } from "./i18n";
import { allergenName } from "./mensaWords";
import { nutritionSchema } from "./nutrition";
import { MENSA_FEATURES } from "../../server/eth-facilities";

export const placeSchema = z.object({
  features: z.array(z.enum(MENSA_FEATURES)).default([]),
  payments: z.array(z.string()).default([]),
  building: z.string().default(""),
  floor: z.string().default(""),
  address: z.string().default(""),
});
export type Place = z.infer<typeof placeSchema>;

export const PRICE_ROLES = ["student", "staff", "extern"] as const;
export type PriceRole = (typeof PRICE_ROLES)[number];
export const ROLE_LABELS: Record<PriceRole, string> = { student: "Student", staff: "Staff", extern: "Guest" };

export const DIETS = ["any", "vegetarian", "vegan"] as const;
export type Diet = (typeof DIETS)[number];
export const DIET_LABELS: Record<Diet, string> = { any: "Everything", vegetarian: "Vegetarian", vegan: "Vegan" };

/** Campuses in the order people think of them; anything else follows alphabetically. */
const CAMPUS_ORDER = ["Zentrum", "Hönggerberg", "Irchel", "Oerlikon"];

export const mealSchema = z.object({
  encoded_meal_code: z.string().min(1),
  availability_date: z.string(),
  name: z.string().min(1),
  location: z.string().min(1),
  campus: z.string().min(1),
  university: z.enum(["ETH", "UZH"]),
  price_student: z.number().optional(),
  price_staff: z.number().optional(),
  price_extern: z.number().optional(),
  /** "100g" when the mensa sells the dish by weight, so the price is per 100 g */
  price_unit: z.literal("100g").optional().catch(undefined),
  dietary: z.array(z.string()).default([]),
  description: z.string().optional(),
  availability: z.string().default(""),
  category: z.string().optional(),
  allergens: z.array(z.string()).default([]),
  image_url: z.string().optional(),
  // A malformed value drops only the nutrition, never the dish.
  nutrition: nutritionSchema.optional().catch(undefined),
  place: placeSchema.optional().catch(undefined),
});
export type Meal = z.infer<typeof mealSchema>;

const menuResponseSchema = z.object({
  date: z.string(),
  meals: z.array(z.unknown()),
  sources: z.object({ eth: z.boolean(), uzh: z.boolean() }),
  closed: z.array(z.unknown()).max(100).default([]),
});

const closedMensaSchema = z.object({
  name: z.string().min(1).max(80),
  campus: z.string().max(40),
  /** usual serving times, "11:15-14:00" */
  hours: z.string().max(20).default(""),
  dinnerHours: z.string().max(20).default(""),
  place: placeSchema.optional().catch(undefined),
});
/** A mensa that exists but serves nothing on the shown day. */
export type ClosedMensa = z.infer<typeof closedMensaSchema>;

export interface MenuResponse {
  date: string;
  meals: Meal[];
  sources: { eth: boolean; uzh: boolean };
  closed: ClosedMensa[];
}

/** Checks what the menu API sent. One malformed dish is left out; a malformed answer as a whole throws. */
export function parseMenu(raw: unknown): MenuResponse {
  const response = menuResponseSchema.parse(raw);
  const meals = response.meals.flatMap((meal) => {
    const parsed = mealSchema.safeParse(meal);
    return parsed.success ? [parsed.data] : [];
  });
  const closed = response.closed.flatMap((mensa) => {
    const parsed = closedMensaSchema.safeParse(mensa);
    return parsed.success ? [parsed.data] : [];
  });
  return { date: response.date, meals, sources: response.sources, closed };
}

/** The closed mensas that belong to the chosen campuses; all of them when no campus is chosen. */
export function closedOn(closed: readonly ClosedMensa[], campuses: readonly string[]): ClosedMensa[] {
  return closed.filter((mensa) => campuses.length === 0 || campuses.includes(mensa.campus));
}

export interface Filters {
  diet: Diet;
  /** empty means every campus */
  campuses: string[];
  /** null means any price */
  maxPrice: number | null;
  /** allergens to avoid, named as the mensa publishes them; dishes containing one are left out */
  without: string[];
}
export const NO_FILTERS: Filters = { diet: "any", campuses: [], maxPrice: null, without: [] };

export const countActiveFilters = (filters: Filters): number =>
  (filters.diet === "any" ? 0 : 1) + filters.campuses.length + (filters.maxPrice === null ? 0 : 1) + filters.without.length;

export function priceFor(meal: Meal, role: PriceRole): number | undefined {
  if (role === "student") return meal.price_student;
  return role === "staff" ? meal.price_staff : meal.price_extern;
}

export const formatPrice = (price: number | undefined): string => (typeof price === "number" ? price.toFixed(2) : "");

export const isVegan = (meal: Meal): boolean => meal.dietary.includes("vegan");
/** Vegan dishes count as vegetarian even when the mensa only tagged them vegan. */
export const isVegetarian = (meal: Meal): boolean => isVegan(meal) || meal.dietary.includes("vegetarian");

export function matchesFilters(meal: Meal, filters: Filters, role: PriceRole): boolean {
  if (filters.diet === "vegan" && !isVegan(meal)) return false;
  if (filters.diet === "vegetarian" && !isVegetarian(meal)) return false;
  if (filters.campuses.length > 0 && !filters.campuses.includes(meal.campus)) return false;
  // A dish with no allergens listed stays in: the mensa's data does not say it contains one.
  if (filters.without.some((allergen) => meal.allergens.includes(allergen))) return false;
  if (filters.maxPrice === null) return true;
  // Sold by weight: the plate's price is unknown, so it cannot promise to stay under a budget.
  if (isPer100g(meal)) return false;
  const price = priceFor(meal, role);
  return typeof price === "number" && price <= filters.maxPrice;
}

export const isPer100g = (meal: Pick<Meal, "price_unit">): boolean => meal.price_unit === "100g";

/** The mensas write side dishes as "Rice | Salad"; on the page they read better with commas. */
export const sideDishes = (description: string | undefined): string => (description ?? "").split("|").map((part) => part.trim()).filter(Boolean).join(", ");

/** "Currywurst | Pommes Frites" and "INDISCHES GEMÜSE CURRY" become readable titles. */
export function dishTitle(name: string): string {
  const joined = name.split("|").map((part) => part.trim()).filter(Boolean).join(", ");
  const letters = joined.replace(/[^\p{L}]/gu, "");
  const isShouting = letters.length > 3 && letters === letters.toLocaleUpperCase("de-CH");
  if (!isShouting) return joined;
  return joined.toLocaleLowerCase("de-CH").replace(/(^|[\s\-/(])(\p{L})/gu, (_match, before: string, letter: string) => before + letter.toLocaleUpperCase("de-CH"));
}

/** The evening service is listed as its own mensa, "Mensa Polyterrasse - Abendessen". */
export const mensaName = (location: string, dinner = "dinner"): string => location.replace(/\s*-\s*Abendessen$/i, `, ${dinner}`);

/** A stable id for linking to a mensa's section on the page. */
export const mensaAnchor = (location: string): string =>
  `mensa-${location.normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "")}`;

export interface MensaGroup {
  location: string;
  campus: string;
  university: Meal["university"];
  /** serving time as the mensa states it, "11:15 - 14:00" */
  availability: string;
  meals: Meal[];
}

const campusRank = (campus: string): number => {
  const index = CAMPUS_ORDER.indexOf(campus);
  return index === -1 ? CAMPUS_ORDER.length : index;
};

/** One group per mensa: campuses in a fixed order, the biggest mensa of each campus first. */
export function groupByMensa(meals: readonly Meal[]): MensaGroup[] {
  const groups = new Map<string, MensaGroup>();
  for (const meal of meals) {
    const group = groups.get(meal.location);
    if (group) groups.set(meal.location, { ...group, meals: [...group.meals, meal] });
    else groups.set(meal.location, { location: meal.location, campus: meal.campus, university: meal.university, availability: meal.availability, meals: [meal] });
  }
  return [...groups.values()].sort(
    (a, b) => campusRank(a.campus) - campusRank(b.campus) || a.campus.localeCompare(b.campus) || b.meals.length - a.meals.length || a.location.localeCompare(b.location),
  );
}

/** Keeps the order of the groups, drops dishes that do not pass and mensas left empty. */
export function filterGroups(groups: readonly MensaGroup[], keep: (meal: Meal) => boolean): MensaGroup[] {
  return groups.map((group) => ({ ...group, meals: group.meals.filter(keep) })).filter((group) => group.meals.length > 0);
}

export const campusesOf = (groups: readonly MensaGroup[]): string[] => [...new Set(groups.map((group) => group.campus))];

/** Every allergen the mensas list on these dishes, once each, in alphabetical order. */
export const allergensOf = (meals: readonly Meal[]): string[] =>
  [...new Set(meals.flatMap((meal) => meal.allergens))].sort((a, b) => a.localeCompare(b, "de"));

/** One dish's allergens for its row, in the visitor's language: alphabetical and once each. */
export const allergenList = (allergens: readonly string[], lang: Lang): string[] =>
  [...new Set(allergens.map((name) => allergenName(name, lang)).filter(Boolean))].sort((a, b) => a.localeCompare(b, lang));

/** The counter a dish is served at, in capitals the way ETH signs it. Empty when the mensa gives none or only repeats the dish name. */
export function counterName(category: string | undefined, dish: string): string {
  const label = dishTitle(category ?? "").toLocaleUpperCase("de-CH");
  return label === dishTitle(dish).toLocaleUpperCase("de-CH") ? "" : label;
}

// Days. Dates are "YYYY-MM-DD" strings in Zurich time; arithmetic runs at noon UTC so no time zone can shift the day.

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;
const toUtcNoon = (date: string): Date => new Date(`${date}T12:00:00Z`);

export const isIsoDate = (value: string | null | undefined): value is string => !!value && ISO_DATE.test(value) && !Number.isNaN(toUtcNoon(value).getTime());

export function addDays(date: string, days: number): string {
  const next = toUtcNoon(date);
  next.setUTCDate(next.getUTCDate() + days);
  return next.toISOString().slice(0, 10);
}

/** 0 is Monday, 6 is Sunday. */
export const weekdayIndex = (date: string): number => (toUtcNoon(date).getUTCDay() + 6) % 7;
export const isWeekend = (date: string): boolean => weekdayIndex(date) >= 5;

/** The seven days, Monday first, of the week the date is in. */
export function weekOf(date: string): string[] {
  const monday = addDays(date, -weekdayIndex(date));
  return Array.from({ length: 7 }, (_, offset) => addDays(monday, offset));
}

/** The next Monday to Friday after the date. */
export function nextWeekday(date: string): string {
  const next = addDays(date, 1);
  return isWeekend(next) ? nextWeekday(next) : next;
}

/** After this time (minutes after midnight in Zurich) even dinner is over, so tomorrow's menu is the useful one. */
const LAST_SERVING_ENDS = 20 * 60;

/** How far ahead the page looks for a day with a menu when the opening day has none. */
export const MAX_SKIP_DAYS = 14;

/** The day the page opens on: today while a mensa can still serve, otherwise the next weekday. */
export function startDay(now: { date: string; minutes: number }): string {
  if (!isWeekend(now.date) && now.minutes < LAST_SERVING_ENDS) return now.date;
  return nextWeekday(now.date);
}

const DAY_MINUTES = 24 * 60;

/** Seconds until the opening day can change: at midnight, and when the last dinner ends. A stored page must not outlive this. */
export function secondsUntilDayChanges(minutes: number): number {
  const next = minutes < LAST_SERVING_ENDS ? LAST_SERVING_ENDS : DAY_MINUTES;
  // The minute is already partly over, so it does not count.
  return (next - minutes - 1) * 60;
}

const dayFormat = (locale: string, options: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat(locale, { ...options, timeZone: "UTC" });
const formats = new Map<string, { short: Intl.DateTimeFormat; long: Intl.DateTimeFormat; dayAndMonth: Intl.DateTimeFormat }>();
function formatsFor(locale: string) {
  const known = formats.get(locale);
  if (known) return known;
  const made = { short: dayFormat(locale, { weekday: "short" }), long: dayFormat(locale, { weekday: "long" }), dayAndMonth: dayFormat(locale, { day: "numeric", month: "long" }) };
  formats.set(locale, made);
  return made;
}

// German short weekdays come as "Mo." in some engines; the strip shows them without the dot.
export const weekdayShort = (date: string, locale = "en-GB"): string => formatsFor(locale).short.format(toUtcNoon(date)).replace(/\.$/, "");
export const weekdayLong = (date: string, locale = "en-GB"): string => formatsFor(locale).long.format(toUtcNoon(date));
export const dayOfMonth = (date: string): number => toUtcNoon(date).getUTCDate();
/** "Friday, 18 December" or "Freitag, 18. Dezember" */
export const longDate = (date: string, locale = "en-GB"): string => `${weekdayLong(date, locale)}, ${formatsFor(locale).dayAndMonth.format(toUtcNoon(date))}`;

export interface ZurichNow {
  date: string;
  /** minutes since midnight in Zurich */
  minutes: number;
}

export function zurichNow(now: Date = new Date()): ZurichNow {
  const parts = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Zurich", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).formatToParts(now);
  const part = (type: Intl.DateTimeFormatPartTypes): string => parts.find((p) => p.type === type)?.value ?? "00";
  return { date: `${part("year")}-${part("month")}-${part("day")}`, minutes: Number(part("hour")) * 60 + Number(part("minute")) };
}

// Serving times.

export interface ServingWindow {
  /** minutes since midnight */
  start: number;
  end: number;
}

export function parseServingWindow(availability: string): ServingWindow | null {
  const match = /^(\d{1,2}):(\d{2})\s*-\s*(\d{1,2}):(\d{2})$/.exec(availability.trim());
  if (!match) return null;
  const start = Number(match[1]) * 60 + Number(match[2]);
  const end = Number(match[3]) * 60 + Number(match[4]);
  return end > start && end <= 24 * 60 ? { start, end } : null;
}

export type ServingState = "later" | "open" | "closing" | "over";
/** From this many minutes before the end, a mensa counts as closing soon. */
export const CLOSING_SOON_MINUTES = 30;

export function servingState(window: ServingWindow, minutes: number): ServingState {
  if (minutes < window.start) return "later";
  if (minutes >= window.end) return "over";
  return window.end - minutes <= CLOSING_SOON_MINUTES ? "closing" : "open";
}

const clock = (minutes: number): string => `${String(Math.floor(minutes / 60)).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}`;

/** The words for serving times, in the page's language. */
export type ServingWords = Pick<Messages, "hours" | "opens" | "closedSince" | "closesIn" | "openUntil">;

/** "11:15 to 14:00" */
export const servingHours = (window: ServingWindow, words: ServingWords = MESSAGES.en): string => words.hours(clock(window.start), clock(window.end));

/** What to say about a mensa's serving time on the day being looked at. */
export function servingLabel(availability: string, isToday: boolean, minutes: number, words: ServingWords = MESSAGES.en): { text: string; state: ServingState | "plain" } {
  const window = parseServingWindow(availability);
  if (!window) return { text: availability, state: "plain" };
  if (!isToday) return { text: servingHours(window, words), state: "plain" };
  const state = servingState(window, minutes);
  if (state === "later") return { text: words.opens(clock(window.start)), state };
  if (state === "over") return { text: words.closedSince(clock(window.end)), state };
  if (state === "closing") return { text: words.closesIn(window.end - minutes), state };
  return { text: words.openUntil(clock(window.end)), state };
}
