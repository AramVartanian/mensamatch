import { ChevronDown, Dumbbell } from "lucide-react";
import { useEffect, useId, useRef, useState } from "react";
import { PRICE_ROLES, allergenList, counterName, dishTitle, formatPrice, isPer100g, isVegan, isVegetarian, priceFor, sideDishes, type Meal, type PriceRole } from "@/lib/menu";
import { DietMark, type MarkedDiet } from "./DietMark";
import { isProteinRich } from "@/lib/nutrition";
import { NutritionChips, NutritionTiles } from "./NutritionFacts";
import { useI18n } from "@/hooks/useI18n";
import { usePhoto } from "@/hooks/usePhoto";
import { cn } from "@/lib/utils";
import { dishShareUrl } from "@/lib/share";
import { ShareButton } from "./ShareButton";

interface DishRowProps {
  meal: Meal;
  role: PriceRole;
  /** true when the AI picker chose this dish */
  isPicked: boolean;
  /** true when this mensa publishes photos, so every row keeps the same space for one */
  hasPhotoColumn: boolean;
  /** the visitor's choice to list allergens in every row */
  showAllergens: boolean;
  /** a dish someone asked to see (from a pick card or a plate in the hero); `n` changes on every request */
  focus: { code: string; n: number } | null;
  /** the menu day, for sharing a dish: "2026-12-21" and "Monday, 21 December" */
  day: ShareDay;
}

export interface ShareDay {
  date: string;
  label: string;
}

/** The row reveal runs for --dur-medium (240 ms); a little extra lets every row finish. */
const ROWS_SETTLE_MS = 280;

function dietOf(meal: Meal): MarkedDiet | null {
  if (isVegan(meal)) return "vegan";
  return isVegetarian(meal) ? "vegetarian" : null;
}

/** A small mark in the row for dishes where protein brings at least a fifth of the energy. */
function ProteinMark() {
  const { t } = useI18n();
  return (
    <span title={t.proteinRichNote} className="inline-flex items-center gap-1 text-xs font-medium text-foreground/80">
      <Dumbbell className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
      {t.proteinRich}
    </span>
  );
}

/** The dish photo in the row. A dish without one, or one whose photo fails to load, keeps a quiet empty square so the rows stay aligned. */
function DishPhoto({ url }: { url: string | undefined }) {
  const { imageProps } = usePhoto(url, "small");

  return (
    <span className={cn("block h-[4.5rem] w-[4.5rem] shrink-0 overflow-hidden rounded-2xl sm:h-24 sm:w-24", !imageProps && "bg-muted")}>
      {imageProps && (
        <img {...imageProps} alt="" loading="lazy" decoding="async" width={96} height={96} className="h-full w-full object-cover mix-blend-multiply transition-transform [transition-duration:var(--dur-slide)] [transition-timing-function:var(--ease-glide)] group-hover:scale-[1.06]" />
      )}
    </span>
  );
}

/**
 * The photo of an opened dish. Square, like the row's photo, so every opened dish lines up. Bowl shots on white are
 * already square; wider photos (the buffets) are cropped from the middle. Multiply drops the white behind the bowls.
 */
function LargePhoto({ url, alt }: { url: string | undefined; alt: string }) {
  const { imageProps } = usePhoto(url, "large");
  if (!imageProps) return null;
  return <img {...imageProps} alt={alt} loading="lazy" decoding="async" width={224} height={224} className="h-56 w-56 shrink-0 rounded-3xl object-cover mix-blend-multiply" />;
}

