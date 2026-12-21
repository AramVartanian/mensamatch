import * as ToggleGroup from "@radix-ui/react-toggle-group";
import type { ReactNode } from "react";
import { useSlidingIndicator } from "@/hooks/useSlidingIndicator";
import { cn } from "@/lib/utils";

interface SegmentedProps<T extends string> {
  /** read by screen readers; the control has no visible label */
  label: string;
  value: T;
  options: readonly { value: T; label: string; icon?: ReactNode }[];
  onChange(value: T): void;
  className?: string;
  /** small: for the top bar */
  size?: "md" | "sm";
}

/** A row of options where exactly one is on. The dark background slides to the chosen one; arrow keys move between them. */
export function Segmented<T extends string>({ label, value, options, onChange, className, size = "md" }: SegmentedProps<T>) {
  const { rootRef, style } = useSlidingIndicator<HTMLDivElement>('[data-state="on"]', value);

  return (
    <ToggleGroup.Root
      ref={rootRef}
      type="single"
      aria-label={label}
      value={value}
      // Radix sends "" when the active option is pressed again; one option always stays on.
      onValueChange={(next) => next && onChange(next as T)}
      className={cn("relative inline-flex rounded-full p-1 transition-colors [transition-duration:var(--dur-medium)]", "bg-tint", className)}
    >
      <span
        aria-hidden="true"
        className="absolute left-0 top-0 rounded-full bg-background shadow-[0_1px_3px_rgb(0_0_0/0.1),0_0_0_1px_rgb(0_0_0/0.04)] [transition-duration:var(--dur-slide)]"
        style={style}
      />
      {options.map((option) => (
        <ToggleGroup.Item
          key={option.value}
          value={option.value}
          className={cn(
            "relative inline-flex flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-full font-medium transition-colors [transition-duration:var(--dur-slide)] ease-out data-[state=on]:text-foreground sm:flex-none",
            "text-muted-foreground hover:text-foreground",
            size === "sm" ? "h-7 px-2.5 text-xs sm:px-3" : "h-9 px-3.5 text-sm sm:h-8",
          )}
        >
          {option.icon}
          {option.label}
        </ToggleGroup.Item>
      ))}
    </ToggleGroup.Root>
  );
}
