/**
 * The first thing the app draws, written into its index.html by the app build (see vite.config.ts), so it shows
 * before any script or style file is read. It starts as the same picture as the iPhone's own launch screen
 * (LaunchScreen.storyboard): the empty tray in the middle. Then the plate and the knife are set down on it.
 * The parts are the logo's (components/Logo.tsx), as shares of its 32 x 32 drawing. Plain boxes instead of one SVG,
 * so the phone's graphics chip moves them and they stay smooth while the page's code starts up.
 *
 * The iPhone keeps a tray of its own on top until this one is painted (ios/App/App/CapacitorView.swift). Two frames in,
 * the script tells it so and lets the plate and the knife start.
 */
export const LAUNCH_ID = "launch";

export const LAUNCH_HTML = `
<style>
  /* Same colours as --background and --primary in index.css, and as the launch screen's image and storyboard. */
  html { background: oklch(0.977 0.004 250); }
  #launch, .launch-ground { position: fixed; inset: 0; }
  #launch { z-index: 100; display: grid; place-items: center; pointer-events: none; }
  .launch-ground { background: oklch(0.977 0.004 250); }
  .launch-tray { position: relative; width: 96px; height: 96px; border-radius: 18.75%; background: oklch(0.18 0.012 258); }
  .launch-plate, .launch-knife { position: absolute; top: 26.5625%; height: 46.875%; background: #fff; animation: launch-set-down 320ms cubic-bezier(0.16, 1, 0.3, 1) 40ms both; animation-play-state: paused; }
  .launch-plate { left: 17.1875%; width: 46.875%; border-radius: 50%; }
  .launch-knife { left: 71.875%; width: 9.375%; border-radius: 4.5px; animation-delay: 140ms; }
  .is-painted .launch-plate, .is-painted .launch-knife { animation-play-state: running; }
  /* Seen from above, something being put down comes from nearer the eye, so it starts a little larger. */
  @keyframes launch-set-down { from { opacity: 0; transform: scale(1.18); } }
  @media (prefers-reduced-motion: reduce) { .launch-plate, .launch-knife { animation: none; } }
</style>
<div id="${LAUNCH_ID}" aria-hidden="true">
  <div class="launch-ground"></div>
  <div class="launch-tray"><div class="launch-plate"></div><div class="launch-knife"></div></div>
</div>
<script>
  requestAnimationFrame(() => requestAnimationFrame(() => {
    document.getElementById("${LAUNCH_ID}")?.classList.add("is-painted");
    window.webkit?.messageHandlers?.launchPainted?.postMessage(null);
  }));
</script>`;
