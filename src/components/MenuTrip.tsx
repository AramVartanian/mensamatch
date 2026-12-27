import { useRef } from "react";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useGSAP } from "@gsap/react";
import { Building2, MessageSquareText, MonitorSmartphone, Server, Sparkles, UtensilsCrossed, type LucideIcon } from "lucide-react";
import { useHasLargeText } from "@/hooks/useHasLargeText";
import { useI18n } from "@/hooks/useI18n";
import type { Messages } from "@/lib/i18n";
import { cn } from "@/lib/utils";

gsap.registerPlugin(ScrollTrigger, useGSAP);

type Step = Messages["trip"]["steps"][number];

const ICONS: readonly LucideIcon[] = [Building2, Server, MonitorSmartphone, MessageSquareText, Sparkles, UtensilsCrossed];
/** How much scrolling each step gets while the scene is pinned, as a share of the window's height. */
const SCROLL_PER_STEP = 0.4;
/** Pinned scrubbing only where there is room and motion is welcome; everyone else reads the list. */
const PINNED_MEDIA = "(min-width: 1024px) and (prefers-reduced-motion: no-preference)";
const LIST_MEDIA = "(max-width: 1023.98px) and (prefers-reduced-motion: no-preference)";
/** When the dot reaches the AI picker, the fifth station. */
const AI_STATION = 4;

