import { useEffect, useRef } from "react";
import { cn } from "@/lib/utils";

/**
 * Ported from WatchBear's landing page: a quiet grid of small squares that gathers at the left and right edges and
 * fades out of the middle, where the text is. As "page" it lies fixed behind the whole light page, grey squares
 * lighting up blue, and only where the window has room beside the menu. As "panel" it fills a blue panel. Squares drift in a slow wave and light up white around
 * the cursor, leaving a short trail. Phones have no side room, so there the grid covers the panel faintly and steps
 * aside around anything marked [data-pixel-avoid] ("text" hugs the lines of text). Pauses off screen and when the
 * tab is hidden; reduced motion draws one still frame.
 */

/** Grid pitch and square size in CSS pixels. */
const CELL = 18;
const SQUARE = 4;
const PHONE_CELL = 14;
const PHONE_SQUARE = 3;
const PHONE_WIDTH = 640;
/** Width of the calm middle column, as a share of the panel. */
const CALM_SHARE = 0.62;
/** Phones: how strong the grid is everywhere. */
const PHONE_FLOOR = 0.55;
const POINTER_RADIUS = 140;
/** How quickly a square lit by the cursor fades back, per frame. */
const DECAY = 0.94;
const FRAME_MS = 1000 / 40;
const AVOID_PADDING = 10;
const AVOID_FEATHER = 18;
const STILL_SECONDS = 4;

/** Width of the page's calm middle column, matched to the menu (max-w-6xl) with a little air. */
const PAGE_CONTENT_WIDTH = 1180;
/** Narrower windows have no room beside the menu, so the page grid stays off. */
const PAGE_MIN_WIDTH = 768;

type Variant = "panel" | "page";
type Rgb = readonly [number, number, number];
const COLOURS: Record<Variant, { base: Rgb; lit: Rgb; floor: number }> = {
  panel: { base: [196, 214, 250], lit: [255, 255, 255], floor: 0.12 },
  page: { base: [120, 136, 168], lit: [45, 88, 210], floor: 0.1 },
};