/** One dish. The row shows what decides lunch (photo, dish, sides, counter, allergens, your price); pressing it opens the large photo and all prices. */
export function DishRow({ meal, role, isPicked, hasPhotoColumn, showAllergens, focus, day }: DishRowProps) {
  const { t, lang } = useI18n();
  const [isOpen, setIsOpen] = useState(false);
  // The large photo is only put on the page once the row has been opened.
  const [hasOpened, setHasOpened] = useState(false);
  const detailsId = useId();
  const diet = dietOf(meal);
  const sides = sideDishes(meal.description);
  const price = formatPrice(priceFor(meal, role));
  const counter = counterName(meal.category, meal.name);
  const allergens = allergenList(meal.allergens, lang);
  const isRich = isProteinRich(meal.nutrition);

  const rowRef = useRef<HTMLLIElement>(null);
  const code = meal.encoded_meal_code;
  useEffect(() => {
    if (!focus) return;
    // Showing one dish from the plates or a pick closes the others, so only that dish stands open.
    if (focus.code !== code) {
      setIsOpen(false);
      return;
    }
    setIsOpen(true);
    setHasOpened(true);
    const isCalm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const scroll = () => rowRef.current?.scrollIntoView({ behavior: isCalm ? "auto" : "smooth", block: "center" });
    scroll();
    // A row closing above this one moves it while it scrolls; aim again once the rows have settled.
    const settle = window.setTimeout(scroll, ROWS_SETTLE_MS);
    return () => window.clearTimeout(settle);
  }, [focus, code]);

  const toggle = () => {
    setIsOpen((open) => !open);
    setHasOpened(true);
  };

  return (
    <li ref={rowRef} className="scroll-mt-40 border-b border-border last:border-b-0">
      <button
        type="button"
        onClick={toggle}
        aria-expanded={isOpen}
        aria-controls={detailsId}
        className={cn(
          "group grid w-full items-start gap-x-3 py-3.5 text-left transition-colors duration-150 hover:bg-card hover:shadow-[0_1px_3px_rgb(0_0_0/0.05)] sm:-mx-3 sm:w-[calc(100%+1.5rem)] sm:gap-x-4 sm:rounded-2xl sm:px-3",
          hasPhotoColumn ? "grid-cols-[auto_1fr_auto_auto]" : "grid-cols-[1fr_auto_auto]",
        )}
      >
        {hasPhotoColumn && <DishPhoto url={meal.image_url} />}
        <span className="min-w-0">
          <span className="flex flex-wrap items-baseline gap-x-2.5 gap-y-1">
            {isPicked && (
              <>
                <span className="h-2 w-2 shrink-0 -translate-y-px bg-primary" aria-hidden="true" />
                <span className="sr-only">{t.pickedSr}</span>
              </>
            )}
            <span className="font-medium">{dishTitle(meal.name)}</span>
            {diet && <DietMark diet={diet} />}
          </span>
          {sides && <span className="mt-0.5 block text-sm text-muted-foreground">{sides}</span>}
          {(counter || showAllergens || isRich) && (
            <span className="mt-1.5 flex flex-wrap items-baseline gap-x-4 gap-y-0.5 text-sm">
              {counter && <span className="text-xs font-medium tracking-[0.04em]">{counter}</span>}
              {isRich && <ProteinMark />}
              {showAllergens && (
                <span>
                  <span className="text-muted-foreground">{t.allergens}</span> {allergens.length > 0 ? allergens.join(", ") : t.noneListed}
                </span>
              )}
            </span>
          )}
          {meal.nutrition && <NutritionChips nutrition={meal.nutrition} compact className="mt-2.5" />}
        </span>
        <span className="nums text-right font-medium">
          {price || <span className="text-sm font-normal text-muted-foreground">{t.noPrice}</span>}
          {price && isPer100g(meal) && <span className="block whitespace-nowrap text-xs font-normal text-muted-foreground">{t.pricePer100g}</span>}
        </span>
        <ChevronDown className={cn("mt-1 h-4 w-4 text-muted-foreground transition-transform duration-200 ease-out", isOpen && "rotate-180")} aria-hidden="true" />
      </button>

      <div id={detailsId} className="reveal" data-open={isOpen} aria-hidden={!isOpen}>
        <div className={cn("transition-[visibility] duration-200", isOpen ? "visible" : "invisible")}>
          <div className="flex flex-col gap-4 pb-5 pt-2 sm:flex-row sm:gap-6">
            {hasOpened && <LargePhoto url={meal.image_url} alt={`${dishTitle(meal.name)}, ${meal.location}`} />}
            <dl className="grid flex-1 grid-cols-[auto_1fr] gap-x-6 gap-y-1.5 self-start text-sm">
              <dt className="text-muted-foreground">{t.prices}</dt>
              <dd className="nums flex flex-wrap gap-x-5 gap-y-0.5">
                {PRICE_ROLES.map((option) => (
                  <span key={option}>
                    <span className="text-muted-foreground">{t.roleShort[option]}</span> {formatPrice(priceFor(meal, option)) || t.unknown}
                  </span>
                ))}
                {isPer100g(meal) && <span className="basis-full text-muted-foreground">{t.soldByWeight}</span>}
              </dd>
              {!meal.nutrition && (
                <>
                  <dt className="text-muted-foreground">{t.per100g}</dt>
                  <dd>{t.nutritionNotListed}</dd>
                </>
              )}
              {!showAllergens && (
                // Hidden from the list, the allergens are still one tap away.
                <>
                  <dt className="text-muted-foreground">{t.allergens}</dt>
                  <dd>{allergens.length > 0 ? allergens.join(", ") : t.noneListedLong}</dd>
                </>
              )}
              {meal.nutrition && (
                <dd className="col-span-2 mt-3">
                  <p className="mb-2 font-medium">{t.macros}</p>
                  <NutritionTiles nutrition={meal.nutrition} />
                </dd>
              )}
              {hasOpened && (
                <dd className="col-span-2 -ml-3 mt-2">
                  <ShareButton meals={[meal]} kind="dish" dateLabel={day.label} role={role} url={dishShareUrl(`${window.location.origin}/${lang}`, day.date, code)} label={t.shareThisDish} />
                </dd>
              )}
            </dl>
          </div>
        </div>
      </div>
    </li>
  );
}
