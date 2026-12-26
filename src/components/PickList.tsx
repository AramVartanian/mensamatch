import { useEffect, useRef, useState } from "react";
import { ArrowDown, ThumbsDown, ThumbsUp, UtensilsCrossed, X } from "lucide-react";
import { useI18n } from "@/hooks/useI18n";
import { usePhoto } from "@/hooks/usePhoto";
import { isProteinRich } from "@/lib/nutrition";
import { sendPickVote, type Vote } from "@/lib/feedback";
import { cn } from "@/lib/utils";
import { NutritionChips } from "./NutritionFacts";
import { ShareButton } from "./ShareButton";
import { dishTitle, formatPrice, isPer100g, mensaName, priceFor, servingLabel, sideDishes, type Meal, type PriceRole } from "@/lib/menu";

export interface PickedDish {
  meal: Meal;
  /** the model's one-line reason; can be empty */
  reason: string;
}

interface PickCardProps {
  query: string;
  picks: readonly PickedDish[];
  role: PriceRole;
  isToday: boolean;
  /** minutes since midnight in Zurich */
  minutes: number;
  /** "Friday, 18 December", for the shared message */
  dateLabel: string;
  /** the menu day, YYYY-MM-DD, sent with a thumbs up or down */
  date: string;
  /** the page for this day, sent along when sharing */
  shareUrl: string;
  /** back to the ask bar */
  onClose(): void;
  /** opens the dish in the list below and scrolls to it */
  onShow(code: string): void;
}

const QUIET_BUTTON = "inline-flex h-11 items-center big:h-auto big:min-h-11 big:py-2 justify-center gap-2 rounded-full px-4 text-sm font-medium transition-colors [transition-duration:var(--dur-fast)]";

/** The dish photo on a soft blue plate. Without one, a quiet fork and knife. */
function PickPhoto({ url }: { url: string | undefined }) {
  const { imageProps } = usePhoto(url, "large");
  return (
    <div className="grid h-24 w-24 shrink-0 place-items-center overflow-hidden rounded-2xl bg-tint sm:h-40 sm:w-40 big:h-[128px] big:w-[128px]">
      {imageProps ? (
        <img {...imageProps} alt="" decoding="async" className="h-full w-full object-cover" />
      ) : (
        <UtensilsCrossed className="h-7 w-7 text-muted-foreground/60" aria-hidden="true" />
      )}
    </div>
  );
}

/** Thumbs up or down on the dish in view. One vote per dish; a failed send lets the visitor try again. */
function PickVote({ vote, onVote }: { vote: Vote | undefined; onVote(vote: Vote): void }) {
  const { t } = useI18n();
  const button = (value: Vote, label: string, Icon: typeof ThumbsUp) => (
    <button
      type="button"
      aria-label={label}
      aria-pressed={vote === value}
      disabled={vote !== undefined}
      onClick={() => onVote(value)}
      className={cn(
        "grid h-11 w-11 place-items-center rounded-full text-muted-foreground transition-colors [transition-duration:var(--dur-fast)] hover:bg-tint hover:text-foreground disabled:hover:bg-transparent",
        vote === value && "bg-tint text-foreground disabled:hover:bg-tint",
        vote !== undefined && vote !== value && "opacity-40",
      )}
    >
      <Icon className="h-4 w-4" fill={vote === value ? "currentColor" : "none"} aria-hidden="true" />
    </button>
  );
  return (
    <div className="flex items-center" role="group" aria-label={t.rateThisPick}>
      {button("up", t.goodPick, ThumbsUp)}
      {button("down", t.badPick, ThumbsDown)}
      <span aria-live="polite" className="sr-only">{vote ? t.thanksForVote : ""}</span>
    </div>
  );
}

/**
 * The picker's answer, in the hero where the ask bar was: one dish at a time.
 * "Not that one" moves to the next pick; after the last, or with the cross, the bar comes back.
 */
