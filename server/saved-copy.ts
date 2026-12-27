// Keeps the last good answer of a slow source in a store that every server instance shares and that survives a release,
// so visitors get the copy instead of waiting. refresh() fills it ahead of time (see api/refresh-menus.ts).

/** Where the copies live. On Vercel that is the Runtime Cache. */
export interface CopyStore {
  get(key: string): Promise<unknown>;
  set(key: string, value: unknown, options: { ttl: number; name: string }): Promise<void>;
}

export interface SavedCopy<T> {
  /** The saved copy, or the source when there is none. null when neither has an answer. */
  get(key: string): Promise<T | null>;
  /** Asks the source and saves a good answer. false when nothing new arrived in the store. */
  refresh(key: string): Promise<boolean>;
}

interface SavedCopyOptions<T> {
  name: string;
  /** null outside Vercel: every request then asks the source */
  store: CopyStore | null;
  /** null means the source did not answer */
  load(key: string, timeoutMs: number): Promise<T | null>;
  /** Checks what comes out of the store, which may have been written by an older release */
  isValid(value: unknown): value is T;
  /** false for an answer with nothing to show, which never replaces a copy that has something */
  hasContent(value: T): boolean;
  now?: () => number;
  /** Keeps the server alive until the work is done, after the visitor has the answer */
  inBackground?: (work: Promise<unknown>) => void;
  onProblem?: (what: string, error?: unknown) => void;
  /** Longest wait for the source while a visitor waits */
  visitorTimeoutMs?: number;
  storeTimeoutMs?: number;
}

/** An older copy is still shown, but renewed in the background. Happens at night, or when the regular load missed a turn. */
const RENEW_AFTER_MS = 60 * 60 * 1000;
/** How long a copy is shown while the source stays down. */
const KEEP_SECONDS = 7 * 24 * 60 * 60;
/** An empty answer is kept only briefly, under its own key: it may be true (holidays) or a fault at the source. */
const KEEP_EMPTY_SECONDS = 60 * 60;
const VISITOR_TIMEOUT_MS = 8_000;
/** Longest wait for the source when nobody waits. */
const PATIENT_TIMEOUT_MS = 30_000;
const STORE_TIMEOUT_MS = 1_000;

function withTimeout<T>(work: Promise<T>, ms: number): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const expiry = new Promise<never>((_resolve, reject) => {
    timer = setTimeout(() => reject(new Error(`no answer within ${ms} ms`)), ms);
  });
  return Promise.race([work, expiry]).finally(() => clearTimeout(timer));
}

export function createSavedCopy<T>({
  name,
  store,
  load,
  isValid,
  hasContent,
  now = Date.now,
  inBackground = () => undefined,
  onProblem = () => undefined,
  visitorTimeoutMs = VISITOR_TIMEOUT_MS,
  storeTimeoutMs = STORE_TIMEOUT_MS,
}: SavedCopyOptions<T>): SavedCopy<T> {
  const fullKey = (key: string) => `${name}:${key}`;
  const emptyKey = (key: string) => `${name}:${key}:empty`;

  const read = async (storeKey: string): Promise<{ value: T; savedAt: number } | null> => {
    if (!store) return null;
    try {
      const entry = await withTimeout(store.get(storeKey), storeTimeoutMs);
      if (typeof entry !== "object" || entry === null || !("value" in entry) || !("savedAt" in entry)) return null;
      const { value, savedAt } = entry;
      return isValid(value) && typeof savedAt === "number" ? { value, savedAt } : null;
    } catch (error) {
      onProblem(`could not read ${storeKey}`, error);
      return null;
    }
  };

  const save = async (key: string, value: T): Promise<boolean> => {
    if (!store) return false;
    const [storeKey, ttl] = hasContent(value) ? [fullKey(key), KEEP_SECONDS] : [emptyKey(key), KEEP_EMPTY_SECONDS];
    const savedAt = now();
    try {
      await withTimeout(store.set(storeKey, { value, savedAt }, { ttl, name: storeKey }), storeTimeoutMs);
    } catch (error) {
      onProblem(`could not save ${storeKey}`, error);
      return false;
    }
    // Vercel's store swallows its own errors, so only reading the copy back shows that it arrived.
    const arrived = ((await read(storeKey))?.savedAt ?? -1) >= savedAt;
    if (!arrived) onProblem(`${storeKey} did not arrive in the store`);
    return arrived;
  };

  const refresh = async (key: string): Promise<boolean> => {
    const value = await load(key, PATIENT_TIMEOUT_MS);
    if (value === null) return false;
    // A full answer that is suddenly empty is a fault at the source, not a menu change.
    if (!hasContent(value) && (await read(fullKey(key)))) {
      onProblem(`kept the last ${fullKey(key)}, the new one is empty`);
      return false;
    }
    return save(key, value);
  };

  const get = async (key: string): Promise<T | null> => {
    const saved = (await read(fullKey(key))) ?? (await read(emptyKey(key)));
    if (saved) {
      if (now() - saved.savedAt >= RENEW_AFTER_MS) inBackground(refresh(key));
      return saved.value;
    }
    const value = await load(key, visitorTimeoutMs);
    if (value !== null) inBackground(save(key, value));
    return value;
  };

  return { get, refresh };
}
