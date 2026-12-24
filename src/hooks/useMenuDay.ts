import { useQueryClient, type UseQueryResult } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { menuKey, useMenu } from "@/hooks/useMenu";
import { useZurichNow } from "@/hooks/useZurichNow";
import { nextWeekday, startDay, type Meal, type MenuResponse, type ZurichNow } from "@/lib/menu";
import { askedDay, dayAfterClosed } from "@/lib/menuDay";
import { useInitialState } from "@/ssr/initialState";

import { DAY_PARAM } from "@/lib/mensas";

export { DAY_PARAM };
const NO_MEALS: Meal[] = [];

interface MenuDay {
  now: ZurichNow;
  day: string;
  isToday: boolean;
  /** the next weekday after the shown one */
  upcoming: string;
  menu: UseQueryResult<MenuResponse>;
  meals: Meal[];
  selectDay(day: string): void;
}

/** A closed opening day and the day shown in its place. It only counts for that opening day, not for the next one. */
interface Skip {
  from: string;
  to: string;
}

/** The day a menu page shows, from the address or the clock, and that day's menu. */
export function useMenuDay(): MenuDay {
  const now = useZurichNow();
  const initial = useInitialState();
  const client = useQueryClient();
  const [searchParams, setSearchParams] = useSearchParams();
  const asked = askedDay(searchParams.get(DAY_PARAM), now.date);
  // With no day in the address the page opens on today, or on the next day a mensa serves.
  const openingDay = startDay(now);
  const [skip, setSkip] = useState<Skip | null>(() => (initial?.skippedTo ? { from: startDay(initial.now), to: initial.skippedTo } : null));
  const day = asked ?? (skip?.from === openingDay ? skip.to : openingDay);
  const menu = useMenu(day);

  const next = !asked && menu.isSuccess && !menu.isFetching ? dayAfterClosed(menu.data, day, openingDay) : null;
  useEffect(() => {
    if (next) setSkip({ from: openingDay, to: next });
  }, [next, openingDay]);

  const selectDay = (chosen: string) => {
    // The opening day needs no address, unless it is closed: without one the page would skip it again.
    const isPlainOpening = chosen === openingDay && Boolean(client.getQueryData<MenuResponse>(menuKey(chosen))?.meals.length);
    setSearchParams(isPlainOpening ? {} : { [DAY_PARAM]: chosen });
  };

  return { now, day, isToday: day === now.date, upcoming: nextWeekday(day), menu, meals: menu.data?.meals ?? NO_MEALS, selectDay };
}
