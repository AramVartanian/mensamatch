// What the page remembers between visits, in this browser only: who you pay as, your filters and whether allergens show.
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

type Store = Pick<Storage, "getItem" | "setItem">;

/** Anything missing, broken or tampered with falls back to the defaults. */
export function readPreferences(store: Store): Preferences {
  try {
    const parsed = preferencesSchema.safeParse(JSON.parse(store.getItem(STORAGE_KEY) ?? "null"));
    return parsed.success ? parsed.data : DEFAULT_PREFERENCES;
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
