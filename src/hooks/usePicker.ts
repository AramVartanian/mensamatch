import { useQuery } from "@tanstack/react-query";
import { useCallback, useEffect, useRef, useState } from "react";
import type { Lang } from "@/lib/i18n";
import type { Filters, PriceRole } from "@/lib/menu";
import { fetchPickerEnabled, requestPicks, type PickerOutcome } from "@/lib/picker";

/**
 * Whether the server has the picker switched on. Counted as on while the answer is still coming, because it almost
 * always is: the page opens straight on the ask field instead of flashing the plain layout first. A check that fails
 * is tried again (once now, then whenever the page comes back into view) and counts as off until it succeeds.
 */
export const usePickerEnabled = (): boolean => {
  const check = useQuery({ queryKey: ["picker-enabled"], queryFn: () => fetchPickerEnabled(), staleTime: Infinity, retry: 1 });
  return check.isPending || check.data === true;
};

export type PickerState =
  | { status: "idle" }
  | { status: "asking"; query: string }
  | { status: "done"; query: string; outcome: PickerOutcome };

export interface Picker {
  state: PickerState;
  ask(query: string): void;
  clear(): void;
}

const IDLE: PickerState = { status: "idle" };

/**
 * One wish at a time for one day, price role, set of filters and language. Changing any of them, a new wish
 * or clearing cancels the wish in flight and drops the picks, which were chosen under the old settings.
 */
export function usePicker(date: string, role: PriceRole, filters: Filters, language: Lang): Picker {
  const [state, setState] = useState<PickerState>(IDLE);
  const inFlight = useRef<AbortController | null>(null);

  const clear = useCallback(() => {
    inFlight.current?.abort();
    inFlight.current = null;
    setState(IDLE);
  }, []);

  // Picks belong to the day, prices, filters and language they were asked for. The page keeps the filters
  // object the same until a filter really changes.
  useEffect(() => clear, [date, role, filters, language, clear]);

  const ask = useCallback(
    (query: string) => {
      inFlight.current?.abort();
      const controller = new AbortController();
      inFlight.current = controller;
      setState({ status: "asking", query });
      requestPicks({ date, query, role, filters, language }, fetch, controller.signal)
        .then((outcome) => {
          if (!controller.signal.aborted) setState({ status: "done", query, outcome });
        })
        .catch(() => {
          // A cancelled wish was replaced or cleared on purpose and shows nothing; anything else is a failure.
          if (!controller.signal.aborted) setState({ status: "done", query, outcome: { kind: "failed" } });
        });
    },
    [date, role, filters, language],
  );

  return { state, ask, clear };
}
