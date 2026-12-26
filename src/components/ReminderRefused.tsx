import { useI18n } from "@/hooks/useI18n";

/** UIApplication.openNotificationSettingsURLString. Capacitor hands addresses it does not know to iOS, which opens them. */
const NOTIFICATION_SETTINGS_URL = "app-settings:notifications";

/** Says that notifications are off, and opens the place to allow them: iOS asks only once, so the app cannot ask again. */
export function ReminderRefused() {
  const { t } = useI18n();
  return (
    <div className="mt-3 pl-8 big:pl-0">
      <p className="text-sm" role="status">{t.reminderRefused}</p>
      <a href={NOTIFICATION_SETTINGS_URL} className="mt-3 inline-flex h-11 items-center big:h-auto big:min-h-11 big:py-2 rounded-full bg-background px-5 text-sm font-medium transition-colors hover:bg-hover">
        {t.openSettings}
      </a>
    </div>
  );
}
