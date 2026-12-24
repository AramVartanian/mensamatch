import { parseMenu, zurichNow, type MenuResponse } from "./menu";

/**
 * The last menus seen, kept on the device, so the app (and the site) can show them with no connection, in the
 * mensa basement or on the tram. Only a week is kept; a menu older than that is of no use to anyone.
 */

const PREFIX = "mensamatch:menu:";
const KEEP_DAYS = 7;

export interface SavedMenu {
  data: MenuResponse;
  /** when it was loaded, in milliseconds */
  savedAt: number;
}

/** The device's storage, or nothing on the server and where the browser refuses it (private mode, full disk). */
function storage(): Storage | null {
  try {
    return typeof window === "undefined" ? null : window.localStorage;
  } catch {
    return null;
  }
}

export function readSavedMenu(date: string, store: Storage | null = storage()): SavedMenu | null {
  const raw = store?.getItem(`${PREFIX}${date}`);
  if (!raw) return null;
  try {
    const saved = JSON.parse(raw) as { data: unknown; savedAt: unknown };
    if (typeof saved.savedAt !== "number") return null;
    return { data: parseMenu(saved.data), savedAt: saved.savedAt };
  } catch {
    // Saved by an older version, or damaged: it is simply not there.
    return null;
  }
}

/** Saves a menu that has ETH's dishes in it, and forgets the days more than a week before this one. */
export function saveMenu(date: string, data: MenuResponse, savedAt: number, store: Storage | null = storage()): void {
  if (!store || !data.sources.eth) return;
  const oldest = new Date(savedAt - KEEP_DAYS * 86_400_000).toISOString().slice(0, 10);
  try {
    for (const key of Object.keys(store)) {
      if (key.startsWith(PREFIX) && key.slice(PREFIX.length) < oldest) store.removeItem(key);
    }
    store.setItem(`${PREFIX}${date}`, JSON.stringify({ data, savedAt }));
  } catch {
    // A full storage only means this menu is not there offline later.
  }
}

/** When a saved menu was loaded: "09:12", or with its day when that was not today. */
export function savedMenuTime(savedAt: number, today: string, locale: string): string {
  const isFromToday = zurichNow(new Date(savedAt)).date === today;
  const day: Intl.DateTimeFormatOptions = isFromToday ? {} : { weekday: "long", day: "numeric", month: "long" };
  return new Intl.DateTimeFormat(locale, { ...day, hour: "2-digit", minute: "2-digit", timeZone: "Europe/Zurich" }).format(savedAt);
}
