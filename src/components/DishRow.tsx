import { siteOrigin } from "@/lib/site";
import { ChevronDown, Dumbbell, Heart } from "lucide-react";
import { favouriteKey, toggleFavourite } from "@/lib/favourites";
import { useFavourites } from "@/hooks/useFavourites";
import { useEffect, useId, useRef, useState } from "react";
import { PRICE_ROLES, allergenList, counterName, dishTitle, formatPrice, isPer100g, isVegan, isVegetarian, priceFor, sideDishes, type Meal, type PriceRole } from "@/lib/menu";
import { DietMark, type MarkedDiet } from "./DietMark";
import { isProteinRich } from "@/lib/nutrition";
import { NutritionChips, NutritionExtras } from "./NutritionFacts";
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

/**
 * The dish photo. It grows when the dish is opened, so the opened dish is the same row, only bigger. A dish without a
 * photo, or one whose photo fails to load, keeps a quiet empty square so the rows stay aligned. Multiply drops the
 * white behind the bowls.
 */
function DishPhoto({ url, isOpen, hasOpened, alt }: { url: string | undefined; isOpen: boolean; hasOpened: boolean; alt: string }) {
  // The sharp version is only fetched once the dish has been opened.
  const { imageProps } = usePhoto(url, hasOpened ? "large" : "small");

  return (
    <span
      className={cn(
        "block shrink-0 big:col-span-2 overflow-hidden rounded-2xl transition-[width,height] [transition-duration:var(--dur-medium)] ease-out",
        isOpen ? "h-28 w-28 sm:h-44 sm:w-44 sm:rounded-3xl big:h-[176px] big:w-[176px]" : "h-[4.5rem] w-[4.5rem] sm:h-24 sm:w-24 big:h-[96px] big:w-[96px]",
        !imageProps && "bg-muted",
      )}
    >
      {imageProps && (
        <img {...imageProps} alt={isOpen ? alt : ""} loading="lazy" decoding="async" width={176} height={176} className="h-full w-full object-cover mix-blend-multiply transition-transform [transition-duration:var(--dur-slide)] [transition-timing-function:var(--ease-glide)] group-hover:scale-[1.06]" />
      )}
    </span>
  );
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

  const title = dishTitle(meal.name);
  const isFavourite = useFavourites().has(favouriteKey(meal));

  // The whole row opens and closes the dish: the toggle is the title, and its ::after covers the row. The share
  // button sits above that layer, so it stays its own control.
  return (
    <li ref={rowRef} className="scroll-mt-40 big:scroll-mt-0 border-b border-border last:border-b-0">
      <div
        className={cn(
          "group relative grid w-full items-start gap-x-3 py-3.5 transition-colors duration-150 hover:bg-hover has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:-outline-offset-2 has-[:focus-visible]:outline-[oklch(var(--ring))] sm:-mx-3 sm:w-[calc(100%+1.5rem)] sm:gap-x-4 sm:rounded-2xl sm:px-3",
          // With large text everything stacks: the photo, the dish across the full width, then the price.
          "big:mx-0 big:w-full big:grid-cols-[1fr_auto] big:gap-y-3 big:px-0",
          hasPhotoColumn ? "grid-cols-[auto_1fr_auto_auto]" : "grid-cols-[1fr_auto_auto]",
        )}
      >
        {hasPhotoColumn && <DishPhoto url={meal.image_url} isOpen={isOpen} hasOpened={hasOpened} alt={`${title}, ${meal.location}`} />}
        <span className="min-w-0 big:col-span-2">
          <span className="flex flex-wrap items-baseline gap-x-2.5 gap-y-1">
            {isPicked && (
              <>
                <span className="h-2 w-2 shrink-0 -translate-y-px bg-primary" aria-hidden="true" />
                <span className="sr-only">{t.pickedSr}</span>
              </>
            )}
            <button
              type="button"
              onClick={toggle}
              aria-expanded={isOpen}
              aria-controls={detailsId}
              className="text-left font-medium outline-none after:absolute after:inset-0 after:content-[''] sm:after:rounded-2xl"
            >
              {title}
            </button>
            {diet && <DietMark diet={diet} />}
            {isFavourite && (
              <>
                <Heart className="h-3.5 w-3.5 shrink-0 translate-y-0.5 fill-current text-foreground" aria-hidden="true" />
                <span className="sr-only">{t.favouriteSr}</span>
              </>
            )}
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

          {/* Opened: only what the row does not show yet. */}
          <span id={detailsId} className="reveal" data-open={isOpen} aria-hidden={!isOpen}>
            <span className={cn("transition-[visibility] duration-200", isOpen ? "visible" : "invisible")}>
              <span className="block pt-3 text-sm">
                {meal.nutrition && <NutritionExtras nutrition={meal.nutrition} />}
                <span className="nums mt-3 flex flex-wrap gap-x-5 gap-y-0.5">
                  {PRICE_ROLES.map((option) => (
                    <span key={option}>
                      <span className="text-muted-foreground">{t.roleShort[option]}</span> {formatPrice(priceFor(meal, option)) || t.unknown}
                    </span>
                  ))}
                  {isPer100g(meal) && <span className="basis-full text-muted-foreground">{t.soldByWeight}</span>}
                </span>
                {!showAllergens && (
                  // Hidden from the list, the allergens are still one tap away.
                  <span className="mt-1 block">
                    <span className="text-muted-foreground">{t.allergens}</span> {allergens.length > 0 ? allergens.join(", ") : t.noneListedLong}
                  </span>
                )}
                {!meal.nutrition && (
                  <span className="mt-1 block">
                    <span className="text-muted-foreground">{t.per100g}</span> {t.nutritionNotListed}
                  </span>
                )}
                {hasOpened && (
                  <span className="relative z-10 -ml-3 mt-2 flex w-fit flex-wrap">
                    <ShareButton meals={[meal]} kind="dish" dateLabel={day.label} role={role} url={dishShareUrl(`${siteOrigin()}/${lang}`, day.date, code)} label={t.shareThisDish} />
                    <button
                      type="button"
                      aria-pressed={isFavourite}
                      onClick={() => toggleFavourite(meal)}
                      className="inline-flex h-10 items-center big:h-auto big:min-h-10 big:py-2 big:text-left justify-center gap-2 rounded-full px-3 text-sm font-medium text-muted-foreground transition-colors [transition-duration:var(--dur-fast)] hover:bg-tint hover:text-foreground aria-pressed:text-foreground"
                    >
                      <Heart className={cn("h-4 w-4", isFavourite && "fill-current")} aria-hidden="true" />
                      {isFavourite ? t.favouriteSaved : t.favouriteSave}
                    </button>
                  </span>
                )}
              </span>
            </span>
          </span>
        </span>
        <span className="nums text-right font-medium big:text-left">
          {price || <span className="text-sm font-normal text-muted-foreground">{t.noPrice}</span>}
          {price && isPer100g(meal) && <span className="block whitespace-nowrap text-xs font-normal text-muted-foreground">{t.pricePer100g}</span>}
        </span>
        <ChevronDown className={cn("mt-1 h-4 w-4 text-muted-foreground transition-transform duration-200 ease-out", isOpen && "rotate-180")} aria-hidden="true" />
      </div>
    </li>
  );
}
