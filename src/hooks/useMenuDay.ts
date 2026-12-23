import type { UseQueryResult } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { useMenu } from "@/hooks/useMenu";
import { useZurichNow } from "@/hooks/useZurichNow";
import { MAX_SKIP_DAYS, addDays, isIsoDate, nextWeekday, startDay, type Meal, type MenuResponse, type ZurichNow } from "@/lib/menu";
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

/** The day a menu page shows, from the address or the clock, and that day's menu. */
export function useMenuDay(): MenuDay {
  const now = useZurichNow();
  const initial = useInitialState();
  const [searchParams, setSearchParams] = useSearchParams();
  const requested = searchParams.get(DAY_PARAM);
  // With no day in the address the page opens on today, or on the next day a mensa serves.
  const openingDay = startDay(now);
  const [skippedTo, setSkippedTo] = useState<string | null>(() => initial?.skippedTo ?? null);
  const day = isIsoDate(requested) ? requested : (skippedTo ?? openingDay);
  const menu = useMenu(day);
  const meals = menu.data?.meals ?? NO_MEALS;
  const upcoming = nextWeekday(day);

  // Holidays: when the opening day has no menu, move on to the next weekday that has one, up to two weeks out.
  const isEmptyDay = !requested && menu.isSuccess && !menu.isFetching && meals.length === 0;
  useEffect(() => {
    if (isEmptyDay && upcoming <= addDays(openingDay, MAX_SKIP_DAYS)) setSkippedTo(upcoming);
  }, [isEmptyDay, upcoming, openingDay]);

  const selectDay = (next: string) => {
    setSkippedTo(null);
    setSearchParams(next === openingDay ? {} : { [DAY_PARAM]: next });
  };

  return { now, day, isToday: day === now.date, upcoming, menu, meals, selectDay };
}
