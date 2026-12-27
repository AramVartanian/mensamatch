import { describe, expect, it, vi } from "vitest";
import { ETH_LOCATIONS } from "../api/meals";
import vercelConfig from "../vercel.json";
import { createMenuCache, rememberGood } from "../server/menu-cache";
import { MENSAS, mensaByLocation } from "../src/lib/mensas";
import { MESSAGES } from "../src/lib/i18n";
import { DEFAULT_PREFERENCES, PREFERENCES_COOKIE, preferencesCookie, preferencesFromCookie, type Preferences } from "../src/lib/preferences";
import { createPageHandler, renderStaticPage, type PageDeps } from "../src/ssr/entry-server";

const TEMPLATE = `<!doctype html><html lang="en"><head><!-- seo:start --><!-- seo:end --></head><body><div id="root"></div></body></html>`;
/** Tuesday, 22 December 2026, 12:00 in Zurich */
const TUESDAY_NOON = Date.parse("2026-12-22T11:00:00Z");

const dish = (name: string, location: string, dietary: string[] = []) => ({
  encoded_meal_code: `${location}-${name}`,
  availability_date: "2026-12-22",
  name,
  location,
  campus: "Zentrum",
  university: "ETH",
  price_student: 7.5,
  dietary,
  availability: "11:15 - 14:00",
  allergens: ["Gluten"],
});
const MEALS = [dish("Rindsragout", "Mensa Polyterrasse"), dish("Linsencurry", "Mensa Polyterrasse", ["vegan"]), dish("Ramen", "Archimedes")];
const menuOf = (meals: unknown[], eth = true) => ({ date: "2026-12-22", meals, sources: { eth, uzh: false }, closed: [] });

function setup(overrides: Partial<PageDeps> = {}) {
  const deps: PageDeps = {
    template: TEMPLATE,
    loadMenu: vi.fn(async () => menuOf(MEALS)),
    isPickerEnabled: () => true,
    now: () => TUESDAY_NOON,
    log: vi.fn(),
    ...overrides,
  };
  const handle = createPageHandler(deps);
  const get = async (path: string, cookie?: string) => {
    const response = await handle(new Request(`https://example.test${path}`, { headers: cookie ? { cookie } : {} }));
    const body = await response.text();
    const root = body.slice(body.indexOf('<div id="root">'), body.indexOf('<script id="initial-state"'));
    return { response, body, root, cache: response.headers.get("cache-control") ?? "" };
  };
  return { deps, get };
}

const VEGAN: Preferences = { ...DEFAULT_PREFERENCES, filters: { ...DEFAULT_PREFERENCES.filters, diet: "vegan" } };
const cookieOf = (preferences: Preferences): string => preferencesCookie(preferences).split(";")[0];

describe("the start page from the server", () => {
  it("has the day's dishes in the HTML, in the language of the address", async () => {
    const { response, body, root } = await setup().get("/api/page?path=/de");

    expect(response.status).toBe(200);
    expect(body).toContain('<html lang="de">');
    expect(root).toContain("Rindsragout");
    expect(root).toContain("Worauf hast du Lust?");
    expect(root).toContain("Dienstag, 22. Dezember");
  });

  it("is shared for five minutes and never past the end of the day it shows", async () => {
    const noon = await setup().get("/en");
    const lateDinner = await setup({ now: () => Date.parse("2026-12-22T18:58:00Z") }).get("/en");

    expect(noon.cache).toBe(`public, max-age=0, s-maxage=300, stale-while-revalidate=${8 * 3600 - 60 - 300}`);
    expect(lateDinner.cache).toBe("public, max-age=0, s-maxage=60, stale-while-revalidate=0");
  });

  it("applies saved filters and is then not stored anywhere", async () => {
    const { root, cache } = await setup().get("/en", `other=1; ${cookieOf(VEGAN)}`);

    expect(root).toContain("Linsencurry");
    expect(root).not.toContain("Rindsragout");
    expect(cache).toBe("private, no-store");
  });

  it("moves on to the next day with a menu when the opening day has none", async () => {
    const loadMenu = vi.fn(async (date: string) => menuOf(date === "2026-12-24" ? MEALS : []));
    const { root } = await setup({ loadMenu }).get("/en");

    expect(root).toContain("Thursday, 24 December");
    expect(root).toContain("Rindsragout");
  });

  it("shows the asked day, and does not ask ETH for days that cannot have a menu", async () => {
    const { deps, get } = setup();

    expect((await get("/en?day=2026-12-23")).root).toContain("Wednesday, 23 December");
    vi.mocked(deps.loadMenu).mockClear();
    // It opens on the usual day instead, as with no day in the address.
    expect((await get("/en?day=2030-01-01")).root).toContain("Tuesday, 22 December");
    expect(deps.loadMenu).not.toHaveBeenCalledWith("2030-01-01");
  });

  it("goes out without the menu when ETH is slow, fails or does not answer", async () => {
    const slow = await setup({ loadMenu: () => new Promise(() => undefined), menuTimeoutMs: 5 }).get("/en");
    const failing = await setup({ loadMenu: async () => Promise.reject(new Error("down")) }).get("/en");
    const silent = await setup({ loadMenu: async () => menuOf([], false) }).get("/en");

    for (const { response, root, cache } of [slow, failing, silent]) {
      expect(response.status).toBe(200);
      expect(root).toContain('role="status"');
      expect(root).not.toContain("Rindsragout");
      expect(cache).toBe("public, max-age=0, s-maxage=15");
    }
  });

  it("opens on the plain heading when the picker is off", async () => {
    const { root } = await setup({ isPickerEnabled: () => false }).get("/en");

    expect(root).toContain("Rindsragout");
    expect(root).not.toContain('id="ask-title"');
  });

  it("keeps a dish name from closing the data block or adding markup", async () => {
    const evil = "</script><script>alert(1)</script> $& $'";
    const { body } = await setup({ loadMenu: async () => menuOf([dish(evil, "Archimedes")]) }).get("/en");

    expect(body).not.toContain("<script>alert(1)");
    const state = /<script id="initial-state" type="application\/json">(.*?)<\/script>/s.exec(body)?.[1] ?? "";
    expect(JSON.parse(state).menu.data.meals[0].name).toBe(evil);
  });
});