interface Rect {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

const smooth = (t: number) => t * t * (3 - 2 * t);

/** 0 inside the calm middle column, rising to 1 towards the edges. */
function sideStrength(x: number, width: number, variant: Variant): number {
  const fromCentre = Math.abs(x - width / 2);
  if (variant === "page") {
    const half = Math.min(PAGE_CONTENT_WIDTH, width * 0.82) / 2;
    return smooth(Math.min(1, Math.max(0, (fromCentre - half + 120) / 260)));
  }
  const half = (width * CALM_SHARE) / 2;
  return smooth(Math.min(1, Math.max(0, (fromCentre - half + 80) / 220)));
}

function avoidBoxes(element: Element): DOMRect[] {
  if (element.getAttribute("data-pixel-avoid") !== "text") return [element.getBoundingClientRect()];
  const range = document.createRange();
  range.selectNodeContents(element);
  return Array.from(range.getClientRects());
}

/** 1 far from every avoided box, 0 inside one. */
function clearance(x: number, y: number, rects: readonly Rect[]): number {
  let factor = 1;
  for (const r of rects) {
    const dx = Math.max(r.left - AVOID_PADDING - x, 0, x - r.right - AVOID_PADDING);
    const dy = Math.max(r.top - AVOID_PADDING - y, 0, y - r.bottom - AVOID_PADDING);
    factor = Math.min(factor, Math.min(1, Math.hypot(dx, dy) / AVOID_FEATHER));
  }
  return factor;
}

export function PixelGround({ variant = "panel", className }: { variant?: Variant; className?: string }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const panel = canvas?.parentElement;
    const context = canvas?.getContext("2d");
    if (!canvas || !panel || !context) return;
    const isPage = variant === "page";
    const { base: BASE, lit: LIT, floor: FLOOR } = COLOURS[variant];
    /** The page grid covers the window; the panel grid covers its panel. */
    const box = () => (isPage ? { left: 0, top: 0, width: window.innerWidth, height: window.innerHeight } : panel.getBoundingClientRect());

    const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;
    let width = 0;
    let height = 0;
    let cell = CELL;
    let square = SQUARE;
    let columns = 0;
    let rows = 0;
    /** per square: how strong the grid is there, from the panel's edges and the text it steps around */
    let strength = new Float32Array(0);
    let energy = new Float32Array(0);
    let pointer: { x: number; y: number } | null = null;
    let frame = 0;
    let lastDraw = 0;
    let isVisible = true;

    function measure() {
      const rect = box();
      const ratio = Math.min(window.devicePixelRatio || 1, 2);
      width = rect.width;
      height = rect.height;
      canvas!.width = Math.round(width * ratio);
      canvas!.height = Math.round(height * ratio);
      context!.setTransform(ratio, 0, 0, ratio, 0, 0);
      const isPhone = !isPage && width < PHONE_WIDTH;
      cell = isPhone ? PHONE_CELL : CELL;
      square = isPhone ? PHONE_SQUARE : SQUARE;
      columns = Math.ceil(width / cell);
      rows = Math.ceil(height / cell);
      const avoid = isPage ? [] : Array.from(panel!.querySelectorAll("[data-pixel-avoid]"))
        .flatMap(avoidBoxes)
        .map((r) => ({ left: r.left - rect.left, top: r.top - rect.top, right: r.right - rect.left, bottom: r.bottom - rect.top }));
      strength = new Float32Array(columns * rows);
      energy = new Float32Array(columns * rows);
      for (let column = 0; column < columns; column += 1) {
        const x = column * cell + cell / 2;
        const side = isPage && width < PAGE_MIN_WIDTH ? 0 : sideStrength(x, width, variant);
        for (let row = 0; row < rows; row += 1) {
          const y = row * cell + cell / 2;
          const base = isPhone ? Math.max(side, PHONE_FLOOR) : side;
          strength[row * columns + column] = base * clearance(x, y, avoid);
        }
      }
    }

    function draw(seconds: number) {
      context!.clearRect(0, 0, width, height);
      const offset = (cell - square) / 2;
      for (let column = 0; column < columns; column += 1) {
        const x = column * cell + offset;
        for (let row = 0; row < rows; row += 1) {
          const index = row * columns + column;
          const side = strength[index];
          if (side < 0.02) continue;
          const y = row * cell + offset;
          if (pointer) {
            const distance = Math.hypot(x - pointer.x, y - pointer.y);
            if (distance < POINTER_RADIUS) energy[index] = Math.max(energy[index], 1 - distance / POINTER_RADIUS);
          }
          energy[index] *= DECAY;
          const wave = 0.5 + 0.5 * Math.sin(column * 0.45 + row * 0.22 - seconds * 0.6) * Math.sin(row * 0.31 + seconds * 0.35);
          const ambient = wave > 0.72 ? (wave - 0.72) * 1.6 : 0;
          const base = side * (FLOOR + ambient * 0.5);
          const lit = energy[index] * side;
          if (base + lit < 0.02) continue;
          const mix = Math.min(1, lit * 1.4);
          const red = Math.round(BASE[0] + (LIT[0] - BASE[0]) * mix);
          const green = Math.round(BASE[1] + (LIT[1] - BASE[1]) * mix);
          const blue = Math.round(BASE[2] + (LIT[2] - BASE[2]) * mix);
          context!.fillStyle = `rgb(${red} ${green} ${blue} / ${Math.min(0.85, base + lit * 0.8)})`;
          context!.fillRect(x, y, square, square);
        }
      }
    }

    function loop(time: number) {
      frame = isVisible ? requestAnimationFrame(loop) : 0;
      if (time - lastDraw < FRAME_MS) return;
      lastDraw = time;
      draw(time / 1000);
    }

    function start() {
      if (reduceMotion) {
        draw(STILL_SECONDS);
        return;
      }
      if (!frame && isVisible) frame = requestAnimationFrame(loop);
    }

    function onPointerMove(event: PointerEvent) {
      if (event.pointerType !== "mouse") return;
      const rect = box();
      pointer = { x: event.clientX - rect.left, y: event.clientY - rect.top };
    }
    function onPointerLeave() {
      pointer = null;
    }

    // The hero changes height when the pick card replaces the ask bar, so the grid is laid out again on every resize.
    const resizeObserver = new ResizeObserver(() => {
      measure();
      if (reduceMotion) draw(STILL_SECONDS);
    });
    resizeObserver.observe(panel);
    // The page grid is the size of the window, which the panel observer does not see.
    const onWindowResize = () => {
      measure();
      if (reduceMotion) draw(STILL_SECONDS);
    };
    if (isPage) window.addEventListener("resize", onWindowResize);
    const visibilityObserver = new IntersectionObserver(([entry]) => {
      isVisible = entry.isIntersecting && document.visibilityState === "visible";
      if (isVisible) start();
    });
    visibilityObserver.observe(panel);
    const onVisibilityChange = () => {
      isVisible = document.visibilityState === "visible";
      if (isVisible) start();
    };
    document.addEventListener("visibilitychange", onVisibilityChange);
    panel.addEventListener("pointermove", onPointerMove, { passive: true });
    panel.addEventListener("pointerleave", onPointerLeave);
    document.fonts?.ready.then(measure).catch(() => undefined);

    measure();
    start();

    return () => {
      cancelAnimationFrame(frame);
      resizeObserver.disconnect();
      window.removeEventListener("resize", onWindowResize);
      visibilityObserver.disconnect();
      document.removeEventListener("visibilitychange", onVisibilityChange);
      panel.removeEventListener("pointermove", onPointerMove);
      panel.removeEventListener("pointerleave", onPointerLeave);
    };
  }, [variant]);

  return <canvas ref={canvasRef} aria-hidden="true" className={cn("pointer-events-none -z-10", variant === "page" ? "fixed inset-0 hidden h-dvh w-full md:block" : "absolute inset-0 h-full w-full", className)} />;
}
