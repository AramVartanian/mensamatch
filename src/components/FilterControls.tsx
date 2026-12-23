import { useState } from "react";
import { Check, ChevronDown, MapPin } from "lucide-react";
import { DietIcon } from "./DietMark";
import { PriceSlider } from "./PriceSlider";
import { Segmented } from "./Segmented";
import { Popover, PopoverContent, PopoverTrigger } from "./ui/popover";
import { useI18n } from "@/hooks/useI18n";
import { allergenName } from "@/lib/mensaWords";
import type { Messages } from "@/lib/i18n";
import { DIETS, type Filters, type PriceRole } from "@/lib/menu";
import { cn } from "@/lib/utils";

interface FilterControlsProps {
  filters: Filters;
  role: PriceRole;
  /** the campuses that have dishes on the chosen day */
  campuses: readonly string[];
  /** the allergens the mensas list on the chosen day */
  allergens: readonly string[];
  /** the part of the filters that changed */
  onFiltersChange(change: Partial<Filters>): void;
}

// The icons here are the legend for the marks next to the dish names.
const dietOptions = (t: Messages) => DIETS.map((diet) => ({ value: diet, label: t.diets[diet], icon: diet === "any" ? null : <DietIcon diet={diet} /> }));

/** The button that opens a menu or panel: the same tinted ground as the other controls, its arrow turns when open. */
const triggerClass =
  "pill group justify-between gap-2 whitespace-nowrap bg-tint text-sm font-medium transition-colors [transition-duration:var(--dur-medium)] ease-out hover:bg-accent data-[state=open]:bg-accent sm:h-10";

const Chevron = () => (
  <ChevronDown className="h-4 w-4 opacity-60 transition-transform [transition-duration:var(--dur-medium)] ease-out group-data-[state=open]:rotate-180" aria-hidden="true" />
);

/** A small black count shows that a menu's filter is narrowing the list. */
const Count = ({ n }: { n: number }) => (
  <span className="nums arrive grid h-5 min-w-5 place-items-center rounded-full bg-foreground px-1.5 text-xs text-background">{n}</span>
);

interface AllergenPickerProps {
  options: readonly string[];
  avoided: readonly string[];
  onChange(avoided: string[]): void;
}

/** A panel of allergen chips. A dark chip means dishes containing it are left out. */
function AllergenPicker({ options, avoided, onChange }: AllergenPickerProps) {
  const { t, lang } = useI18n();
  // The choice is stored by ETH's own name, so it holds in both languages.
  const chips = options.map((allergen) => ({ allergen, label: allergenName(allergen, lang) })).sort((a, b) => a.label.localeCompare(b.label, lang));
  const toggle = (allergen: string) =>
    onChange(avoided.includes(allergen) ? avoided.filter((a) => a !== allergen) : [...avoided, allergen]);

  return (
    <Popover>
      <PopoverTrigger className={triggerClass} aria-label={avoided.length > 0 ? t.withoutCount(avoided.length) : t.allergens}>
        <span className="inline-flex items-center gap-2">
          {t.allergens}
          {avoided.length > 0 && <Count n={avoided.length} />}
        </span>
        <Chevron />
      </PopoverTrigger>
      <PopoverContent aria-label={t.allergens} align="start" sideOffset={6} className="w-[min(22rem,calc(100vw-2rem))] rounded-3xl p-4 shadow-lg">
        <div className="flex items-baseline justify-between gap-4">
          <p className="text-sm font-medium">{t.leaveOut}</p>
          {avoided.length > 0 && (
            <button type="button" onClick={() => onChange([])} className="relative text-sm text-muted-foreground transition-colors after:absolute after:-inset-3 hover:text-foreground">
              {t.clear}
            </button>
          )}
        </div>
        <div className="mt-3 flex flex-wrap gap-1.5">
          {chips.map(({ allergen, label }) => {
            const isAvoided = avoided.includes(allergen);
            return (
              <button
                key={allergen}
                type="button"
                aria-pressed={isAvoided}
                onClick={() => toggle(allergen)}
                className={cn(
                  "h-9 rounded-full border px-3.5 text-sm transition-[background-color,color,border-color,transform] [transition-duration:var(--dur-medium)] ease-out active:scale-[0.97]",
                  isAvoided ? "border-foreground bg-foreground text-background" : "border-input hover:border-foreground/50",
                )}
              >
                {label}
              </button>
            );
          })}
        </div>
        <p className="mt-4 text-xs text-muted-foreground">{t.allergenNote}</p>
      </PopoverContent>
    </Popover>
  );
}

