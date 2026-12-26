import * as SliderPrimitive from "@radix-ui/react-slider";
import { cn } from "@/lib/utils";

/** The slider runs from the cheapest menus to "any price" at the far right, in whole francs. */
const PRICE_SLIDER_MIN = 6;
const PRICE_SLIDER_MAX = 15;
const ANY_STEP = PRICE_SLIDER_MAX + 1;

interface PriceSliderProps {
  /** the ceiling in francs, or null for any price */
  value: number | null;
  onChange(value: number | null): void;
  /** "Any price" or "Up to CHF 12", in the page's language */
  label: string;
  /** what screen readers call the slider */
  ariaLabel: string;
  className?: string;
}

/** Drag left to leave out dearer dishes. The label above the track says what the filter does right now. */
export function PriceSlider({ value, onChange, label, ariaLabel, className }: PriceSliderProps) {
  const step = value === null ? ANY_STEP : Math.min(Math.max(Math.round(value), PRICE_SLIDER_MIN), PRICE_SLIDER_MAX);

  return (
    <div className={cn("flex h-11 items-center gap-3 rounded-full bg-tint pl-[1.15rem] pr-3 sm:h-10 sm:pr-2.5 big:h-auto big:flex-col big:items-stretch big:gap-0 big:rounded-[1.375rem] big:px-[1.15rem] big:pt-3", className)}>
      <span className="nums w-[5.75rem] shrink-0 whitespace-nowrap text-sm font-medium" aria-hidden="true">
        {label}
      </span>
      <SliderPrimitive.Root
        min={PRICE_SLIDER_MIN}
        max={ANY_STEP}
        step={1}
        value={[step]}
        onValueChange={([next]) => onChange(next >= ANY_STEP ? null : next)}
        className="relative flex h-full min-w-[6rem] flex-1 big:h-11 big:flex-none touch-none select-none items-center"
      >
        <SliderPrimitive.Track className="relative h-1 grow overflow-hidden rounded-full bg-foreground/15">
          <SliderPrimitive.Range className="absolute h-full bg-foreground" />
        </SliderPrimitive.Track>
        <SliderPrimitive.Thumb
          aria-label={ariaLabel}
          aria-valuetext={label}
          className="relative block h-5 w-5 rounded-full after:absolute after:-inset-3 border border-foreground/25 bg-background shadow-[0_1px_3px_rgb(0_0_0/0.18)] transition-transform [transition-duration:var(--dur-fast)] ease-out hover:scale-110 active:scale-95 focus-visible:outline-2 focus-visible:outline-offset-2"
        />
      </SliderPrimitive.Root>
    </div>
  );
}
