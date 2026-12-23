import { dishTitle, type Meal } from "./menu";

/**
 * Dishes someone likes, kept on their device. A dish is known by its name and mensa, not by the day's code, so the
 * Tofu Cashew Bowl at Rice Up! is the same favourite every week it comes back.
 */

const STORAGE_KEY = "mensamatch:favourites";
const MAX_FAVOURITES = 200;

export const favouriteKey = (meal: Pick<Meal, "name" | "location">): string => `${dishTitle(meal.name).toLowerCase()}@${meal.location.toLowerCase()}`;

const listeners = new Set<() => void>();
const EMPTY: ReadonlySet<string> = new Set();
let cachedRaw: string | null = null;
let cached: ReadonlySet<string> = EMPTY;

function storage(): Storage | null {
  try {
    return typeof window === "undefined" ? null : window.localStorage;
  } catch {
    return null;
  }
}

/** The saved favourites. The same set object until they change, as useSyncExternalStore needs. */
export function readFavourites(store: Storage | null = storage()): ReadonlySet<string> {
  const raw = store?.getItem(STORAGE_KEY) ?? null;
  if (raw === cachedRaw) return cached;
  cachedRaw = raw;
  try {
    const parsed: unknown = raw ? JSON.parse(raw) : [];
    cached = new Set(Array.isArray(parsed) ? parsed.filter((key): key is string => typeof key === "string") : []);
  } catch {
    cached = EMPTY;
  }
  return cached;
}

/** Adds the dish when it is not a favourite yet, removes it when it is. */
export function toggleFavourite(meal: Pick<Meal, "name" | "location">, store: Storage | null = storage()): void {
  if (!store) return;
  const key = favouriteKey(meal);
  const current = [...readFavourites(store)];
  const next = current.includes(key) ? current.filter((other) => other !== key) : [...current, key].slice(-MAX_FAVOURITES);
  try {
    store.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch {
    return;
  }
  listeners.forEach((listener) => listener());
}

export function subscribeToFavourites(listener: () => void): () => void {
  listeners.add(listener);
  // Another tab of the site changed them.
  const onStorage = (event: StorageEvent) => event.key === STORAGE_KEY && listener();
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", onStorage);
  };
}

/** The day's dishes that are favourites, in menu order. */
export const favouritesOn = (meals: readonly Meal[], favourites: ReadonlySet<string>): Meal[] => meals.filter((meal) => favourites.has(favouriteKey(meal)));