interface CampusPickerProps {
  campuses: readonly string[];
  /** the one campus shown, or null for all */
  chosen: string | null;
  onChange(campus: string | null): void;
}

/** A short menu: all campuses, or one of them. */
function CampusPicker({ campuses, chosen, onChange }: CampusPickerProps) {
  const { t } = useI18n();
  const [isOpen, setIsOpen] = useState(false);
  const options = [{ value: null, label: t.allCampuses }, ...campuses.map((campus) => ({ value: campus, label: campus }))];
  const choose = (value: string | null) => {
    onChange(value);
    setIsOpen(false);
  };

  return (
    <Popover open={isOpen} onOpenChange={setIsOpen}>
      <PopoverTrigger className={triggerClass} aria-label={`${t.campus}: ${chosen ?? t.allCampuses}`}>
        <MapPin className="h-4 w-4 text-muted-foreground" aria-hidden="true" />
        <span className="flex-1 text-left">{chosen ?? t.allCampuses}</span>
        <Chevron />
      </PopoverTrigger>
      <PopoverContent aria-label={t.campus} align="start" sideOffset={6} className="w-52 rounded-3xl p-1.5 shadow-lg">
        {/* Plain buttons that say which one is chosen: a listbox role would promise arrow keys this menu does not have. */}
        <ul>
          {options.map((option) => {
            const isChosen = option.value === chosen;
            return (
              <li key={option.label}>
                <button
                  type="button"
                  aria-pressed={isChosen}
                  onClick={() => choose(option.value)}
                  className="flex h-10 w-full items-center justify-between rounded-full px-3.5 text-left text-sm transition-colors hover:bg-accent"
                >
                  {option.label}
                  {isChosen && <Check className="h-4 w-4" aria-hidden="true" />}
                </button>
              </li>
            );
          })}
        </ul>
      </PopoverContent>
    </Popover>
  );
}

/** Diet, campus, price and allergens narrow the list. The price slider uses the price role chosen in the summary line. */
export function FilterControls({ filters, role, campuses, allergens, onFiltersChange }: FilterControlsProps) {
  const { t } = useI18n();
  // An allergen ticked on another day stays in the list, so it can be seen and unticked on a day that has none of it.
  const allergenOptions = [...new Set([...allergens, ...filters.without])];
  const campus = filters.campuses.length === 1 ? filters.campuses[0] : null;

  // One row on wide screens, as wide as the ask field above it; on phones diet and price take full rows.
  return (
    <div className="mx-auto grid max-w-4xl grid-cols-2 gap-2 sm:flex sm:flex-wrap sm:items-center sm:justify-center lg:flex-nowrap">
      <Segmented label={t.diet} value={filters.diet} options={dietOptions(t)} onChange={(diet) => onFiltersChange({ diet })} className="col-span-2 lg:shrink-0" />

      {campuses.length > 1 && (
        <CampusPicker campuses={campuses} chosen={campus} onChange={(next) => onFiltersChange({ campuses: next ? [next] : [] })} />
      )}

      {allergenOptions.length > 0 && (
        <AllergenPicker options={allergenOptions} avoided={filters.without} onChange={(without) => onFiltersChange({ without })} />
      )}

      <PriceSlider
        value={filters.maxPrice}
        onChange={(maxPrice) => onFiltersChange({ maxPrice })}
        label={filters.maxPrice === null ? t.anyPrice : t.upTo(filters.maxPrice)}
        ariaLabel={t.highestPrice(t.rolePrices[role])}
        className="col-span-2 sm:w-64 lg:shrink-0"
      />
    </div>
  );
}
