import { LAUNCH_ID } from "./launchHtml";

/** The logo in the header (Logo.tsx), where the launch screen's tray lands. */
const HEADER_LOGO = "header [data-logo]";
/** How long the page may take to draw its header before the launch screen fades without it. */
const HEADER_WAIT_MS = 2000;
/** --dur-slide with --ease-glide, and --dur-medium with --ease-out, from index.css. */
const GLIDE: KeyframeAnimationOptions = { duration: 420, easing: "cubic-bezier(0.32, 0.72, 0, 1)", fill: "both" };
const FADE: KeyframeAnimationOptions = { duration: 240, easing: "cubic-bezier(0.16, 1, 0.3, 1)", fill: "both" };
/**
 * With nothing to set down, the logo stands this long before it fades: the phone reports the height of its notch
 * a moment after the page is drawn, and the page would be seen moving down.
 */
const STILL: KeyframeAnimationOptions = { ...FADE, delay: 300 };
const FADE_OUT: Keyframe[] = [{ opacity: 1 }, { opacity: 0 }];

/** Waits for the animations to end. One that is cut off counts as ended: the page has to show either way. */
const ended = (animations: Animation[]) => Promise.allSettled(animations.map((animation) => animation.finished));

const nextFrame = () => new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));

async function findHeaderLogo(): Promise<SVGElement | null> {
  const deadline = performance.now() + HEADER_WAIT_MS;
  while (performance.now() < deadline) {
    const logo = document.querySelector<SVGElement>(HEADER_LOGO);
    if (logo) return logo;
    await nextFrame();
  }
  return null;
}

/** The transform that puts one box, scaled about its centre, exactly on another. */
function moveOnto(from: DOMRect, to: DOMRect): string {
  const x = to.left + to.width / 2 - (from.left + from.width / 2);
  const y = to.top + to.height / 2 - (from.top + from.height / 2);
  return `translate(${x}px, ${y}px) scale(${to.width / from.width})`;
}

async function glideInto(logo: SVGElement, screen: HTMLElement): Promise<void> {
  const tray = screen.querySelector<HTMLElement>(".launch-tray");
  const ground = screen.querySelector<HTMLElement>(".launch-ground");
  if (!tray || !ground) return;

  logo.style.visibility = "hidden";
  try {
    const target = moveOnto(tray.getBoundingClientRect(), logo.getBoundingClientRect());
    await ended([tray.animate([{ transform: "none" }, { transform: target }], GLIDE), ground.animate(FADE_OUT, FADE)]);
  } finally {
    logo.style.visibility = "";
  }
}

/** Hands the app's launch screen over to the page: the tray glides to its place in the header. Nothing on the website. */
export async function leaveLaunchScreen(): Promise<void> {
  const screen = document.getElementById(LAUNCH_ID);
  if (!screen) return;

  try {
    const [logo] = await Promise.all([findHeaderLogo(), ended(screen.getAnimations({ subtree: true }))]);
    const isCalm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (logo && !isCalm) await glideInto(logo, screen);
    else await ended([screen.animate(FADE_OUT, STILL)]);
  } finally {
    screen.remove();
  }
}