export function PickCard({ query, picks, role, isToday, minutes, dateLabel, date, shareUrl, onClose, onShow }: PickCardProps) {
  const { t } = useI18n();
  const [index, setIndex] = useState(0);
  const [votes, setVotes] = useState<Readonly<Record<string, Vote>>>({});
  const titleRef = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    // The card takes the place of the ask field, so the focus that was there moves to the dish, which is read out.
    if (index > 0 || document.activeElement === document.body) titleRef.current?.focus({ preventScroll: true });
  }, [index]);
  const current = picks[Math.min(index, picks.length - 1)];
  if (!current) return null;

  const { meal, reason } = current;
  const isLast = index >= picks.length - 1;
  const serving = servingLabel(meal.availability, isToday, minutes, t).text;
  const sides = sideDishes(meal.description);
  const code = meal.encoded_meal_code;
  const vote = async (value: Vote) => {
    setVotes((current) => ({ ...current, [code]: value }));
    const isSent = await sendPickVote({ date, code, vote: value, rank: index + 1 });
    if (!isSent) setVotes(({ [code]: _dropped, ...rest }) => rest);
  };
  const next = () => (isLast ? onClose() : setIndex((value) => value + 1));

  return (
    <section aria-labelledby="pick-title" className="pick-card mx-auto mt-6 max-w-2xl rounded-3xl bg-card text-left text-foreground shadow-[0_18px_50px_-20px_rgb(0_0_0/0.55)] sm:mt-8">
      <div className="pick-card-content p-4 sm:p-6 big:p-[20px]">
        <div className="flex items-start justify-between gap-3">
          <p className="flex min-w-0 gap-3 pt-1 big:flex-col big:gap-0 text-sm text-muted-foreground">
            <span className="truncate">
              {t.pickedFor} <q className="text-foreground">{query}</q>
            </span>
            {picks.length > 1 && <span className="nums shrink-0">{t.pickOf(index + 1, picks.length)}</span>}
          </p>
          <button type="button" onClick={onClose} aria-label={t.newWish} className="-mr-2 -mt-2 grid h-11 w-11 shrink-0 place-items-center rounded-full text-muted-foreground transition-colors hover:bg-tint hover:text-foreground">
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        {/* key: the dish fades in afresh each time the visitor moves on */}
        <div key={meal.encoded_meal_code} className="arrive mt-2 flex gap-4 sm:gap-6 big:flex-col">
          <PickPhoto url={meal.image_url} />
          <div className="min-w-0 flex-1">
            <div className="flex items-baseline justify-between gap-3 big:flex-wrap">
              <h2 id="pick-title" ref={titleRef} tabIndex={-1} className="outline-none text-lg font-medium leading-snug sm:text-xl">{dishTitle(meal.name)}</h2>
              <p className="nums shrink-0 text-right text-lg font-medium big:text-left">
                {formatPrice(priceFor(meal, role))}
                {isPer100g(meal) && <span className="block text-xs font-normal text-muted-foreground">{t.pricePer100g}</span>}
              </p>
            </div>
            {sides && <p className="mt-0.5 text-sm text-muted-foreground">{sides}</p>}
            <p className="mt-1.5 text-sm">
              {mensaName(meal.location, t.dinner)}, {meal.campus}
              {serving && <span className="block text-muted-foreground sm:ml-3 sm:inline">{serving}</span>}
            </p>
            {reason && <p className="mt-3 hidden text-pretty text-sm text-foreground/80 sm:block">{reason}</p>}
          </div>
        </div>
        {reason && <p className="mt-3 text-pretty text-sm text-foreground/80 sm:hidden">{reason}</p>}

        {meal.nutrition && (
          <div className="mt-4 flex flex-wrap items-center gap-x-3 gap-y-2 border-t border-border pt-4">
            <NutritionChips nutrition={meal.nutrition} />
            <span className="text-xs text-muted-foreground">
              {t.per100gLong}
              {isProteinRich(meal.nutrition) && <span className="ml-3 font-medium text-foreground">{t.proteinRich}</span>}
            </span>
          </div>
        )}

        <div className="mt-4 flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => onShow(meal.encoded_meal_code)}
            className={`${QUIET_BUTTON} bg-foreground px-5 text-background hover:bg-foreground/85 active:scale-[0.98]`}
          >
            {t.showInList}
            <ArrowDown className="h-4 w-4" aria-hidden="true" />
          </button>
          <button type="button" onClick={next} className={`${QUIET_BUTTON} bg-tint hover:bg-accent`}>
            {t.notThisOne}
          </button>
          <div className="ml-auto flex items-center big:ml-0 big:flex-wrap">
            <PickVote vote={votes[code]} onVote={(value) => void vote(value)} />
            <ShareButton meals={picks.map((pick) => pick.meal)} kind="picks" dateLabel={dateLabel} role={role} url={shareUrl} />
          </div>
        </div>
      </div>
    </section>
  );
}
