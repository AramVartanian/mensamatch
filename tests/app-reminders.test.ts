import { beforeEach, describe, expect, it, vi } from "vitest";
import { MESSAGES } from "../src/lib/i18n";

const phone = vi.hoisted(() => ({ pending: [] as { id: number; body: string }[] }));

vi.mock("@capacitor/local-notifications", () => ({
  LocalNotifications: {
    getPending: async () => ({ notifications: phone.pending }),
    cancel: async ({ notifications }: { notifications: { id: number }[] }) => {
      const ids = new Set(notifications.map(({ id }) => id));
      phone.pending = phone.pending.filter(({ id }) => !ids.has(id));
    },
    schedule: async ({ notifications }: { notifications: { id: number; body: string }[] }) => {
      phone.pending = [...phone.pending, ...notifications];
    },
  },
}));
vi.mock("../src/lib/site", async (original) => ({ ...(await original<typeof import("../src/lib/site")>()), IS_APP: true }));

import { syncReminders, writeReminderSetting } from "../src/lib/appReminders";
import { toggleFavourite } from "../src/lib/favourites";

const dish = (date: string, name: string) => ({
  encoded_meal_code: `${date}-${name}`, availability_date: date, name, location: "Archimedes", campus: "Zentrum", university: "ETH",
  dietary: [], availability: "11:15-13:30", allergens: [], price_student: 7,
});

/** Answers like the menu route: Ramen on Thursday only. */
const answer = (meals: (date: string) => unknown[]) =>
  vi.fn(async (url: string) => {
    const date = new URL(url, "https://menus.test").searchParams.get("date")!;
    return new Response(JSON.stringify({ date, meals: meals(date), sources: { eth: true, uzh: false }, closed: [] }));
  });

describe("planning the reminders on the phone", () => {
  beforeEach(() => {
    const items = new Map<string, string>();
    vi.stubGlobal("window", { localStorage: { getItem: (key: string) => items.get(key) ?? null, setItem: (key: string, value: string) => void items.set(key, value), removeItem: (key: string) => void items.delete(key) } });
    vi.useFakeTimers({ now: new Date("2026-12-22T08:00:00Z"), toFake: ["Date"] });
    phone.pending = [];
    writeReminderSetting({ isOn: true, minutes: 11 * 60 + 30 });
  });

  it("names a favourite on a day whose menu was never opened", async () => {
    toggleFavourite({ name: "Ramen", location: "Archimedes" });
    vi.stubGlobal("fetch", answer((date) => [dish(date, date === "2026-12-24" ? "Ramen" : "Curry")]));

    await syncReminders(MESSAGES.en);

    expect(phone.pending).toHaveLength(5);
    expect(phone.pending.find(({ id }) => id === 20261224)?.body).toBe("Ramen, Archimedes is on today.");
    expect(phone.pending.find(({ id }) => id === 20261223)?.body).toBe(MESSAGES.en.reminderBody);
  });

  it("keeps the plain reminders without a connection", async () => {
    toggleFavourite({ name: "Ramen", location: "Archimedes" });
    vi.stubGlobal("fetch", vi.fn(async () => { throw new TypeError("offline"); }));

    await syncReminders(MESSAGES.en);

    expect(phone.pending.map(({ body }) => body)).toEqual(Array(5).fill(MESSAGES.en.reminderBody));
  });

  it("asks for no menus when there is no favourite to look for", async () => {
    const fetchMenus = answer(() => []);
    vi.stubGlobal("fetch", fetchMenus);

    await syncReminders(MESSAGES.en);

    expect(fetchMenus).not.toHaveBeenCalled();
  });

  it("plans each day once when two plans are asked for at the same time", async () => {
    await Promise.all([syncReminders(MESSAGES.en), syncReminders(MESSAGES.de)]);

    expect(phone.pending.map(({ id }) => id)).toEqual([20261222, 20261223, 20261224, 20261225, 20261228]);
    expect(phone.pending[0].body).toBe(MESSAGES.de.reminderBody);
  });

  it("removes every planned reminder once it is switched off", async () => {
    await syncReminders(MESSAGES.en);
    writeReminderSetting({ isOn: false, minutes: 11 * 60 + 30 });
    await syncReminders(MESSAGES.en);

    expect(phone.pending).toEqual([]);
  });
});