describe("a mensa page from the server", () => {
  it("lists only that mensa's dishes, under its own title", async () => {
    const { body, root } = await setup().get("/api/page?path=/en/mensa/polyterrasse");

    expect(body).toContain("<title>Mensa Polyterrasse: today's menu | MensaMatch</title>");
    expect(root).toContain("Rindsragout");
    expect(root).not.toContain("Ramen");
  });

  it("says so when the mensa has no menu that day", async () => {
    const { root } = await setup().get("/en/mensa/octavo");

    expect(root).toContain("Octavo has no menu on this day");
  });

  const POLYTERRASSE = {
    name: "Mensa Polyterrasse",
    campus: "Zentrum",
    hours: "11:15-14:00",
    dinnerHours: "17:30-19:30",
    place: { features: ["terrace"], payments: ["TWINT Mobile App"], building: "MM", floor: "B", address: "Leonhardstrasse 34, 8092 Zürich" },
  };
  const closedDay = { ...menuOf([]), closed: [POLYTERRASSE] };

  it("still says where a mensa without a menu is, when it usually serves and how to pay", async () => {
    const { root } = await setup({ loadMenu: async () => closedDay }).get("/en/mensa/polyterrasse");

    expect(root).toContain("Mensa Polyterrasse has no menu on this day");
    expect(root).toContain("Leonhardstrasse 34, 8092 Zürich");
    expect(root).toContain("Building MM, floor B");
    expect(root).toContain("Usually serves");
    expect(root).toContain("11:15 to 14:00, dinner 17:30 to 19:30");
    expect(root).toContain("TWINT");
    expect(root).toContain("Terrace");
  });

  it("says it in German on the German page", async () => {
    const { root } = await setup({ loadMenu: async () => closedDay }).get("/de/mensa/polyterrasse");

    expect(root).toContain("11:15 bis 14:00, Abendessen 17:30 bis 19:30");
    expect(root).toContain("Gebäude MM, Stock B");
  });

  it("shows no empty lines when ETH's list of mensas did not arrive", async () => {
    const closed = [{ name: "Octavo", campus: "Oerlikon", hours: "11:30-13:30", dinnerHours: "" }];
    const { root } = await setup({ loadMenu: async () => ({ ...menuOf([]), closed }) }).get("/en/mensa/octavo");

    expect(root).toContain("11:30 to 13:30");
    expect(root).not.toContain("Address");
    expect(root).not.toContain("Pay with");
  });

  it("gives the address of a mensa that serves, too", async () => {
    const meals = [{ ...dish("Rindsragout", "Mensa Polyterrasse"), place: POLYTERRASSE.place }];
    const { root } = await setup({ loadMenu: async () => menuOf(meals) }).get("/en/mensa/polyterrasse");

    expect(root).toContain("Leonhardstrasse 34, 8092 Zürich");
    expect(root).not.toContain("Usually serves");
  });

  it.each(["/en/mensa/nope", "/fr", "/en/../secret", "/en/mensa/"])("answers 404 for %s without loading a menu", async (path) => {
    const { deps, get } = setup();

    expect((await get(`/api/page?path=${encodeURIComponent(path)}`)).response.status).toBe(404);
    expect(deps.loadMenu).not.toHaveBeenCalled();
  });
});

