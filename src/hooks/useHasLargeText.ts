import { useSyncExternalStore } from "react";

const hasLargeText = () => document.documentElement.dataset.text === "large";

function subscribe(onChange: () => void) {
  const observer = new MutationObserver(onChange);
  observer.observe(document.documentElement, { attributeFilter: ["data-text"] });
  return () => observer.disconnect();
}

/** Whether the iPhone's text size is set well above the standard one (lib/textSize.ts). For layout, use "big:" instead. */
export const useHasLargeText = (): boolean => useSyncExternalStore(subscribe, hasLargeText, () => false);
