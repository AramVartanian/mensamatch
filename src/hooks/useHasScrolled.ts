import { useEffect, useState } from "react";

/** True once the page has scrolled past `threshold` pixels. Passive listener, state only changes when the answer flips. */
export function useHasScrolled(threshold: number): boolean {
  const [hasScrolled, setHasScrolled] = useState(false);
  useEffect(() => {
    const check = () => setHasScrolled(window.scrollY > threshold);
    check();
    window.addEventListener("scroll", check, { passive: true });
    return () => window.removeEventListener("scroll", check);
  }, [threshold]);
  return hasScrolled;
}