/** The step's facts as plain lines under the text: endpoints and the model's answer in the code font, notes as text. */
function Facts({ chips }: { chips: readonly string[] }) {
  return (
    <ul className="mt-6 space-y-1.5 border-t border-border pt-4 text-sm text-muted-foreground">
      {chips.map((chip) => (
        <li key={chip}>{/[/{]/.test(chip) ? <code className="font-mono text-[0.8125rem] text-foreground big:break-words big:[overflow-wrap:anywhere]">{chip}</code> : chip}</li>
      ))}
    </ul>
  );
}

/** The step's text: what happens at this station, with the real endpoints and limits as chips. */
function StepText({ step, index, total }: { step: Step; index: number; total: number }) {
  return (
    <>
      <p className="nums text-sm text-muted-foreground">
        {index + 1} / {total}
      </p>
      <h3 className="mt-2 text-balance text-[clamp(1.5rem,3vw,2.25rem)] font-medium leading-[1.1] tracking-[-0.025em]">{step.title}</h3>
      <p className="mt-4 max-w-[52ch] text-pretty text-lg leading-relaxed text-muted-foreground">{step.body}</p>
      <Facts chips={step.chips} />
    </>
  );
}

/** One station on the rail: its icon in a circle, the name and the technology under it. */
function Station({ step, index }: { step: Step; index: number }) {
  const Icon = ICONS[index] ?? Sparkles;
  return (
    <li className="trip-station relative flex items-center gap-4">
      <span className="trip-dot relative z-10 grid h-12 w-12 shrink-0 place-items-center rounded-full border border-border bg-background text-muted-foreground">
        <Icon className="h-5 w-5" strokeWidth={1.75} aria-hidden="true" />
      </span>
      {/* The label stays fully readable at every stop; the dot alone shows how far the trip has come. */}
      <span className="trip-label">
        <span className="block font-medium">{step.node}</span>
        <span className="block text-sm text-muted-foreground">{step.tech}</span>
      </span>
    </li>
  );
}

/** Builds the scrubbed, pinned timeline for the laptop scene. */
function pinScene(root: HTMLElement, stepCount: number) {
  const scene = root.querySelector<HTMLElement>(".trip-scene");
  const fill = root.querySelector<HTMLElement>(".trip-fill");
  const tray = root.querySelector<HTMLElement>(".trip-tray");
  const stations = gsap.utils.toArray<HTMLElement>(".trip-station", root);
  const panels = gsap.utils.toArray<HTMLElement>(".trip-panel", root);
  const packets = gsap.utils.toArray<HTMLElement>(".trip-packet", root);
  if (!scene || !fill || !tray || stations.length < 2) return;

  // The dot travels from the first station's centre to the last one's; measured, so it follows the layout.
  const centre = (station: HTMLElement) => station.offsetTop + station.offsetHeight / 2;
  const travel = () => centre(stations[stations.length - 1]) - centre(stations[0]);
  const last = stepCount - 1;

  gsap.set(panels.slice(1), { autoAlpha: 0, y: 24 });
  gsap.set(packets.slice(1), { autoAlpha: 0, y: 8 });

  const timeline = gsap.timeline({
    defaults: { ease: "none" },
    scrollTrigger: {
      trigger: scene,
      start: "top top+=80",
      end: () => `+=${window.innerHeight * SCROLL_PER_STEP * last}`,
      pin: true,
      scrub: 0.4,
      // Settles on the nearest station when scrolling stops, so it never rests between two steps.
      snap: { snapTo: 1 / last, duration: { min: 0.15, max: 0.4 }, delay: 0.05, ease: "power2.out" },
      invalidateOnRefresh: true,
    },
  });

  timeline.to(tray, { y: travel, duration: last }, 0);
  timeline.fromTo(fill, { scaleY: 0 }, { scaleY: 1, duration: last }, 0);
  stations.forEach((station, index) => {
    const at = Math.max(0, index - 0.15);
    timeline.to(station.querySelector(".trip-dot"), { backgroundColor: "var(--trip-on)", color: "white", borderColor: "rgb(0 0 0 / 0)", duration: 0.2 }, at);
  });
  panels.forEach((panel, index) => {
    if (index > 0) timeline.to(panel, { autoAlpha: 1, y: 0, duration: 0.2, ease: "power2.out" }, index - 0.4);
    if (index < last) timeline.to(panel, { autoAlpha: 0, y: -16, duration: 0.2, ease: "power2.in" }, index + 0.4);
  });
  packets.forEach((packet, index) => {
    if (index > 0) timeline.to(packet, { autoAlpha: 1, y: 0, duration: 0.15 }, index - 0.35);
    if (index < last) timeline.to(packet, { autoAlpha: 0, y: -8, duration: 0.15 }, index + 0.35);
  });
  // A small hop when the dot reaches the AI: the one stop where something unusual happens.
  timeline.to(tray, { scale: 1.6, duration: 0.15, yoyo: true, repeat: 1, ease: "sine.inOut" }, AI_STATION - 0.15);
}

/**
 * How it works, told by scrolling: on a laptop the scene pins, a dot rides down a rail of six stations from ETH's
 * kitchen to your pick, and the text beside it changes at each station. Phones, tablets, reduced motion and large text get
 * the same six steps as a list.
 */
export function MenuTrip() {
  const { t } = useI18n();
  const { steps } = t.trip;
  const hasLargeText = useHasLargeText();
  const scope = useRef<HTMLElement>(null);

  useGSAP(
    () => {
      const media = gsap.matchMedia();
      media.add(PINNED_MEDIA, () => {
        // With large text the list is shown instead, at any width.
        if (scope.current && !hasLargeText) pinScene(scope.current, steps.length);
      });
      media.add(LIST_MEDIA, () => {
        // The text arrives before this script, so steps already on screen stay as they are.
        const below = gsap.utils.toArray<HTMLElement>(".trip-item").filter((item) => item.getBoundingClientRect().top > window.innerHeight);
        ScrollTrigger.batch(below, {
          start: "top 88%",
          once: true,
          onEnter: (items) => gsap.fromTo(items, { autoAlpha: 0, y: 24 }, { autoAlpha: 1, y: 0, duration: 0.5, ease: "power2.out", stagger: 0.08 }),
        });
      });
      // Late fonts change the text's height, and with it where the pin starts and ends.
      document.fonts?.ready.then(() => ScrollTrigger.refresh()).catch(() => undefined);
      return () => media.revert();
    },
    { scope, dependencies: [t, hasLargeText], revertOnUpdate: true },
  );

  return (
    <section ref={scope} aria-labelledby="trip-title" className="[--trip-on:oklch(0.3_0.06_258)]">
      <div className="max-w-3xl">
        <h2 id="trip-title" className="text-balance text-[clamp(1.75rem,4vw,2.75rem)] font-medium leading-[1.08] tracking-[-0.03em]">
          {t.trip.title}
        </h2>
        <p className="mt-5 max-w-[60ch] text-pretty text-lg leading-relaxed text-muted-foreground">{t.trip.lead}</p>
      </div>

      {/* Laptop: one pinned scene, the text on the left, the rail on the right. Screen readers get the list below instead.
          Steps after the first start invisible, so they never lie on top of each other before the script takes over. */}
      <div aria-hidden="true" className="trip-scene mt-12 hidden h-[calc(100dvh-10rem)] max-h-[42rem] min-h-[34rem] grid-cols-[1fr_minmax(20rem,26rem)] items-center gap-12 lg:motion-safe:grid big:hidden">
        <div className="relative">
          {steps.map((step, index) => (
            <div key={step.title} className={cn("trip-panel", index > 0 && "invisible absolute inset-x-0 top-0")}>
              <StepText step={step} index={index} total={steps.length} />
            </div>
          ))}
        </div>

        <div className="rounded-[2rem] bg-card p-8 shadow-[0_1px_3px_rgb(0_0_0/0.05)]">
          <ol className="relative flex flex-col gap-6">
            {/* the rail: grey, with the travelled part in navy growing over it */}
            <span aria-hidden="true" className="absolute bottom-6 left-6 top-6 w-px -translate-x-1/2 bg-border" />
            <span aria-hidden="true" className="trip-fill absolute bottom-6 left-6 top-6 w-0.5 origin-top -translate-x-1/2 bg-[var(--trip-on)]" />
            {steps.map((step, index) => (
              <Station key={step.node} step={step} index={index} />
            ))}
            {/* a small dot riding the rail; it passes behind the stations, so it never covers one */}
            <span aria-hidden="true" className="trip-tray absolute left-6 top-6 z-[5] -ml-1.5 -mt-1.5 h-3 w-3 rounded-full bg-[var(--trip-on)] ring-4 ring-card" />
          </ol>
          <p className="mt-7 flex items-baseline gap-2 border-t border-border pt-5 text-sm">
            <span className="text-muted-foreground">{t.trip.carrying}</span>
            <span className="grid flex-1">
              {steps.map((step, index) => (
                <span key={step.packet} className={cn("trip-packet col-start-1 row-start-1 font-medium", index > 0 && "invisible")}>
                  {step.packet}
                </span>
              ))}
            </span>
          </p>
        </div>
      </div>

      {/* Phones, tablets and reduced motion: the same steps as a list along a rail. */}
      <ol className="relative mt-12 space-y-12 lg:motion-safe:sr-only big:not-sr-only big:relative big:mt-12">
        <span aria-hidden="true" className="absolute bottom-0 left-6 top-0 w-px -translate-x-1/2 bg-border" />
        {steps.map((step, index) => {
          const Icon = ICONS[index] ?? Sparkles;
          return (
            <li key={step.title} className="trip-item relative grid grid-cols-[3rem_1fr] gap-x-4 sm:gap-x-6">
              <span className="relative z-10 grid h-12 w-12 place-items-center rounded-full bg-[var(--trip-on)] text-white">
                <Icon className="h-5 w-5" strokeWidth={1.75} aria-hidden="true" />
              </span>
              <div className="min-w-0 pt-1">
                <p className="font-medium">
                  {step.node} <span className="font-normal text-muted-foreground">{step.tech}</span>
                </p>
                <h3 className="mt-3 text-balance text-[clamp(1.375rem,5vw,1.875rem)] font-medium leading-[1.12] tracking-[-0.02em]">{step.title}</h3>
                <p className="mt-3 text-pretty leading-relaxed text-muted-foreground">{step.body}</p>
                <Facts chips={step.chips} />
              </div>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
