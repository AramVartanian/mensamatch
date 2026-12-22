/** A menu changes a few times a day at most, so the mensas are not asked again for every request. */
const KEEP_MS = 5 * 60 * 1000;

/**
 * Remembers good answers per key for five minutes, for as long as the instance lives, and lets requests that arrive
 * together share one load. A bad answer is not kept, so the next request tries again.
 */
export function rememberGood<T>(load: (key: string) => Promise<T>, isGood: (value: T) => boolean, now: () => number = Date.now): (key: string) => Promise<T> {
  const kept = new Map<string, { value: T; loadedAt: number }>();
  const loading = new Map<string, Promise<T>>();

  const loadAndKeep = async (key: string): Promise<T> => {
    try {
      const value = await load(key);
      if (isGood(value)) kept.set(key, { value, loadedAt: now() });
      return value;
    } finally {
      loading.delete(key);
    }
  };

  return (key) => {
    const known = kept.get(key);
    if (known && now() - known.loadedAt < KEEP_MS) return Promise.resolve(known.value);
    const running = loading.get(key) ?? loadAndKeep(key);
    loading.set(key, running);
    return running;
  };
}

/** Whole days, by date. A day ETH did not answer for is asked for again next time. */
export const createMenuCache = <T extends { sources: { eth: boolean } }>(load: (date: string) => Promise<T>, now?: () => number): ((date: string) => Promise<T>) =>
  rememberGood(load, (menu) => menu.sources.eth, now);
