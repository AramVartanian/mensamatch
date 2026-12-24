import type { Messages } from "./i18n";
import { addDays, dishTitle, isWeekend, mensaName, type Meal } from "./menu";

/**
 * The app's lunch reminder: a notification on weekdays at a chosen time. When a favourite is on that day's menu it
 * names it; otherwise it simply says the menu is up. Planned a week ahead each time the app opens, since iOS shows
 * notifications on its own and the app cannot look at the menu at that moment.
 */

export const REMINDER_TIMES = [11 * 60, 11 * 60 + 30, 12 * 60, 12 * 60 + 30] as const;
export const DAYS_AHEAD = 7;

export interface ReminderSetting {
  isOn: boolean;
  /** minutes after midnight, Zurich time */
  minutes: number;
}

export const DEFAULT_REMINDER: ReminderSetting = { isOn: false, minutes: 11 * 60 + 30 };

export interface PlannedReminder {
  /** a stable number per day, so planning again replaces instead of adding */
  id: number;
  date: string;
  minutes: number;
  title: string;
  body: string;
}

export function parseReminderSetting(raw: string | null): ReminderSetting {
  try {
    const parsed = raw ? (JSON.parse(raw) as Partial<ReminderSetting>) : {};
    const minutes = (REMINDER_TIMES as readonly number[]).includes(parsed.minutes ?? -1) ? (parsed.minutes as number) : DEFAULT_REMINDER.minutes;
    return { isOn: parsed.isOn === true, minutes };
  } catch {
    return DEFAULT_REMINDER;
  }
}

const idFor = (date: string): number => Number(date.split("-").join(""));

function bodyFor(favourites: readonly Meal[], t: Messages): string {
  if (favourites.length === 0) return t.reminderBody;
  const [first, ...rest] = favourites;
  const place = `${dishTitle(first.name)}, ${mensaName(first.location, t.dinner)}`;
  return rest.length === 0 ? t.reminderFavourite(place) : t.reminderFavourites(place, rest.length);
}

/**
 * The reminders for the coming week, from today on: weekdays only, and today only while the time is still ahead.
 * `favouritesByDay` holds the favourites on the menus already known; days without one get the plain message.
 * On `closedDays` no mensa serves anything, so nothing is planned.
 */
export function planReminders(
  setting: ReminderSetting,
  today: string,
  nowMinutes: number,
  favouritesByDay: Readonly<Record<string, readonly Meal[]>>,
  t: Messages,
  closedDays: ReadonlySet<string> = new Set(),
): PlannedReminder[] {
  if (!setting.isOn) return [];
  return Array.from({ length: DAYS_AHEAD }, (_, index) => addDays(today, index))
    .filter((date) => !isWeekend(date) && !closedDays.has(date) && (date !== today || nowMinutes < setting.minutes))
    .map((date) => ({ id: idFor(date), date, minutes: setting.minutes, title: t.reminderTitle, body: bodyFor(favouritesByDay[date] ?? [], t) }));
}
