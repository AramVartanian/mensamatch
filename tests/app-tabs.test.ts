import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { createElement, type ReactElement } from "react";
import { renderToString } from "react-dom/server";
import { StaticRouter } from "react-router-dom/server";
import { DEFAULT_PREFERENCES } from "../src/lib/preferences";
import { InitialStateProvider, type InitialState } from "../src/ssr/initialState";
import { beforeEach, describe, expect, it, vi } from "vitest";

const site = vi.hoisted(() => ({ isApp: true }));
vi.mock("../src/lib/site", async (original) => ({
  ...(await original<typeof import("../src/lib/site")>()),
  get IS_APP() {
    return site.isApp;
  },
}));

const { AppTabs } = await import("../src/components/AppTabs");
const { default: SiteFooter } = await import("../src/components/SiteFooter");
const { TopBar } = await import("../src/components/TopBar");
const { I18nProvider } = await import("../src/hooks/useI18n");
const { default: YourPage } = await import("../src/pages/YourPage");

const INITIAL = { now: { date: "2026-12-22", minutes: 600 }, skippedTo: null, menu: null, isPickerEnabled: true, preferences: DEFAULT_PREFERENCES } as InitialState;
const render = (location: string, element: ReactElement): string => {
  const page = createElement(InitialStateProvider, { value: INITIAL, children: createElement(I18nProvider, null, element) });
  return renderToString(createElement(StaticRouter, { location }, createElement(QueryClientProvider, { client: new QueryClient() }, page)));
};
/** The address of the tab marked as the open one, or null. */
const openTab = (html: string): string | null => {
  const link = html.match(/<a [^>]*aria-current="page"[^>]*>/)?.[0];
  return link?.match(/href="([^"]+)"/)?.[1] ?? null;
};

beforeEach(() => {
  site.isApp = true;
});

describe("the app's tab bar", () => {
  it("marks Menus as open on the menu and on a mensa's page", () => {
    expect(openTab(render("/en", createElement(AppTabs)))).toBe("/en");
    expect(openTab(render("/en/mensa/rice-up", createElement(AppTabs)))).toBe("/en");
  });

  it("marks Settings as open there, in the visitor's language", () => {
    const html = render("/de/you", createElement(AppTabs));

    expect(openTab(html)).toBe("/de/you");
    expect(html).toContain("Einstellungen");
    expect(html).not.toContain("Deine Seite");
  });

  it("marks nothing on other pages", () => {
    expect(openTab(render("/en/how-it-works", createElement(AppTabs)))).toBeNull();
  });

  it("is not on the website", () => {
    site.isApp = false;

    expect(render("/en", createElement(AppTabs))).toBe("");
  });
});

describe("the top bar", () => {
  it("leaves Settings, the language and the maker's links to the tab bar and the settings in the app", () => {
    const html = render("/en", createElement(TopBar));

    expect(html).not.toContain('href="/en/you"');
    expect(html).not.toContain('aria-label="Language"');
    expect(html).not.toContain("github.com");
    expect(html).not.toContain("/how-it-works");
    expect(html).toContain("eth-card");
  });

  it("keeps them on the website", () => {
    site.isApp = false;
    const html = render("/en", createElement(TopBar));

    expect(html).toContain('href="/en/you"');
    expect(html).toContain('aria-label="Language"');
    expect(html).toContain("github.com");
  });
});

describe("the page with favourites and settings", () => {
  const heading = (html: string) => html.match(/<h1[^>]*>([^<]*)</)?.[1];

  it("is called Settings in the app and ends with a small About part", () => {
    const html = render("/en/you", createElement(YourPage));
    const about = html.slice(html.indexOf(">About<"));

    expect(heading(html)).toBe("Settings");
    expect(html.match(/>Settings</g)).toHaveLength(1);
    expect(html).not.toContain("<footer");
    expect(about).toContain("/en/how-it-works");
    expect(about).toContain("github.com/AramVartanian/mensamatch");
    expect(about).toContain("Aram Vartanian");
    expect(about).not.toContain("linkedin.com");
  });

  it("stays Your page on the website, with the footer and without the About part", () => {
    site.isApp = false;
    const html = render("/en/you", createElement(YourPage));

    expect(heading(html)).toBe("Your page");
    expect(html).toContain("<footer");
    expect(html).not.toContain(">About<");
  });
});

describe("the footer", () => {
  it("is only on the website", () => {
    expect(render("/en", createElement(SiteFooter))).toBe("");
    site.isApp = false;
    expect(render("/en", createElement(SiteFooter))).toContain("Hi, I&#x27;m Aram.");
  });
});
