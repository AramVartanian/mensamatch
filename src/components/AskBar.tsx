import { LoaderCircle, Sparkles } from "lucide-react";
import { useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import { LineArt } from "./LineArt";
import { PlateStrip, type Plate } from "./PlateStrip";
import { useI18n } from "@/hooks/useI18n";
import type { Picker } from "@/hooks/usePicker";
import type { Messages } from "@/lib/i18n";
import { MAX_WISH_CHARS, MIN_WISH_CHARS, waitText, type PickerOutcome } from "@/lib/picker";

interface AskBarProps {
  picker: Picker;
  /** whether any filter is narrowing the menu, which the picker also obeys */
  hasFilters: boolean;
  /** photos of today's dishes, shown along the bottom of the panel */
  plates: readonly Plate[];
  /** "Today's options", or the weekday for another day */
  platesLabel: string;
  isLoadingPlates: boolean;
  onPlate(code: string): void;
  /** the picker's answer; while it shows, it takes the place of the bar */
  pickCard: ReactNode;
}

/** What to tell the visitor when the picker came back with something other than dishes. */
function messageFor(outcome: PickerOutcome, t: Messages, hasFilters: boolean): string | null {
  switch (outcome.kind) {
    case "no_match":
      return hasFilters ? t.noMatchFiltered : t.noMatch;
    case "off_topic":
      return t.offTopic;
    case "no_menu":
      return t.noMenuToPick;
    case "rate_limited":
      return t.rateLimited(waitText(outcome.retryAfterSeconds, t));
    case "failed":
    case "disabled":
      return t.failed;
    case "picks":
      return null;
  }
}

/** The page's main action: say what you feel like, get up to three dishes from the day's menu. */
export function AskBar({ picker, hasFilters, plates, platesLabel, isLoadingPlates, onPlate, pickCard }: AskBarProps) {
  const { t } = useI18n();
  const [text, setText] = useState("");
  /** Set when "Pick for me" is pressed with nothing typed; cleared as soon as the visitor types. */
  const [isWishMissing, setIsWishMissing] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const titleRef = useRef<HTMLHeadingElement>(null);
  const hasCard = pickCard !== null;
  const hadCard = useRef(hasCard);
  useEffect(() => {
    // Closing the card removes the button that was pressed; the keyboard and screen reader carry on from the title.
    if (hadCard.current && !hasCard && document.activeElement === document.body) titleRef.current?.focus({ preventScroll: true });
    hadCard.current = hasCard;
  }, [hasCard]);
  const { state } = picker;
  const isAsking = state.status === "asking";
  const message = isWishMissing ? t.emptyWish : state.status === "done" ? messageFor(state.outcome, t, hasFilters) : null;
  const canRetry = state.status === "done" && state.outcome.kind === "failed";

  const ask = (wish: string) => {
    const trimmed = wish.trim();
    if (trimmed.length < MIN_WISH_CHARS || isAsking) return;
    setText(trimmed);
    picker.ask(trimmed);
  };

  const onSubmit = (event: FormEvent) => {
    event.preventDefault();
    if (isAsking) return;
    // Pressing the button with nothing typed says what to do and leads to the field, so the button never looks dead.
    if (text.trim().length < MIN_WISH_CHARS) {
      setIsWishMissing(true);
      inputRef.current?.focus();
      return;
    }
    ask(text);
  };

  return (
    <section aria-labelledby="ask-title" className="hero-ground px-5 pb-8 pt-12 text-center text-white sm:px-10 sm:pb-10 sm:pt-20 big:px-[16px] big:pb-[32px] big:pt-[40px]">
      {/* The main building, drawn in ink, faint behind everything, standing on the panel's lower edge. */}
      <LineArt art="hg" className="absolute bottom-0 left-1/2 -z-[1] w-[max(36rem,100%)] -translate-x-1/2 translate-y-[24%] text-white/[0.16] sm:w-full" />
        {/* One fixed question, so the heading never reflows when the day changes. */}
        <h1 id="ask-title" ref={titleRef} tabIndex={-1} className="outline-none mx-auto max-w-3xl text-balance text-[clamp(2.375rem,8vw,4.75rem)] big:text-[max(min(2.375rem,13vw),min(8vw,4.75rem))] font-medium leading-[1.05] tracking-[-0.025em]">
          {t.askTitle}
        </h1>
        <p className="mx-auto mt-4 max-w-xl text-pretty text-base text-white/80 sm:text-lg">{t.askLead}</p>

        {pickCard ?? (
        <>
        <form onSubmit={onSubmit} className="arrive relative mx-auto mt-6 max-w-2xl text-left sm:mt-8 big:flex big:flex-col big:gap-[12px]">
          <Sparkles className="pointer-events-none absolute left-[1.125rem] top-1/2 h-5 w-5 -translate-y-1/2 text-muted-foreground big:hidden" aria-hidden="true" />
          <input
            ref={inputRef}
            type="text"
            value={text}
            onChange={(event) => {
              setText(event.target.value);
              setIsWishMissing(false);
            }}
            aria-invalid={isWishMissing || undefined}
            aria-describedby={message ? "ask-message" : undefined}
            aria-labelledby="ask-title"
            placeholder={t.askPlaceholder}
            maxLength={MAX_WISH_CHARS}
            enterKeyHint="go"
            autoComplete="off"
            className="h-14 w-full rounded-full bg-background pl-12 pr-[5.75rem] text-base text-foreground shadow-[0_8px_24px_rgb(0_0_0/0.18)] outline-none transition-shadow [transition-duration:var(--dur-medium)] ease-out placeholder:text-muted-foreground focus-visible:ring-4 focus-visible:ring-white/30 sm:pr-[8.5rem] big:px-[24px]"
          />
          <button
            type="submit"
            aria-disabled={isAsking}
            aria-label={isAsking ? t.picking : t.pickForMe}
            className="absolute right-1.5 top-1.5 inline-flex h-11 min-w-[4.75rem] items-center justify-center gap-1.5 rounded-full bg-foreground px-5 text-sm font-medium text-background transition-[background-color,transform] [transition-duration:var(--dur-fast)] ease-out hover:bg-foreground/85 active:scale-[0.97] aria-disabled:pointer-events-none sm:min-w-[7.5rem] big:static"
          >
            {isAsking ? (
              <LoaderCircle className="h-4 w-4 animate-spin" aria-hidden="true" />
            ) : (
              <>
                <span className="sm:hidden">{t.pick}</span>
                <span className="hidden sm:inline">{t.pickForMe}</span>
              </>
            )}
          </button>
        </form>

        <div aria-live="polite" className="mx-auto max-w-2xl text-left">
          {message && (
            <p id="ask-message" className="arrive mt-4 flex flex-wrap items-center gap-x-3 gap-y-1 rounded-2xl bg-white/10 px-4 py-3 text-sm text-white">
              {message}
              {canRetry && !isWishMissing && (
                <button type="button" onClick={() => ask(state.query)} className="font-medium underline decoration-white/40 hover:decoration-white">
                  {t.tryAgain}
                </button>
              )}
            </p>
          )}
        </div>

        <PlateStrip plates={plates} label={platesLabel} isLoading={isLoadingPlates} onPlate={onPlate} />
        </>
        )}
    </section>
  );
}
