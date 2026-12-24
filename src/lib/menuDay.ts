import { isDateInRange } from "../../server/date-range";
import { MAX_SKIP_DAYS, addDays, isIsoDate, nextWeekday, type MenuResponse } from "./menu";

/** Which day a menu page shows. The server and the browser follow the same rules, so both show the same page. */

/** The day the address asks for, or null when it names none or one too far away to have a menu, like an old shared link. */
export const askedDay = (requested: string | null, today: string): string | null =>
  isIsoDate(requested) && isDateInRange(requested, today) ? requested : null;

/** Whether ETH answered and nothing is served that day. No answer from ETH says nothing about the day. */
export const isClosedDay = (menu: MenuResponse): boolean => menu.sources.eth && menu.meals.length === 0;

/** Holidays: the next weekday to try when a day is closed, up to two weeks after the opening day. Null to stay. */
export function dayAfterClosed(menu: MenuResponse, day: string, openingDay: string): string | null {
  const next = nextWeekday(day);
  return isClosedDay(menu) && next <= addDays(openingDay, MAX_SKIP_DAYS) ? next : null;
}
