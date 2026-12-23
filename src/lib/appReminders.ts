import { LocalNotifications } from "@capacitor/local-notifications";
import { readFavourites, favouritesOn } from "./favourites";
import type { Messages } from "./i18n";
import { planReminders, parseReminderSetting, type ReminderSetting, DAYS_AHEAD } from "./lunchReminder";
import { addDays, type Meal } from "./menu";
import { readSavedMenu } from "./savedMenus";

/** The app's side of the lunch reminder: the setting on the device, and the notifications iOS shows. */

const SETTING_KEY = "mensamatch:reminder";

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

/**
 * Plans the coming week's reminders again: removes the ones already planned and adds new ones, with the favourites
 * on the menus the app has seen. Called when the app opens, when a menu loads and when the setting changes.
 */
export async function refreshReminders(today: string, nowMinutes: number, t: Messages): Promise<void> {
  const pending = await LocalNotifications.getPending();
  if (pending.notifications.length > 0) await LocalNotifications.cancel({ notifications: pending.notifications.map(({ id }) => ({ id })) });

  const setting = readReminderSetting();
  if (!setting.isOn) return;
  const favourites = readFavourites();
  const favouritesByDay: Record<string, Meal[]> = {};
  for (let index = 0; index < DAYS_AHEAD; index += 1) {
    const date = addDays(today, index);
    const saved = readSavedMenu(date);
    if (saved) favouritesByDay[date] = favouritesOn(saved.data.meals, favourites);
  }
  const reminders = planReminders(setting, today, nowMinutes, favouritesByDay, t);
  if (reminders.length === 0) return;
  await LocalNotifications.schedule({
    notifications: reminders.map((reminder) => ({ id: reminder.id, title: reminder.title, body: reminder.body, schedule: { at: atLocalTime(reminder.date, reminder.minutes) } })),
  });
}
