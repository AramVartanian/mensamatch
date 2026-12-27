// Renders the menu pages on the server: the start page and the page of each mensa, in both languages.
// How it works never changes between releases, so the build writes it to a file with renderStaticPage.
// Built into build-server/ by `npm run build`; api/page.ts wires in the real menu source.
import { Writable } from "node:stream";
import React from "react";
import { renderToPipeableStream, renderToString } from "react-dom/server";
import { StaticRouter } from "react-router-dom/server";
import App, { createQueryClient } from "@/App";
import { isLang, type Lang } from "@/lib/i18n";
import { splitLangPath } from "@/lib/langPath";
import { mensaOfPath } from "@/lib/mensas";
import { parseMenu, secondsUntilDayChanges, startDay, zurichNow, type MenuResponse, type ZurichNow } from "@/lib/menu";
import { askedDay, dayAfterClosed } from "@/lib/menuDay";
import { DEFAULT_PREFERENCES, preferencesFromCookie } from "@/lib/preferences";
import { dishPreview } from "@/lib/dishPreview";
import { renderPageHtml } from "@/lib/seoPages";
import { INITIAL_STATE_ID, serializeState, type InitialState } from "./initialState";

export interface PageDeps {
  /** the built index.html */
  template: string;
  /** one day's menu as the menu route returns it */
  loadMenu(date: string): Promise<unknown>;
  isPickerEnabled(): boolean;
  /** the clock, in milliseconds */
  now(): number;
  log(event: Record<string, unknown>): void;
  /** longest wait for the menu before the page goes out without it */
  menuTimeoutMs?: number;
}

const DEFAULT_MENU_TIMEOUT_MS = 2_500;
const SHARED_SECONDS = 300;
/** A page without its menu is kept only briefly, so the next visitor soon gets a full one. */
const INCOMPLETE_SECONDS = 15;
const NOT_STORED = "private, no-store";
const EMPTY_ROOT = '<div id="root"></div>';

interface LoadedDay {
  menu: InitialState["menu"];
  skippedTo: string | null;
}
const NOT_LOADED: LoadedDay = { menu: null, skippedTo: null };

/** The menu to show: the asked day, or the first day from the opening day on that has one. The same rule as useMenuDay. */
async function loadDay(deps: PageDeps, now: ZurichNow, requested: string | null): Promise<LoadedDay> {
  const load = async (day: string): Promise<MenuResponse> => parseMenu(await deps.loadMenu(day));
  const loaded = (day: string, data: MenuResponse, skippedTo: string | null): LoadedDay => ({ menu: { day, data, loadedAt: deps.now() }, skippedTo });

  const asked = askedDay(requested, now.date);
  if (asked) {
    const data = await load(asked);
    return data.sources.eth ? loaded(asked, data, null) : NOT_LOADED;
  }

  const openingDay = startDay(now);
  let day = openingDay;
  for (;;) {
    const data = await load(day);
    if (!data.sources.eth) return NOT_LOADED;
    const next = dayAfterClosed(data, day, openingDay);
    if (!next) return loaded(day, data, day === openingDay ? null : day);
    day = next;
  }
}

/** The day's menu, or nothing when it takes too long or fails. The browser then loads it, as it does on every other page. */
async function loadDayInTime(deps: PageDeps, now: ZurichNow, requested: string | null): Promise<LoadedDay> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<LoadedDay>((resolve) => {
    timer = setTimeout(() => {
      deps.log({ event: "pageShellmenu_timeout" });
      resolve(NOT_LOADED);
    }, deps.menuTimeoutMs ?? DEFAULT_MENU_TIMEOUT_MS);
  });
  const load = loadDay(deps, now, requested).catch((error: unknown) => {
    deps.log({ event: "pageShellmenu_failed", errorName: error instanceof Error ? error.name : "unknown" });
    return NOT_LOADED;
  });
  try {
    return await Promise.race([load, timeout]);
  } finally {
    clearTimeout(timer);
  }
}

const appAt = (location: string, initial: InitialState | null) => (
  <React.StrictMode>
    <StaticRouter location={location}>
      <App queryClient={createQueryClient(initial)} initial={initial} />
    </StaticRouter>
  </React.StrictMode>
);

