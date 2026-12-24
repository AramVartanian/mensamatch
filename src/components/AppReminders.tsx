import { Suspense, lazy } from "react";
import { IS_APP } from "@/lib/site";

// The reminder only exists in the app, so the site never downloads the notification code.
const ReminderSync = lazy(() => import("./ReminderSync").then((module) => ({ default: module.ReminderSync })));

/** On every page with a menu: keeps the app's planned lunch reminders up to date. Nothing on the site. */
export const AppReminders = ({ menuVersion }: { menuVersion: number }) =>
  IS_APP ? (
    <Suspense fallback={null}>
      <ReminderSync menuVersion={menuVersion} />
    </Suspense>
  ) : null;