describe("how it works, written at build time", () => {
  it.each(["en", "de"] as const)("has its whole text in the %s HTML, with nothing left for a script to fill in", async (lang) => {
    const body = await renderStaticPage(TEMPLATE, lang, "/how-it-works");
    const text = MESSAGES[lang];

    expect(body).toContain(`<html lang="${lang}">`);
    expect(body).toMatch(/<h1[^>]*>/);
    for (const part of [text.techTitle, text.trip.title, text.finishedTitle]) expect(body).toContain(part.replace(/'/g, "&#x27;"));
    expect(body).not.toContain('<div id="root"></div>');
    // The page allows no inline scripts, so none may be needed to put the text in place.
    expect(body).not.toContain("<script");
    expect(body).not.toContain("<template");
  });

  it("shows only the first step of the laptop scene until the script takes over", async () => {
    const body = await renderStaticPage(TEMPLATE, "en", "/how-it-works");
    const panels = body.match(/class="trip-panel[^"]*"/g) ?? [];

    expect(panels).toHaveLength(MESSAGES.en.trip.steps.length);
    expect(panels.filter((panel) => !panel.includes("invisible"))).toHaveLength(1);
  });
});

describe("the list of mensa pages", () => {
  it("covers every ETH mensa the menu route knows, dinner included, on the right campus", () => {
    for (const location of ETH_LOCATIONS) {
      expect(`ETH ${mensaByLocation(location.name)?.campus}`, location.name).toBe(location.address);
    }
    expect(new Set(MENSAS.map((mensa) => mensa.slug)).size).toBe(MENSAS.length);
  });
});

describe("the settings cookie", () => {
  it("brings settings back as saved, and is dropped for the defaults", () => {
    expect(preferencesFromCookie(cookieOf(VEGAN))).toEqual(VEGAN);
    expect(preferencesCookie(DEFAULT_PREFERENCES)).toContain("Max-Age=0");
  });

  it.each([null, "", "other=1", `${PREFERENCES_COOKIE}=%E0%A4%A`, `${PREFERENCES_COOKIE}=%7Bbroken`, `${PREFERENCES_COOKIE}=%5B%5D`])("ignores %j", (header) => {
    expect(preferencesFromCookie(header)).toBeNull();
  });

  it("has the name vercel.json sends to the page that is never stored", () => {
    const keys = vercelConfig.rewrites.flatMap((rewrite) => rewrite.has?.map((condition) => condition.key) ?? []);

    expect(new Set(keys)).toEqual(new Set([PREFERENCES_COOKIE]));
  });
});

describe("rememberGood", () => {
  it("lets requests that arrive together share one load", async () => {
    const load = vi.fn(async () => "week");
    const cached = rememberGood(load, () => true);

    expect(await Promise.all([cached("a"), cached("a")])).toEqual(["week", "week"]);
    expect(load).toHaveBeenCalledTimes(1);
  });

  it("tries again after a load that threw", async () => {
    const load = vi.fn(async () => "week").mockRejectedValueOnce(new Error("down"));
    const cached = rememberGood(load, () => true);

    await expect(cached("a")).rejects.toThrow("down");
    expect(await cached("a")).toBe("week");
  });
});

describe("createMenuCache", () => {
  it("asks once within five minutes, and again after a day ETH did not answer for", async () => {
    let clock = 0;
    const load = vi.fn(async (date: string) => menuOf([], date !== "down"));
    const cached = createMenuCache(load, () => clock);

    await cached("up");
    await cached("up");
    expect(load).toHaveBeenCalledTimes(1);
    clock = 5 * 60 * 1000;
    await cached("up");
    expect(load).toHaveBeenCalledTimes(2);
    await cached("down");
    await cached("down");
    expect(load).toHaveBeenCalledTimes(4);
  });
});

describe("a shared dish link", () => {
  const PHOTO = "https://idapps.ethz.ch/cookpit-pub-services/v1/images/71795?client-id=ethz-wcms";
  const withPhoto = { ...dish("Ramen", "Archimedes"), image_url: PHOTO, description: "Nudeln | Ei" };

  it("shows the dish, its mensa, the day and its photo in the chat it is pasted into", async () => {
    const { body } = await setup({ loadMenu: vi.fn(async () => menuOf([withPhoto])) }).get("/en?day=2026-12-22&dish=Archimedes-Ramen");

    expect(body).toContain('<meta property="og:title" content="Ramen at Archimedes (Zentrum)" />');
    expect(body).toContain("Tuesday, 22 December. Nudeln, Ei. CHF Student 7.50");
    expect(body).toContain(`<meta property="og:image" content="${PHOTO.replace("&", "&amp;")}" />`);
  });

  it("falls back to the site's card for a dish that is not on the menu", async () => {
    const { body } = await setup().get("/en?day=2026-12-22&dish=Mensa-Gone");

    expect(body).toContain("og-image.png");
    expect(body).not.toContain("Gone at");
  });

  it("keeps the site's card when the dish has no photo of ETH's own", async () => {
    const { body } = await setup().get("/de?day=2026-12-22&dish=Archimedes-Ramen");

    expect(body).toContain('content="Ramen im Archimedes (Zentrum)"');
    expect(body).toContain("og-image.png");
  });
});