const renderApp = (location: string, initial: InitialState): string => renderToString(appAt(location, initial));

/** Like renderApp, but waits for pages that load on demand, which renderToString would leave empty. */
function renderAppWhole(location: string): Promise<string> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    const collect = new Writable({
      write(chunk, _encoding, done) {
        chunks.push(Buffer.from(chunk));
        done();
      },
      final(done) {
        resolve(Buffer.concat(chunks).toString("utf8"));
        done();
      },
    });
    const stream = renderToPipeableStream(appAt(location, null), {
      onAllReady: () => stream.pipe(collect),
      onShellError: reject,
      onError: reject,
    });
  });
}

/** The full HTML of a page that needs no menu, with its text in place. The build writes it to a file. */
export async function renderStaticPage(template: string, lang: Lang, page: string): Promise<string> {
  const app = await renderAppWhole(`/${lang}${page}`);
  return renderPageHtml(template, lang, page).replace(EMPTY_ROOT, () => `<div id="root">${app}</div>`);
}

const html = (body: string, status: number, cacheControl: string): Response =>
  new Response(body, { status, headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": cacheControl } });

/** How long everyone may share this page. It never outlives the day it shows. */
function sharedCacheControl(minutes: number, hasMenu: boolean): string {
  if (!hasMenu) return `public, max-age=0, s-maxage=${INCOMPLETE_SECONDS}`;
  const untilDayChanges = secondsUntilDayChanges(minutes);
  const fresh = Math.min(SHARED_SECONDS, untilDayChanges);
  return `public, max-age=0, s-maxage=${fresh}, stale-while-revalidate=${untilDayChanges - fresh}`;
}

interface PageAddress {
  lang: Lang;
  /** the page inside the language: "/" or "/mensa/<slug>" */
  page: string;
}

function readAddress(path: string): PageAddress | null {
  const { lang, rest } = splitLangPath(path);
  if (!lang || !isLang(lang)) return null;
  return rest === "/" || mensaOfPath(rest) ? { lang, page: rest } : null;
}

export function createPageHandler(deps: PageDeps): (request: Request) => Promise<Response> {
  return async (request) => {
    const url = new URL(request.url);
    const address = readAddress(url.searchParams.get("path") ?? url.pathname);
    // The app shows its own "not on the menu" page; the status tells search engines not to keep the address.
    if (!address) return html(deps.template, 404, NOT_STORED);

    const { lang, page } = address;
    const shell = renderPageHtml(deps.template, lang, page);
    try {
      const own = preferencesFromCookie(request.headers.get("cookie"));
      const now = zurichNow(new Date(deps.now()));
      const day = url.searchParams.get("day");
      const initial: InitialState = {
        now,
        ...(await loadDayInTime(deps, now, day)),
        isPickerEnabled: deps.isPickerEnabled(),
        preferences: own ?? DEFAULT_PREFERENCES,
      };
      const search = day ? `?${new URLSearchParams({ day }).toString()}` : "";
      // A shared dish link shows that dish, with its photo, in the chat it is pasted into.
      const preview = initial.menu ? dishPreview(initial.menu.data.meals, url.searchParams.get("dish"), initial.menu.day, lang) : undefined;
      const pageShell = preview ? renderPageHtml(deps.template, lang, page, preview) : shell;
      const app = renderApp(`/${lang}${page === "/" ? "" : page}${search}`, initial);
      const state = `<script id="${INITIAL_STATE_ID}" type="application/json">${serializeState(initial)}</script>`;
      // A function as the replacement, so "$" in a dish name is not read as a pattern.
      const body = pageShell.replace(EMPTY_ROOT, () => `<div id="root">${app}</div>\n    ${state}`);
      return html(body, 200, own ? NOT_STORED : sharedCacheControl(now.minutes, initial.menu !== null));
    } catch (error) {
      deps.log({ event: "pageShellrender_failed", errorName: error instanceof Error ? error.name : "unknown", message: error instanceof Error ? error.message : "" });
      return html(shell, 200, NOT_STORED);
    }
  };
}
