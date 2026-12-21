import { describe, expect, test, vi } from "vitest";
import { MESSAGES, detectLang } from "../src/lib/i18n";
import { NO_FILTERS } from "../src/lib/menu";
import { fetchPickerEnabled, requestPicks, waitText } from "../src/lib/picker";
import { DEFAULT_PREFERENCES, readPreferences, writePreferences } from "../src/lib/preferences";

const REQUEST = { date: "2026-12-18", query: "vegan", role: "student" as const, filters: NO_FILTERS, language: "en" as const };
const json = (body: unknown, status = 200, headers: Record<string, string> = {}) => new Response(JSON.stringify(body), { status, headers });
const answering = (response: () => Response) => vi.fn(async () => response()) as unknown as typeof fetch;

describe("requestPicks", () => {
  test("posts the wish as JSON and returns the picks", async () => {
    const doFetch = answering(() => json({ status: "picks", picks: [{ code: "a", reason: "Vegan." }] }));

    const outcome = await requestPicks(REQUEST, doFetch);

    const [url, init] = vi.mocked(doFetch).mock.calls[0] as [string, RequestInit];
    expect(url).toBe("/api/recommend");
    expect(init.method).toBe("POST");
    expect(JSON.parse(init.body as string)).toEqual(REQUEST);
    expect(outcome).toEqual({ kind: "picks", picks: [{ code: "a", reason: "Vegan." }] });
  });

  test.each(["no_match", "off_topic", "no_menu"] as const)("passes on the %s answer", async (status) => {
    expect(await requestPicks(REQUEST, answering(() => json({ status })))).toEqual({ kind: status });
  });

  test("reads the wait from Retry-After when rate limited, with a default when it is missing", async () => {
    const limited = await requestPicks(REQUEST, answering(() => json({ error: "rate_limited" }, 429, { "retry-after": "42" })));
    const bare = await requestPicks(REQUEST, answering(() => json({ error: "rate_limited" }, 429)));

    expect(limited).toEqual({ kind: "rate_limited", retryAfterSeconds: 42 });
    expect(bare).toEqual({ kind: "rate_limited", retryAfterSeconds: 60 });
  });

  test("tells a switched-off picker apart from a failing one", async () => {
    expect(await requestPicks(REQUEST, answering(() => json({ error: "disabled" }, 503)))).toEqual({ kind: "disabled" });
    expect(await requestPicks(REQUEST, answering(() => json({ error: "unavailable" }, 503)))).toEqual({ kind: "failed" });
    expect(await requestPicks(REQUEST, answering(() => new Response("<html>bad gateway</html>", { status: 502 })))).toEqual({ kind: "failed" });
  });

  test.each([
    ["picks without a list", { status: "picks" }],
    ["more than three picks", { status: "picks", picks: Array.from({ length: 4 }, (_, i) => ({ code: `c${i}`, reason: "" })) }],
    ["an unknown status", { status: "chat", text: "As an AI..." }],
    ["a body that is not an object", "hello"],
  ])("treats %s as a failure", async (_label, body) => {
    expect(await requestPicks(REQUEST, answering(() => json(body)))).toEqual({ kind: "failed" });
  });

  test("treats a network error as a failure but lets a cancelled request throw", async () => {
    const offline = vi.fn(async () => {
      throw new TypeError("Failed to fetch");
    }) as unknown as typeof fetch;
    const cancelled = vi.fn(async () => {
      throw new DOMException("aborted", "AbortError");
    }) as unknown as typeof fetch;

    expect(await requestPicks(REQUEST, offline)).toEqual({ kind: "failed" });
    await expect(requestPicks(REQUEST, cancelled)).rejects.toThrow("aborted");
  });
});

describe("fetchPickerEnabled", () => {
  test("is true only when the server says so", async () => {
    expect(await fetchPickerEnabled(answering(() => json({ enabled: true })))).toBe(true);
    expect(await fetchPickerEnabled(answering(() => json({ enabled: false })))).toBe(false);
  });

  test("throws when the server cannot be asked, so one bad moment does not switch the picker off", async () => {
    const offline = vi.fn(async () => {
      throw new TypeError("Failed to fetch");
    }) as unknown as typeof fetch;

    await expect(fetchPickerEnabled(answering(() => json({}, 500)))).rejects.toThrow("status 500");
    await expect(fetchPickerEnabled(answering(() => json({ enabled: "yes" })))).rejects.toThrow();
    await expect(fetchPickerEnabled(offline)).rejects.toThrow("Failed to fetch");
  });
});

describe("detectLang", () => {
  test("picks German when the browser asks for German first, English otherwise", () => {
    expect(detectLang(["de-CH", "en"])).toBe("de");
    expect(detectLang(["en-US", "de"])).toBe("en");
    expect(detectLang([])).toBe("en");
  });

  test("has the same texts in German as in English", () => {
    expect(Object.keys(MESSAGES.de).sort()).toEqual(Object.keys(MESSAGES.en).sort());
  });
});

describe("waitText", () => {
  test("speaks in seconds, minutes or hours", () => {
    expect(waitText(45)).toBe("in 45 seconds");
    expect(waitText(180)).toBe("in 3 minutes");
    expect(waitText(7200)).toBe("in 2 hours");
  });
});

describe("preferences", () => {
  const store = (initial: string | null = null) => {
    let value = initial;
    return { getItem: () => value, setItem: (_key: string, next: string) => void (value = next) };
  };

  test("come back as saved", () => {
    const memory = store();
    const saved = { role: "staff" as const, filters: { diet: "vegan" as const, campuses: ["Zentrum"], maxPrice: 12, without: ["Soja"] }, showAllergens: false };

    expect(writePreferences(memory, saved)).toBe(true);

    expect(readPreferences(memory)).toEqual(saved);
  });

  test("fall back to the defaults when nothing is stored", () => {
    expect(readPreferences(store())).toEqual(DEFAULT_PREFERENCES);
    expect(DEFAULT_PREFERENCES).toEqual({ role: "student", filters: NO_FILTERS, showAllergens: true });
  });

  test("reads what was stored before the allergen filter and toggle existed, with no allergens ticked and allergens shown", () => {
    const older = '{"role":"staff","filters":{"diet":"vegan","campuses":["Zentrum"],"maxPrice":12}}';

    expect(readPreferences(store(older))).toEqual({ role: "staff", filters: { diet: "vegan", campuses: ["Zentrum"], maxPrice: 12, without: [] }, showAllergens: true });
  });

  test.each(["{broken", '{"role":"admin","filters":{"diet":"any","campuses":[],"maxPrice":null}}', '{"role":"student"}', "[]"])(
    "fall back to the defaults for stored text %j",
    (text) => {
      expect(readPreferences(store(text))).toEqual(DEFAULT_PREFERENCES);
    },
  );

  test("survive a browser that refuses storage", () => {
    const blocked = {
      getItem: () => {
        throw new Error("denied");
      },
      setItem: () => {
        throw new Error("denied");
      },
    };

    expect(readPreferences(blocked)).toEqual(DEFAULT_PREFERENCES);
    expect(writePreferences(blocked, DEFAULT_PREFERENCES)).toBe(false);
  });
});
