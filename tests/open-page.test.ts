import type { MouseEvent } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { openPage } from "../src/lib/openPage";

const steps: string[] = [];
const navigate = vi.fn(() => void steps.push("navigate"));
const click = (over: Partial<MouseEvent<HTMLAnchorElement>> = {}) =>
  ({ button: 0, metaKey: false, ctrlKey: false, shiftKey: false, altKey: false, defaultPrevented: false, preventDefault: vi.fn(), ...over }) as unknown as MouseEvent<HTMLAnchorElement>;

interface Browser {
  isCalm?: boolean;
  hasTransitions?: boolean;
  sections?: string[];
}
const browser = ({ isCalm = false, hasTransitions = true, sections = [] }: Browser) => {
  vi.stubGlobal("window", { matchMedia: () => ({ matches: isCalm }), scrollTo: (to: ScrollToOptions) => void steps.push(`scroll ${to.left},${to.top} ${to.behavior}`) });
  vi.stubGlobal("document", {
    getElementById: (id: string) => (sections.includes(id) ? { scrollIntoView: (how: ScrollIntoViewOptions) => void steps.push(`show ${id} ${how?.behavior}`) } : null),
    ...(hasTransitions && { startViewTransition: (update: () => void) => { steps.push("animate"); update(); } }),
  });
};

describe("opening a page from a link", () => {
  beforeEach(() => {
    steps.length = 0;
    navigate.mockClear();
  });

  it("starts at the top, inside the animation", () => {
    browser({});
    openPage(click(), "/en/you", navigate);

    expect(steps).toEqual(["animate", "navigate", "scroll 0,0 instant"]);
  });

  it("starts at the top with reduced motion, without an animation", () => {
    browser({ isCalm: true });
    const event = click();
    openPage(event, "/en/you", navigate);

    expect(event.preventDefault).toHaveBeenCalled();
    expect(steps).toEqual(["navigate", "scroll 0,0 instant"]);
  });

  it("starts at the top in a browser without view transitions", () => {
    browser({ hasTransitions: false });
    openPage(click(), "/en/you", navigate);

    expect(steps).toEqual(["navigate", "scroll 0,0 instant"]);
  });

  it("still ends at the section the address names", () => {
    browser({ isCalm: true, sections: ["menus"] });
    openPage(click(), "/en#menus", navigate);

    expect(steps).toEqual(["navigate", "scroll 0,0 instant", "show menus instant"]);
  });

  it("leaves new tabs, and clicks already handled, alone", () => {
    browser({ isCalm: true });
    openPage(click({ metaKey: true }), "/en/you", navigate);
    openPage(click({ defaultPrevented: true }), "/en/you", navigate);

    expect(steps).toEqual([]);
  });
});
