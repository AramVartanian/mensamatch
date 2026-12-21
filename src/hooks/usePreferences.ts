import { useCallback, useEffect, useState } from "react";
import { readPreferences, writePreferences, type Preferences } from "@/lib/preferences";

/** Price role and filters, remembered in this browser. */
export function usePreferences(): [Preferences, (change: Partial<Preferences>) => void] {
  const [preferences, setPreferences] = useState<Preferences>(() => readPreferences(window.localStorage));

  const update = useCallback((change: Partial<Preferences>) => setPreferences((current) => ({ ...current, ...change })), []);

  useEffect(() => {
    writePreferences(window.localStorage, preferences);
  }, [preferences]);

  return [preferences, update];
}
