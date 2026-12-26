/**
 * In the app, the page follows the text size set on the iPhone (Settings, Accessibility, Display & Text Size).
 * iOS hands that size to web pages as the font "-apple-system-body". Every size in the design is in rem, so scaling
 * the page's base size scales the text and the controls around it together.
 */
const SYSTEM_TEXT = "-apple-system-body";
/** iOS body text at the standard setting, which stands for the design's own sizes. */
const STANDARD_BODY_PX = 17;
/** Smaller settings keep the design's sizes: below them buttons get hard to hit, and iOS zooms into text fields. */
const MIN_SCALE = 1;
/** The largest accessibility settings go up to 3.1; past 2, a phone fits only a word or two on a line. */
const MAX_SCALE = 2;
/** From here on, rows that sit side by side stack (the "big:" variant in tailwind.config.ts). */
const LARGE_FROM = 1.2;

export function textScale(bodyTextPx: number): number {
  if (!(bodyTextPx > 0)) return MIN_SCALE;
  return Math.min(Math.max(bodyTextPx / STANDARD_BODY_PX, MIN_SCALE), MAX_SCALE);
}

/** Sets the page's base size from the iPhone's text size, now and whenever it changes. */
export function followSystemTextSize(): void {
  if (!CSS.supports("font", SYSTEM_TEXT)) return;

  // An unseen line of system text: its size is the setting, and its height changes with it.
  const sample = document.createElement("div");
  sample.setAttribute("aria-hidden", "true");
  sample.style.cssText = `position:absolute;visibility:hidden;pointer-events:none;font:${SYSTEM_TEXT};height:1em;width:1em`;
  document.body.append(sample);

  const root = document.documentElement;
  const apply = () => {
    const scale = textScale(parseFloat(getComputedStyle(sample).fontSize));
    root.style.fontSize = `${scale * 100}%`;
    if (scale >= LARGE_FROM) root.dataset.text = "large";
    else delete root.dataset.text;
  };
  apply();
  new ResizeObserver(apply).observe(sample);
}
