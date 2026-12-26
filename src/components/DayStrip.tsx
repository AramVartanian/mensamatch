import { useEffect, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { useI18n } from "@/hooks/useI18n";
import { useSlidingIndicator } from "@/hooks/useSlidingIndicator";
import { addDays, dayOfMonth, isWeekend, longDate, weekOf, weekdayShort } from "@/lib/menu";
import { cn } from "@/lib/utils";

/** How many weeks ahead the mensas publish menus. Earlier weeks are gone from their systems. */
const WEEKS_AHEAD = 2;

interface DayStripProps {
  day: string;
  today: string;
  onSelect(day: string): void;
}

const arrowClass =
  "grid h-11 w-9 shrink-0 big:h-[48px] place-items-center rounded-full text-muted-foreground transition-colors hover:bg-accent hover:text-foreground aria-disabled:pointer-events-none aria-disabled:opacity-30";

/**
 * A week, Monday to Sunday, with arrows to the other weeks that have menus. The arrows only turn the page of the
 * week; a day is chosen by tapping it, so the next week can be looked at before picking a day in it.
 */
export function DayStrip({ day, today, onSelect }: DayStripProps) {
  const { t } = useI18n();
  const [shownMonday, setShownMonday] = useState(() => weekOf(day)[0]);
  // A day chosen elsewhere (a shared link, the next-day button) brings its week into view.
  useEffect(() => setShownMonday(weekOf(day)[0]), [day]);
  const days = weekOf(shownMonday);
  const firstWeek = weekOf(today)[0];
  const lastWeek = addDays(firstWeek, WEEKS_AHEAD * 7);
  const hasEarlier = shownMonday > firstWeek;
  const hasLater = shownMonday < lastWeek;
  const { rootRef, style } = useSlidingIndicator<HTMLOListElement>('[aria-pressed="true"]', `${day}|${shownMonday}`);

  return (
    <nav aria-label={t.dayNav} className="flex items-center gap-1 big:flex-wrap big:justify-between">
      {/* At the ends the arrows are marked unavailable but stay focusable, so the keyboard focus is not dropped. */}
      <button type="button" className={arrowClass} aria-disabled={!hasEarlier} onClick={() => hasEarlier && setShownMonday(addDays(shownMonday, -7))} aria-label={t.previousWeek}>
        <ChevronLeft className="h-4 w-4" aria-hidden="true" />
      </button>
      <ol ref={rootRef} className="relative grid flex-1 grid-cols-7 gap-1 sm:flex-none sm:grid-cols-[repeat(7,3.25rem)] big:order-last big:flex-none big:basis-full big:grid-cols-4">
        <li aria-hidden="true" className="absolute left-0 top-0 rounded-2xl bg-foreground [transition-duration:var(--dur-slide)]" style={style} />
        {days.map((date) => {
          const isSelected = date === day;
          return (
            <li key={date}>
              <button
                type="button"
                onClick={() => onSelect(date)}
                aria-pressed={isSelected}
                aria-current={date === today ? "date" : undefined}
                aria-label={date === today ? `${longDate(date, t.locale)}${t.todaySuffix}` : longDate(date, t.locale)}
                className={cn(
                  "relative flex h-14 w-full flex-col big:h-11 items-center justify-center rounded-2xl transition-colors [transition-duration:var(--dur-slide)] ease-out",
                  isSelected ? "text-background" : "hover:bg-accent",
                  !isSelected && isWeekend(date) && "text-muted-foreground",
                )}
              >
                <span className={cn("text-xs transition-colors [transition-duration:var(--dur-slide)] ease-out", !isSelected && "text-muted-foreground")}>{weekdayShort(date, t.locale)}</span>
                <span className="nums font-display text-lg font-medium leading-tight">{dayOfMonth(date)}</span>
                {date === today && <span className={cn("absolute bottom-1 h-1 w-1 rounded-full", isSelected ? "bg-background" : "bg-foreground")} aria-hidden="true" />}
              </button>
            </li>
          );
        })}
      </ol>
      <button type="button" className={arrowClass} aria-disabled={!hasLater} onClick={() => hasLater && setShownMonday(addDays(shownMonday, 7))} aria-label={t.nextWeek}>
        <ChevronRight className="h-4 w-4" aria-hidden="true" />
      </button>
    </nav>
  );
}
