import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { followSystemTextSize, textScale } from "../src/lib/textSize";

describe("textScale", () => {
  it("keeps the design's sizes at the iPhone's standard text size", () => {
    expect(textScale(17)).toBe(1);
  });

  it("grows with the iPhone's text size", () => {
    expect(textScale(23)).toBeCloseTo(23 / 17);
    expect(textScale(28)).toBeCloseTo(28 / 17);
  });

  it("stops at twice the size, the most the layout has room for", () => {
    expect(textScale(53)).toBe(2);
  });

  it("does not go below the design's sizes, so buttons stay large enough to tap", () => {
    expect(textScale(14)).toBe(1);
  });

  it.each([0, -1, Number.NaN])("ignores a size that cannot be read (%s)", (size) => {
    expect(textScale(size)).toBe(1);
  });
});

describe("followSystemTextSize", () => {
  /** the iPhone's text size, as the page would read it */
  let bodyTextPx = 17;
  let onResize: () => void = () => undefined;
  let root: { style: { fontSize?: string }; dataset: { text?: string } };
  let added: unknown[];

  beforeEach(() => {
    bodyTextPx = 17;
    root = { style: {}, dataset: {} };
    added = [];
    vi.stubGlobal("document", {
      documentElement: root,
      createElement: () => ({ style: {}, setAttribute: () => undefined }),
      body: { append: (element: unknown) => added.push(element) },
    });
    vi.stubGlobal("CSS", { supports: () => true });
    vi.stubGlobal("getComputedStyle", () => ({ fontSize: `${bodyTextPx}px` }));
    vi.stubGlobal(
      "ResizeObserver",
      class {
        constructor(callback: () => void) {
          onResize = callback;
        }
        observe() {}
      },
    );
  });

  afterEach(() => vi.unstubAllGlobals());

  it("sets the page's base size from the iPhone's text size", () => {
    bodyTextPx = 34;
    followSystemTextSize();
    expect(root.style.fontSize).toBe("200%");
  });

  it("follows a change made while the app is open", () => {
    followSystemTextSize();
    expect(root.style.fontSize).toBe("100%");
    bodyTextPx = 25.5;
    onResize();
    expect(root.style.fontSize).toBe("150%");
  });

  it("marks large text, so rows can stack, and takes the mark away again", () => {
    bodyTextPx = 28;
    followSystemTextSize();
    expect(root.dataset.text).toBe("large");
    bodyTextPx = 17;
    onResize();
    expect(root.dataset.text).toBeUndefined();
  });

  it("changes nothing where the system text size does not exist", () => {
    vi.stubGlobal("CSS", { supports: () => false });
    followSystemTextSize();
    expect(root.style.fontSize).toBeUndefined();
    expect(added).toHaveLength(0);
  });
});
