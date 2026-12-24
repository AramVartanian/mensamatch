import { MENSAS } from "./mensas";
import { dishTitle, type Meal } from "./menu";

/**
 * Dishes someone likes, kept on their device. A dish is known by its name and mensa, not by the day's code, so the
 * Tofu Cashew Bowl at Rice Up! is the same favourite every week it comes back.
 */

const STORAGE_KEY = "mensamatch:favourites";
const MAX_FAVOURITES = 200;
const DINNER = " - Abendessen";

export type FavouriteDish = Pick<Meal, "name" | "location">;

export const favouriteKey = (dish: FavouriteDish): string => `${dishTitle(dish.name).toLowerCase()}@${dish.location.toLowerCase()}`;

interface Saved {
  raw: string | null;
  /** in the order they were added */
  list: readonly FavouriteDish[];
  keys: ReadonlySet<string>;
}

const NOTHING: Saved = { raw: null, list: [], keys: new Set() };
const listeners = new Set<() => void>();
let cached: Saved = NOTHING;

function storage(): Storage | null {
  try {
    return typeof window === "undefined" ? null : window.localStorage;
  } catch {
    return null;
  }
}

const capitalise = (text: string): string => text.replace(/(^|[\s\-/(])(\p{L})/gu, (_match, before: string, letter: string) => before + letter.toLocaleUpperCase("de-CH"));

/** The first version saved only the lower-case key, "ramen@archimedes". Its names are rebuilt well enough to read. */
function fromOldKey(key: string): FavouriteDish | null {
  const at = key.lastIndexOf("@");
  if (at < 1) return null;
  const place = key.slice(at + 1);
  const isDinner = place.endsWith(DINNER.toLowerCase());
  const base = isDinner ? place.slice(0, -DINNER.length) : place;
  const location = MENSAS.find((mensa) => mensa.name.toLowerCase() === base)?.name ?? capitalise(base);
  return { name: capitalise(key.slice(0, at)), location: isDinner ? `${location}${DINNER}` : location };
}

function toFavourite(entry: unknown): FavouriteDish | null {
  if (typeof entry === "string") return fromOldKey(entry);
  if (typeof entry !== "object" || entry === null) return null;
  const { name, location } = entry as Partial<Record<keyof FavouriteDish, unknown>>;
  return typeof name === "string" && typeof location === "string" ? { name, location } : null;
}

function parseFavourites(raw: string | null): readonly FavouriteDish[] {
  try {
    const parsed: unknown = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed.flatMap((entry) => toFavourite(entry) ?? []) : [];
  } catch {
    return [];
  }
}

/** What is saved. The same objects until it changes, as useSyncExternalStore needs. */
function read(store: Storage | null): Saved {
  const raw = store?.getItem(STORAGE_KEY) ?? null;
  if (raw === cached.raw) return cached;
  const list = parseFavourites(raw);
  cached = { raw, list, keys: new Set(list.map(favouriteKey)) };
  return cached;
}

/** The keys of the saved favourites, to look a dish up. */
export const readFavourites = (store: Storage | null = storage()): ReadonlySet<string> => read(store).keys;

/** The saved favourites with their names, oldest first. */
export const readFavouriteList = (store: Storage | null = storage()): readonly FavouriteDish[] => read(store).list;

/** Adds the dish when it is not a favourite yet, removes it when it is. */
export function toggleFavourite(dish: FavouriteDish, store: Storage | null = storage()): void {
  if (!store) return;
  const key = favouriteKey(dish);
  const { list, keys } = read(store);
  const next = keys.has(key)
    ? list.filter((other) => favouriteKey(other) !== key)
    : [...list, { name: dishTitle(dish.name), location: dish.location }].slice(-MAX_FAVOURITES);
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
