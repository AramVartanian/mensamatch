import { createElement } from "react";
import { renderToString } from "react-dom/server";
import { StaticRouter } from "react-router-dom/server";
import { describe, expect, it, vi } from "vitest";
import { ReminderRefused } from "../src/components/ReminderRefused";
import { I18nProvider } from "../src/hooks/useI18n";
import { areNotificationsAllowed } from "../src/lib/appReminders";
import { MESSAGES } from "../src/lib/i18n";

const phone = vi.hoisted(() => ({ display: "denied" }));
vi.mock("@capacitor/local-notifications", () => ({ LocalNotifications: { checkPermissions: async () => ({ display: phone.display }) } }));

describe("after notifications were refused", () => {
  it.each(["en", "de"] as const)("offers a way to the phone's settings (%s)", (lang) => {
    const html = renderToString(createElement(StaticRouter, { location: `/${lang}/you` }, createElement(I18nProvider, null, createElement(ReminderRefused))));

    expect(html).toContain(MESSAGES[lang].reminderRefused);
    expect(html).toMatch(/<a [^>]*href="app-settings:notifications"/);
    expect(html).toContain(MESSAGES[lang].openSettings);
  });

  it("notices once they are allowed", async () => {
    expect(await areNotificationsAllowed()).toBe(false);
    phone.display = "granted";
    expect(await areNotificationsAllowed()).toBe(true);
  });
});
