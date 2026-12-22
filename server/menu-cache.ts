/** A menu changes a few times a day at most, so the mensas are not asked again for every request. */
const MENU_CACHE_MS = 5 * 60 * 1000;

/** Remembers loaded days for as long as the instance lives. A day ETH did not answer for is asked for again next time. */
export function createMenuCache<T extends { sources: { eth: boolean } }>(load: (date: string) => Promise<T>, now: () => number = Date.now): (date: string) => Promise<T> {
  const menus = new Map<string, { menu: T; loadedAt: number }>();
  return async (date) => {
    const cached = menus.get(date);
    if (cached && now() - cached.loadedAt < MENU_CACHE_MS) return cached.menu;
    const menu = await load(date);
    if (menu.sources.eth) menus.set(date, { menu, loadedAt: now() });
    return menu;
  };
}
