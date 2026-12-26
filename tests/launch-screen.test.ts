import { beforeEach, describe, expect, it, vi } from "vitest";
import { LAUNCH_HTML, LAUNCH_ID } from "../src/launch/launchHtml";
import { leaveLaunchScreen } from "../src/launch/leaveLaunchScreen";

type Box = { left: number; top: number; width: number; height: number };
const TRAY: Box = { left: 140, top: 380, width: 96, height: 96 };
const LOGO: Box = { left: 16, top: 77, width: 28, height: 28 };

const animated = () => ({ finished: Promise.resolve() });
const element = (box: Box) => ({
  style: { visibility: "" },
  getBoundingClientRect: () => box,
  animate: vi.fn((_frames: Keyframe[], _options: KeyframeAnimationOptions) => animated()),
});

/** The launch screen as the phone shows it: `logo` is the header's logo, null while the page has none. */
const launch = ({ logo = element(LOGO) as ReturnType<typeof element> | null, isCalm = false, laid = [animated()] as { finished: Promise<unknown> }[] } = {}) => {
  const tray = element(TRAY);
  const ground = element({ left: 0, top: 0, width: 375, height: 812 });
  const screen = {
    ...element({ left: 0, top: 0, width: 375, height: 812 }),
    remove: vi.fn(),
    getAnimations: () => laid,
    querySelector: (selector: string) => (selector.includes("tray") ? tray : ground),
  };
  let clock = 0;
  vi.stubGlobal("performance", { now: () => clock });
  vi.stubGlobal("requestAnimationFrame", (next: () => void) => { clock += 100; queueMicrotask(next); });
  vi.stubGlobal("window", { matchMedia: () => ({ matches: isCalm }) });
  vi.stubGlobal("document", { getElementById: (id: string) => (id === LAUNCH_ID ? screen : null), querySelector: () => logo });
  return { tray, ground, screen, logo };
};

describe("leaving the launch screen", () => {
  beforeEach(() => void vi.unstubAllGlobals());

  it("does nothing on the website, which has no launch screen", async () => {
    vi.stubGlobal("document", { getElementById: () => null });
    await expect(leaveLaunchScreen()).resolves.toBeUndefined();
  });

  it("lands the tray exactly on the header's logo, then shows the real one", async () => {
    const { tray, screen, logo } = launch();
    await leaveLaunchScreen();

    // Centre (188, 428) to centre (30, 91), and 96 px down to 28 px.
    const [frames] = tray.animate.mock.calls[0];
    expect(frames.at(-1)?.transform).toBe(`translate(-158px, -337px) scale(${28 / 96})`);
    expect(logo?.style.visibility).toBe("");
    expect(screen.remove).toHaveBeenCalledOnce();
  });

  it("only fades with reduced motion", async () => {
    const { tray, screen } = launch({ isCalm: true });
    await leaveLaunchScreen();

    expect(tray.animate).not.toHaveBeenCalled();
    expect(screen.animate).toHaveBeenCalledOnce();
    expect(screen.remove).toHaveBeenCalledOnce();
  });

  it("fades instead of waiting forever when the page has no header logo", async () => {
    const { tray, screen } = launch({ logo: null });
    await leaveLaunchScreen();

    expect(tray.animate).not.toHaveBeenCalled();
    expect(screen.remove).toHaveBeenCalledOnce();
  });

  it("never leaves the app covered or its logo hidden when an animation is cut off", async () => {
    const { tray, screen, logo } = launch({ laid: [{ finished: Promise.reject(new Error("cancelled")) }] });
    tray.animate.mockReturnValue({ finished: Promise.reject(new Error("cancelled")) });
    await leaveLaunchScreen();

    expect(screen.remove).toHaveBeenCalledOnce();
    expect(logo?.style.visibility).toBe("");
  });
});

describe("the launch screen's markup", () => {
  it("is hidden from VoiceOver and lets taps through to the page", () => {
    expect(LAUNCH_HTML).toContain('aria-hidden="true"');
    expect(LAUNCH_HTML).toContain("pointer-events: none");
  });
});
