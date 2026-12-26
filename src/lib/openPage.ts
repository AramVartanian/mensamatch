import type { MouseEvent } from "react";
import { flushSync } from "react-dom";
import type { To } from "react-router-dom";

/** Plain left clicks only; a new tab or window stays the browser's business. */
const isPlainClick = (event: MouseEvent<HTMLAnchorElement>) =>
  event.button === 0 && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey;

const sectionOf = (to: To): string | undefined => (typeof to === "string" ? to.split("#")[1] : to.hash?.slice(1));

/**
 * Opens a page from a click on its link. The new page starts at its top, or at the section its address names.
 * The old page fades into the new one, except with reduced motion or in a browser that cannot do it.
 */
export function openPage(event: MouseEvent<HTMLAnchorElement>, to: To, navigate: (to: To) => void): void {
  if (event.defaultPrevented || !isPlainClick(event)) return;
  event.preventDefault();
  const showPage = () => {
    // The page has to be there before scrolling, and the browser has to note the old page's position first.
    flushSync(() => navigate(to));
    // Instant, because the page scrolls smoothly by default, and a finger's leftover momentum cancels a smooth scroll.
    window.scrollTo({ left: 0, top: 0, behavior: "instant" });
    const section = sectionOf(to);
    if (section) document.getElementById(section)?.scrollIntoView({ behavior: "instant" });
  };
  const canAnimate = typeof document.startViewTransition === "function" && !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (canAnimate) document.startViewTransition(showPage);
  else showPage();
}
