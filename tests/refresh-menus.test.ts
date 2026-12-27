import { readFileSync } from "node:fs";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const entries = new Map<string, unknown>();
vi.mock("@vercel/schedules", () => ({ handleSchedule: (run: () => Promise<void>) => run }));
vi.mock("@vercel/functions", () => ({
  getCache: () => ({ get: async (key: string) => entries.get(key) ?? null, set: async (key: string, value: unknown) => void entries.set(key, value) }),
  waitUntil: () => undefined,
}));

const rota = (validFrom: string, validTo: string, dish: string) => ({
  "facility-id": 8,
  "valid-from": validFrom,
  "valid-to": validTo,
  "day-of-week-array": [{ "day-of-week-code": 4, "opening-hour-array": [{ "meal-time-array": [{ name: "Mittag", "line-array": [{ name: "Home", meal: { name: dish } }] }] }] }],
});
const ROTAS = { "weekly-rota-array": [rota("2026-12-21", "2026-12-27", "Ramen"), rota("2027-01-04", "2027-01-10", "Curry")] };
const FACILITIES = { "facility-array": [{ "facility-id": 8, "facility-name": "Clausiusbar" }] };

const answering = () => vi.fn(async (url: string | URL) => new Response(JSON.stringify(String(url).includes("weeklyrotas") ? ROTAS : FACILITIES)));
const down = () => vi.fn(async () => new Response("", { status: 503 }));

/** The code as a new server instance sees it: empty memory, the same store. */
async function freshInstance(upstream: ReturnType<typeof answering> | ReturnType<typeof down>) {
  vi.resetModules();
  vi.stubGlobal("fetch", upstream);
  return import("../api/meals");
}

describe("menus saved ahead", () => {
  beforeEach(() => {
    entries.clear();
    vi.useFakeTimers({ now: new Date("2026-12-24T09:00:00Z"), toFake: ["Date"] });
    vi.stubEnv("VERCEL", "1");
    vi.stubEnv("ZFV_API_KEY", "");
    vi.spyOn(console, "log").mockImplementation(() => undefined);
    vi.spyOn(console, "error").mockImplementation(() => undefined);
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
  });

  it("loads this week, the next four and the list of mensas", async () => {
    const upstream = answering();
    const { refreshSavedMenus } = await freshInstance(upstream);

    expect(await refreshSavedMenus()).toEqual({ saved: 6, failed: [] });
    const weeks = upstream.mock.calls.map(([url]) => new URL(String(url)).searchParams.get("valid-after")).filter(Boolean);
    expect(weeks).toEqual(["2026-12-21", "2026-12-28", "2027-01-04", "2027-01-11", "2027-01-18"]);
  });

  it("answers from the saved copy on a new server, also while ETH is down", async () => {
    await (await freshInstance(answering())).refreshSavedMenus();
    const upstream = down();
    const { loadMenu } = await freshInstance(upstream);

    const today = await loadMenu("2026-12-24");
    expect(today.meals.map(({ name }) => name)).toEqual(["Ramen"]);
    expect(today.failed).toBe(false);
    expect((await loadMenu("2027-01-07")).meals.map(({ name }) => name)).toEqual(["Curry"]);
    expect(upstream).not.toHaveBeenCalled();
  });

  it("serves the menu route from the copy", async () => {
    await (await freshInstance(answering())).refreshSavedMenus();
    const { GET } = await freshInstance(down());
    const body = await (await GET(new Request("https://menus.test/api/meals"))).json();

    expect(body.sources.eth).toBe(true);
    expect(body.meals).toHaveLength(1);
  });

  it("keeps the dishes when ETH suddenly sends the mensas without any", async () => {
    await (await freshInstance(answering())).refreshSavedMenus();
    const bare = { "weekly-rota-array": [{ ...rota("2026-12-21", "2026-12-27", ""), "day-of-week-array": [] }] };
    const faulty = vi.fn(async (url: string | URL) => new Response(JSON.stringify(String(url).includes("weeklyrotas") ? bare : FACILITIES)));
    const { refreshSavedMenus, loadMenu } = await freshInstance(faulty);

    expect((await refreshSavedMenus()).failed).toContain("week of 2026-12-21");
    expect((await loadMenu("2026-12-24")).meals).toHaveLength(1);
  });

  it("marks the scheduled run as failed when something did not load", async () => {
    vi.spyOn(console, "info").mockImplementation(() => undefined);
    await freshInstance(down());
    const { POST } = await import("../api/refresh-menus");

    await expect(POST(new Request("https://menus.test/"))).rejects.toThrow("week of 2026-12-21");
  });

  it("can only be started by Vercel's schedule, not from the internet", () => {
    const { functions, schedules } = JSON.parse(readFileSync("vercel.json", "utf8"));

    expect(functions["api/refresh-menus.ts"].experimentalTriggers).toEqual([{ type: "schedule/v1beta" }]);
    expect(schedules["refresh-menus"]).toEqual({ schedule: "*/30 5-21 * * *", timezone: "Europe/Zurich", function: "api/refresh-menus" });
  });

  it("saves only the entries of that week", async () => {
    await (await freshInstance(answering())).refreshSavedMenus();
    const saved = JSON.stringify([...entries].find(([key]) => key.includes("2026-12-21")));

    expect(saved).toContain("Ramen");
    expect(saved).not.toContain("Curry");
  });

  it("names what could not be loaded", async () => {
    const { refreshSavedMenus } = await freshInstance(down());

    expect((await refreshSavedMenus()).failed).toHaveLength(6);
  });
});
