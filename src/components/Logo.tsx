import { cn } from "@/lib/utils";

/**
 * The mark: a mensa tray seen from above, with a plate and a knife on it.
 * The same drawing is the favicon (public/favicon.svg) and the app's launch screen (src/launch/launchHtml.ts), which
 * finds this one by its data-logo; keep them in step.
 */
export function Logo({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" className={cn("h-7 w-7 sm:h-8 sm:w-8", className)} aria-hidden="true" data-logo="">
      <rect width="32" height="32" rx="6" className="fill-primary" />
      <circle cx="13" cy="16" r="7.5" className="fill-primary-foreground" />
      <rect x="23" y="8.5" width="3" height="15" rx="1.5" className="fill-primary-foreground" />
    </svg>
  );
}
