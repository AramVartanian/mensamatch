import { LocalNotifications } from "@capacitor/local-notifications";
import { readFavourites, favouritesOn } from "./favourites";
import { fetchMenu } from "./fetchMenu";
import type { Messages } from "./i18n";
import { planReminders, parseReminderSetting, type ReminderSetting, DAYS_AHEAD } from "./lunchReminder";
import { addDays, isWeekend, zurichNow, type ZurichNow } from "./menu";
import { readSavedMenu } from "./savedMenus";

/** The app's side of the lunch reminder: the setting on the device, and the notifications iOS shows. */

const SETTING_KEY = "mensamatch:reminder";
const MENU_IS_OLD_AFTER_MS = 6 * 60 * 60 * 1000;

export function readReminderSetting(): ReminderSetting {
  try {
    return parseReminderSetting(window.localStorage.getItem(SETTING_KEY));
  } catch {
    return parseReminderSetting(null);
  }
}

export function writeReminderSetting(setting: ReminderSetting): void {
  try {
    window.localStorage.setItem(SETTING_KEY, JSON.stringify(setting));
  } catch {
    // Not saved means it is asked again next time; nothing breaks.
  }
}

/** Whether iOS lets the app show notifications now, without asking for it. */
export async function areNotificationsAllowed(): Promise<boolean> {
  return (await LocalNotifications.checkPermissions()).display === "granted";
}

/** Asks iOS to allow notifications, once. False when the person said no, now or before. */
export async function askForNotifications(): Promise<boolean> {
  const current = await LocalNotifications.checkPermissions();
  if (current.display === "granted") return true;
  if (current.display === "denied") return false;
  return (await LocalNotifications.requestPermissions()).display === "granted";
}

/** The phone's own clock: the reminder rings at that time wherever the phone is, which in practice is Zurich. */
const atLocalTime = (date: string, minutes: number): Date => {
  const [year, month, day] = date.split("-").map(Number);
  return new Date(year, month - 1, day, Math.floor(minutes / 60), minutes % 60);
};

const comingWeekdays = (today: string): string[] => Array.from({ length: DAYS_AHEAD }, (_, index) => addDays(today, index)).filter((date) => !isWeekend(date));

/** Replaces the reminders already planned with new ones, from the menus the app has saved. */
async function planFromSavedMenus(now: ZurichNow, t: Messages): Promise<void> {
  const pending = await LocalNotifications.getPending();
  if (pending.notifications.length > 0) await LocalNotifications.cancel({ notifications: pending.notifications.map(({ id }) => ({ id })) });

  const favourites = readFavourites();
  const known = comingWeekdays(now.date).flatMap((date) => {
    const saved = readSavedMenu(date);
    return saved ? [{ date, meals: saved.data.meals }] : [];
  });
  const favouritesByDay = Object.fromEntries(known.map(({ date, meals }) => [date, favouritesOn(meals, favourites)]));
  // Only today's empty menu surely means closed: later days may simply not be published yet.
  const closedDays = new Set(known.filter(({ date, meals }) => date === now.date && meals.length === 0).map(({ date }) => date));
  const reminders = planReminders(readReminderSetting(), now.date, now.minutes, favouritesByDay, t, closedDays);
  if (reminders.length === 0) return;
  await LocalNotifications.schedule({
    notifications: reminders.map((reminder) => ({ id: reminder.id, title: reminder.title, body: reminder.body, schedule: { at: atLocalTime(reminder.date, reminder.minutes) } })),
  });
}

/** Loads the coming weekdays' menus the app has not seen lately, so a reminder can name a favourite on any of them. */
async function loadComingMenus(today: string): Promise<boolean> {
  const missing = comingWeekdays(today).filter((date) => Date.now() - (readSavedMenu(date)?.savedAt ?? 0) > MENU_IS_OLD_AFTER_MS);
  // Without a connection the reminders keep what is already known.
  const loaded = await Promise.allSettled(missing.map((date) => fetchMenu(date)));
  return loaded.some((result) => result.status === "fulfilled");
}

async function planAll(t: Messages): Promise<void> {
  const now = zurichNow();
  await planFromSavedMenus(now, t);
  if (!readReminderSetting().isOn || readFavourites().size === 0) return;
  if (await loadComingMenus(now.date)) await planFromSavedMenus(now, t);
}

let lastPlan: Promise<void> = Promise.resolve();

/**
 * Plans the coming week's reminders again. Called when the app opens, when a menu loads and when the setting changes.
 * One plan at a time: two at once could remove each other's reminders.
 */
export function syncReminders(t: Messages): Promise<void> {
  const plan = () => planAll(t);
  lastPlan = lastPlan.then(plan, plan);
  return lastPlan;
}
