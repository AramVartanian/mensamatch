import { useEffect, useId, useState } from "react";
import { Bell } from "lucide-react";
import { Switch } from "@/components/ui/switch";
import { useFavourites } from "@/hooks/useFavourites";
import { useI18n } from "@/hooks/useI18n";
import { askForNotifications, readReminderSetting, syncReminders, writeReminderSetting } from "@/lib/appReminders";
import { REMINDER_TIMES, type ReminderSetting } from "@/lib/lunchReminder";
import { cn } from "@/lib/utils";

interface LunchReminderProps {
  /** changes whenever a menu loads, so the planned reminders learn about new favourites on it */
  menuVersion: number;
}

const clock = (minutes: number): string => `${Math.floor(minutes / 60)}:${String(minutes % 60).padStart(2, "0")}`;

/** Only in the app: a switch for a weekday lunch notification, and the time it comes at. */
export function LunchReminder({ menuVersion }: LunchReminderProps) {
  const { t } = useI18n();
  const favourites = useFavourites();
  const [setting, setSetting] = useState<ReminderSetting>(() => readReminderSetting());
  const [isRefused, setIsRefused] = useState(false);
  const labelId = useId();

  useEffect(() => {
    // Planning can only fail on the phone's side; the switch then still shows what was chosen.
    syncReminders(t).catch(() => setIsRefused(true));
  }, [menuVersion, favourites, setting, t]);

  const change = async (next: ReminderSetting) => {
    if (next.isOn && !(await askForNotifications())) {
      setIsRefused(true);
      return;
    }
    setIsRefused(false);
    writeReminderSetting(next);
    setSetting(next);
  };

  return (
    <section aria-labelledby={labelId} className="mt-12 rounded-3xl bg-tint p-5">
      <div className="flex items-center gap-3">
        <Bell className="h-5 w-5 shrink-0" aria-hidden="true" />
        <h2 id={labelId} className="flex-1 font-medium">
          {t.reminderSetting}
        </h2>
        <Switch checked={setting.isOn} onCheckedChange={(isOn) => void change({ ...setting, isOn })} aria-labelledby={labelId} />
      </div>
      <p className="mt-1 pl-8 text-sm text-muted-foreground">{t.reminderSettingBody}</p>
      {setting.isOn && (
        <div className="mt-3 flex flex-wrap gap-2 pl-8" role="group" aria-label={t.reminderTime}>
          {REMINDER_TIMES.map((minutes) => (
            <button
              key={minutes}
              type="button"
              aria-pressed={setting.minutes === minutes}
              onClick={() => void change({ ...setting, minutes })}
              className={cn(
                "nums h-10 rounded-full px-4 text-sm font-medium transition-colors [transition-duration:var(--dur-fast)]",
                setting.minutes === minutes ? "bg-foreground text-background" : "bg-background hover:bg-hover",
              )}
            >
              {clock(minutes)}
            </button>
          ))}
        </div>
      )}
      {isRefused && <p className="mt-3 pl-8 text-sm">{t.reminderRefused}</p>}
    </section>
  );
}
