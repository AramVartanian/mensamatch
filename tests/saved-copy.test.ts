import { describe, expect, it, vi } from "vitest";
import { createSavedCopy, type CopyStore } from "../server/saved-copy";

const MINUTE = 60_000;
const isList = (value: unknown): value is string[] => Array.isArray(value);

function setup(load: (key: string, timeoutMs: number) => Promise<string[] | null>, overrides: Partial<CopyStore> = {}) {
  const entries = new Map<string, unknown>();
  const store: CopyStore = {
    get: async (key) => entries.get(key) ?? null,
    set: async (key, value) => void entries.set(key, value),
    ...overrides,
  };
  let clock = 0;
  const background: Promise<unknown>[] = [];
  const loading = vi.fn(load);
  const onProblem = vi.fn();
  const copy = createSavedCopy({
    name: "week",
    store,
    load: loading,
    isValid: isList,
    hasContent: (value) => value.length > 0,
    now: () => clock,
    inBackground: (work) => void background.push(work),
    onProblem,
    storeTimeoutMs: 5,
  });
  return { copy, loading, onProblem, wait: (ms: number) => { clock += ms; }, settle: () => Promise.all(background) };
}

describe("createSavedCopy", () => {
  it("asks the source once, then answers from the copy", async () => {
    const { copy, loading, settle } = setup(async () => ["Ramen"]);

    expect(await copy.get("a")).toEqual(["Ramen"]);
    await settle();
    expect(await copy.get("a")).toEqual(["Ramen"]);
    expect(loading).toHaveBeenCalledTimes(1);
  });

  it("answers from an old copy at once and renews it in the background", async () => {
    let dish = "Ramen";
    const { copy, wait, settle } = setup(async () => [dish]);
    await copy.refresh("a");
    dish = "Curry";
    wait(61 * MINUTE);

    expect(await copy.get("a")).toEqual(["Ramen"]);
    await settle();
    expect(await copy.get("a")).toEqual(["Curry"]);
  });

  it.each([["does not answer", null], ["suddenly sends an empty list", []]])("keeps the last good copy when the source %s", async (_case, answer) => {
    let next: string[] | null = ["Ramen"];
    const { copy } = setup(async () => next);
    await copy.refresh("a");
    next = answer;

    expect(await copy.refresh("a")).toBe(false);
    expect(await copy.get("a")).toEqual(["Ramen"]);
  });

  it("never lets an empty answer replace a good copy, even when the store could not be read", async () => {
    const entries = new Map<string, unknown>();
    let isReadable = true;
    let next = ["Ramen"];
    const { copy, settle } = setup(async () => next, {
      get: async (key) => (isReadable ? (entries.get(key) ?? null) : null),
      set: async (key, value) => void entries.set(key, value),
    });
    await copy.refresh("a");
    isReadable = false;
    next = [];
    await copy.refresh("a");
    await copy.get("a");
    await settle();
    isReadable = true;

    expect(await copy.get("a")).toEqual(["Ramen"]);
  });

  it.each<[string, CopyStore["set"]]>([
    ["is lost without an error", async () => undefined],
    ["never finishes", () => new Promise(() => undefined)],
  ])("does not count a save that %s", async (_case, set) => {
    const { copy, onProblem } = setup(async () => ["Ramen"], { set });

    expect(await copy.refresh("a")).toBe(false);
    expect(onProblem).toHaveBeenCalled();
  });

  it("saves an empty list when there was nothing before", async () => {
    const { copy } = setup(async () => []);

    expect(await copy.refresh("a")).toBe(true);
  });

  it.each<[string, Partial<CopyStore>]>([
    ["fails", { get: async () => Promise.reject(new Error("store down")) }],
    ["never answers", { get: () => new Promise(() => undefined) }],
    ["holds something unreadable", { get: async () => ({ value: "old format", savedAt: 0 }) }],
  ])("asks the source when the store %s", async (_case, overrides) => {
    const { copy } = setup(async () => ["Ramen"], overrides);

    expect(await copy.get("a")).toEqual(["Ramen"]);
  });

  it("still answers when saving fails, and reports it", async () => {
    const { copy, onProblem, settle } = setup(async () => ["Ramen"], { set: async () => Promise.reject(new Error("full")) });

    expect(await copy.get("a")).toEqual(["Ramen"]);
    await settle();
    expect(onProblem).toHaveBeenCalled();
    expect(await copy.refresh("a")).toBe(false);
  });

  it("gives the source longer when no visitor is waiting", async () => {
    const { copy, loading } = setup(async () => null);
    await copy.get("a");
    await copy.refresh("a");

    const [visitor, scheduled] = loading.mock.calls.map(([, timeoutMs]) => timeoutMs);
    expect(scheduled).toBeGreaterThan(visitor);
  });

  it("works without a store", async () => {
    const copy = createSavedCopy({ name: "week", store: null, load: async () => ["Ramen"], isValid: isList, hasContent: () => true });

    expect(await copy.get("a")).toEqual(["Ramen"]);
    expect(await copy.refresh("a")).toBe(false);
  });
});
