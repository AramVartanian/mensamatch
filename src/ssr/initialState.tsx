// What the server already knew when it rendered the page. The browser starts from exactly the same values,
// so the first render matches the HTML, and then moves on to its own clock and its own stored settings.
import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import type { MenuResponse, ZurichNow } from "@/lib/menu";
import type { Preferences } from "@/lib/preferences";

export interface InitialState {
  now: ZurichNow;
  /** the day shown when the opening day has no menu, e.g. over the holidays */
  skippedTo: string | null;
  /** null when the menu did not arrive in time; the browser then loads it itself */
  menu: { day: string; data: MenuResponse; loadedAt: number } | null;
  isPickerEnabled: boolean;
  preferences: Preferences;
}

export const INITIAL_STATE_ID = "initial-state";

const InitialStateContext = createContext<InitialState | null>(null);

/** Hands the server's values to the first render only. Pages opened later in the same visit start from the browser's own. */
export function InitialStateProvider({ value, children }: { value: InitialState | null; children: ReactNode }) {
  const [current, setCurrent] = useState(value);
  useEffect(() => setCurrent(null), []);
  return <InitialStateContext.Provider value={current}>{children}</InitialStateContext.Provider>;
}

export const useInitialState = (): InitialState | null => useContext(InitialStateContext);

/** JSON that is safe inside a <script> element: a dish name can never close it. */
export const serializeState = (state: InitialState): string => JSON.stringify(state).replace(/</g, "\\u003c");

/** Reads the values the server left in the page. Null on pages the server did not render. */
export function readInitialState(doc: Document): InitialState | null {
  const text = doc.getElementById(INITIAL_STATE_ID)?.textContent;
  return text ? (JSON.parse(text) as InitialState) : null;
}
