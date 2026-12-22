// What the page remembers between visits, in this browser (and in a cookie the server reads but does not store): who you pay as, your filters and whether allergens show.
import { z } from "zod";
import { DIETS, NO_FILTERS, PRICE_ROLES, type Filters, type PriceRole } from "./menu";

const STORAGE_KEY = "mensamatch:preferences:v1";

export interface Preferences {
  role: PriceRole;
  filters: Filters;
  /** whether every dish row lists its allergens */
  showAllergens: boolean;
}

export const DEFAULT_PREFERENCES: Preferences = { role: "student", filters: NO_FILTERS, showAllergens: true };

const preferencesSchema = z.object({
  role: z.enum(PRICE_ROLES),
  filters: z.object({
    diet: z.enum(DIETS),
    campuses: z.array(z.string().max(40)).max(12),
    maxPrice: z.number().positive().max(100).nullable(),
    // Added later than the rest, so what older visits stored still reads.
    without: z.array(z.string().max(40)).max(30).default([]),
  }),
  showAllergens: z.boolean().default(true),
});

/** The cookie that carries a copy of the settings to the server. vercel.json looks for the same name. */
export const PREFERENCES_COOKIE = "mensamatch_prefs";
const ONE_YEAR_SECONDS = 365 * 24 * 60 * 60;

/** Settings from text the browser holds or sent. Null when they are missing, broken or tampered with. */
function parsePreferences(text: string): Preferences | null {
  try {
    const parsed = preferencesSchema.safeParse(JSON.parse(text));
    return parsed.success ? parsed.data : null;
  } catch {
    return null;
  }
}

/** What to assign to document.cookie. The defaults need no cookie, so those visitors share the stored page. */
export function preferencesCookie(preferences: Preferences): string {
  const isDefault = JSON.stringify(preferences) === JSON.stringify(DEFAULT_PREFERENCES);
  const value = isDefault ? "" : encodeURIComponent(JSON.stringify(preferences));
  return `${PREFERENCES_COOKIE}=${value}; Path=/; Max-Age=${isDefault ? 0 : ONE_YEAR_SECONDS}; SameSite=Lax; Secure`;
}

/** The settings in a request's Cookie header, or null when it carries none that can be read. */
export function preferencesFromCookie(header: string | null): Preferences | null {
  const entry = (header ?? "").split(";").map((part) => part.trim()).find((part) => part.startsWith(`${PREFERENCES_COOKIE}=`));
  if (!entry) return null;
  try {
    return parsePreferences(decodeURIComponent(entry.slice(PREFERENCES_COOKIE.length + 1)));
  } catch {
    return null;
  }
}

type Store = Pick<Storage, "getItem" | "setItem">;

/** Anything missing, broken or tampered with falls back to the defaults. */
export function readPreferences(store: Store): Preferences {
  try {
    return parsePreferences(store.getItem(STORAGE_KEY) ?? "null") ?? DEFAULT_PREFERENCES;
  } catch {
    return DEFAULT_PREFERENCES;
  }
}

/** Returns false when the browser refuses to store (private mode, full storage); the page keeps working without. */
export function writePreferences(store: Store, preferences: Preferences): boolean {
  try {
    store.setItem(STORAGE_KEY, JSON.stringify(preferences));
    return true;
  } catch {
    return false;
  }
}
