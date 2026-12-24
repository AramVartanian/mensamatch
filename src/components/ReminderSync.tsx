import { useEffect } from "react";
import { useFavourites } from "@/hooks/useFavourites";
import { useI18n } from "@/hooks/useI18n";
import { syncReminders } from "@/lib/appReminders";

/** Only in the app, and shows nothing: plans the lunch reminders again when the app opens, a menu loads or a favourite changes. */
export function ReminderSync({ menuVersion }: { menuVersion: number }) {
  const { t } = useI18n();
  const favourites = useFavourites();
  useEffect(() => {
    // Nobody is looking at the setting here; the settings page shows when notifications are off.
    syncReminders(t).catch((error: unknown) => console.warn("The lunch reminders were not planned", error));
  }, [menuVersion, favourites, t]);
  return null;
}
