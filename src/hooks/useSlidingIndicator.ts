import { useLayoutEffect, useRef, useState, type CSSProperties, type RefObject } from "react";

interface Indicator<T extends HTMLElement> {
  rootRef: RefObject<T>;
  /** goes on the moving background; empty until the chosen option has been measured */
  style: CSSProperties;
}

/**
 * A background that slides to whichever child matches `activeSelector`. It snaps into place on the first
 * measure and glides after that, so a page load does not show it sliding in from the edge.
 */
export function useSlidingIndicator<T extends HTMLElement>(activeSelector: string, key: string): Indicator<T> {
  const rootRef = useRef<T>(null);
  const hasMeasured = useRef(false);
  const [box, setBox] = useState<{ x: number; y: number; width: number; height: number } | null>(null);

  useLayoutEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    const measure = () => {
      const active = root.querySelector<HTMLElement>(activeSelector);
      setBox(active ? { x: active.offsetLeft, y: active.offsetTop, width: active.offsetWidth, height: active.offsetHeight } : null);
    };
    measure();
    // Late fonts and layout changes move the options, so the background follows them.
    const observer = new ResizeObserver(measure);
    observer.observe(root);
    Array.from(root.children).forEach((child) => observer.observe(child));
    return () => observer.disconnect();
  }, [activeSelector, key]);

  useLayoutEffect(() => {
    if (!box || hasMeasured.current) return;
    const frame = requestAnimationFrame(() => {
      hasMeasured.current = true;
    });
    return () => cancelAnimationFrame(frame);
  }, [box]);

  const style: CSSProperties = box
    ? {
        width: box.width,
        height: box.height,
        transform: `translate(${box.x}px, ${box.y}px)`,
        transitionProperty: hasMeasured.current ? "transform, width, height" : "none",
        transitionTimingFunction: "var(--ease-glide)",
        willChange: "transform",
      }
    : { opacity: 0 };

  return { rootRef, style };
}
