import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const line = (name: string) => ({ name: "Home", meal: { name, "meal-price-array": [{ "customer-group-desc-short": "Stud.", price: 7 }] } });
const rota = (facilityId: number, lines: unknown[]) => ({
  "facility-id": facilityId,
  "valid-from": "2026-12-21",
  "valid-to": "2026-12-27",
  "day-of-week-array": [{ "day-of-week-code": 4, "opening-hour-array": [{ "meal-time-array": [{ name: "Mittag", "line-array": lines }] }] }],
});

type Upstream = () => Response;
const json = (body: unknown): Upstream => () => new Response(JSON.stringify(body));
const down: Upstream = () => new Response("", { status: 503 });

/** The route with fresh memory, and ETH's two systems answering as given. */
async function route(rotas: Upstream, facilities: Upstream = json({ "facility-array": [] })) {
  vi.resetModules();
  const upstream = vi.fn(async (url: string | URL) => (String(url).includes("weeklyrotas") ? rotas() : facilities()));
  vi.stubGlobal("fetch", upstream);
  const { GET } = await import("../api/meals");
  const get = async (query: string) => {
    const response = await GET(new Request(`https://menus.test/api/meals${query}`));
    return { status: response.status, cache: response.headers.get("cache-control") ?? "", body: await response.json() };
  };
  return { get, upstream };
}
const names = (body: { meals: { name: string }[] }) => body.meals.map(({ name }) => name).sort();

describe("GET /api/meals", () => {
  beforeEach(() => {
    vi.useFakeTimers({ now: new Date("2026-12-24T09:00:00Z"), toFake: ["Date"] });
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

  it("gives today's dishes when no day is asked for", async () => {
    const { get } = await route(json({ "weekly-rota-array": [rota(8, [line("Ramen")])] }));
    const { status, body } = await get("");

    expect(status).toBe(200);
    expect(body.date).toBe("2026-12-24");
    expect(names(body)).toEqual(["Ramen"]);
  });

  it.each(["2026-12-10", "2027-06-01", "nonsense", "2026-12-32"])("refuses %s instead of answering with today, and asks ETH nothing", async (date) => {
    const { get, upstream } = await route(json({ "weekly-rota-array": [rota(8, [line("Ramen")])] }));

    expect((await get(`?date=${date}`)).status).toBe(400);
    expect(upstream).not.toHaveBeenCalled();
  });

  it("leaves out one broken line and keeps every other dish", async () => {
    const { get } = await route(json({ "weekly-rota-array": [null, rota(8, [null, line("Ramen")]), rota(3, [line("Curry")])] }));
    const { body } = await get("");

    expect(names(body)).toEqual(["Curry", "Ramen"]);
    expect(body.closed.map(({ name }: { name: string }) => name)).not.toContain("Clausiusbar");
  });

  it.each([["does not answer", down], ["sends something without a menu list", json({ error: "maintenance" })]])("says so when ETH %s, and keeps that answer only briefly", async (_case, rotas) => {
    const { get } = await route(rotas);
    const { body, cache } = await get("");

    expect(body.sources.eth).toBe(false);
    expect(cache).toBe("public, s-maxage=15");
  });

  it("counts an empty list as a closed day, not as a failure", async () => {
    const { get } = await route(json({ "weekly-rota-array": [] }));

    expect((await get("")).body).toMatchObject({ meals: [], sources: { eth: true } });
  });

  it("still shows the known mensas when ETH's list of mensas is down", async () => {
    const { get } = await route(json({ "weekly-rota-array": [rota(8, [line("Ramen")])] }), down);

    expect(names((await get("")).body)).toEqual(["Ramen"]);
  });

  it("asks ETH once for many requests about the same week", async () => {
    const { get, upstream } = await route(json({ "weekly-rota-array": [rota(8, [line("Ramen")])] }));
    for (const query of ["?x=1", "?x=2", "?date=2026-12-23"]) await get(query);

    expect(upstream.mock.calls.filter(([url]) => String(url).includes("weeklyrotas"))).toHaveLength(1);
  });

  it("keeps a menu only briefly when ETH's list of mensas did not load, as some mensas may be missing", async () => {
    const { get } = await route(json({ "weekly-rota-array": [rota(8, [line("Ramen")])] }), down);
    const { cache, body } = await get("");

    expect(names(body)).toEqual(["Ramen"]);
    expect(cache).toContain("s-maxage=300");
  });

  // No UZH system answers in these tests, so with a key set, asking for its menus fails.
  it.each([
    ["for half an hour while UZH is not set up", "", "s-maxage=1800"],
    ["only briefly when UZH is set up but does not answer", "test-key", "s-maxage=300"],
  ])("keeps this week's menu %s", async (_case, key, expected) => {
    vi.stubEnv("ZFV_API_KEY", key);
    const mensas = json({ "facility-array": [{ "facility-id": 8, "facility-name": "Clausiusbar" }] });
    const { get } = await route(json({ "weekly-rota-array": [rota(8, [line("Ramen")])] }), mensas);
    const { cache, body } = await get("");

    expect(body.sources).toEqual({ eth: true, uzh: false });
    expect(cache).toContain(expected);
  });
});
