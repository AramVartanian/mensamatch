import { useCallback, useEffect, useRef, useState } from "react";
import { preferencesCookie, readPreferences, writePreferences, type Preferences } from "@/lib/preferences";
import { useInitialState } from "@/ssr/initialState";

const isSame = (a: Preferences, b: Preferences): boolean => JSON.stringify(a) === JSON.stringify(b);

/**
 * Price role and filters, remembered in this browser. A cookie carries a copy, so the server can render the
 * filtered list straight away; the browser's own storage stays the one that counts.
 */
export function usePreferences(): [Preferences, (change: Partial<Preferences>) => void] {
  const initial = useInitialState();
  const [preferences, setPreferences] = useState<Preferences>(() => initial?.preferences ?? readPreferences(window.localStorage));
  const latest = useRef(preferences);

  useEffect(() => {
    const stored = readPreferences(window.localStorage);
    document.cookie = preferencesCookie(stored);
    if (isSame(stored, latest.current)) return;
    latest.current = stored;
    setPreferences(stored);
  }, []);

  const update = useCallback((change: Partial<Preferences>) => {
    latest.current = { ...latest.current, ...change };
    setPreferences(latest.current);
    writePreferences(window.localStorage, latest.current);
    document.cookie = preferencesCookie(latest.current);
  }, []);

  return [preferences, update];
}
