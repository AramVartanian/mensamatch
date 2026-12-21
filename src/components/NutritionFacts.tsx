import { Droplet, Dumbbell, Flame, Wheat, type LucideIcon } from "lucide-react";
import { useI18n } from "@/hooks/useI18n";
import type { Messages } from "@/lib/i18n";
import { grams, type Nutrition } from "@/lib/nutrition";
import { cn } from "@/lib/utils";

interface Fact {
  key: string;
  icon: LucideIcon;
  value: string;
  unit: string;
  label: string;
}

/** The four numbers people look for, each with its own line icon. */
function factsOf(nutrition: Nutrition, t: Messages): Fact[] {
  return [
    { key: "kcal", icon: Flame, value: String(Math.round(nutrition.kcal)), unit: "kcal", label: t.nutrients.energy },
    { key: "protein", icon: Dumbbell, value: grams(nutrition.protein), unit: "g", label: t.nutrients.protein },
    { key: "carbs", icon: Wheat, value: grams(nutrition.carbs), unit: "g", label: t.nutrients.carbs },
    { key: "fat", icon: Droplet, value: grams(nutrition.fat), unit: "g", label: t.nutrients.fat },
  ];
}

/** Sugar and salt, which matter less often, as one quiet line. */
function extrasOf(nutrition: Nutrition, t: Messages): string[] {
  return [
    nutrition.sugar === undefined ? null : `${t.nutrients.sugar} ${grams(nutrition.sugar)} g`,
    nutrition.salt === undefined ? null : `${t.nutrients.salt} ${grams(nutrition.salt)} g`,
  ].filter((part): part is string => part !== null);
}

/** In an opened dish: four rounded tiles, then sugar and salt and the note that these are per 100 g. */
export function NutritionTiles({ nutrition }: { nutrition: Nutrition }) {
  const { t } = useI18n();
  const extras = extrasOf(nutrition, t);
  return (
    <div>
      <ul className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {factsOf(nutrition, t).map(({ key, icon: Icon, value, unit, label }) => (
          <li key={key} className="flex items-center gap-3 rounded-2xl bg-tint px-3.5 py-3">
            <Icon className="h-[1.125rem] w-[1.125rem] shrink-0 text-foreground/70" strokeWidth={1.75} aria-hidden="true" />
            <span className="min-w-0">
              <span className="nums block font-medium leading-tight">
                {value}
                <span className="ml-0.5 text-sm font-normal text-muted-foreground">{unit}</span>
              </span>
              <span className="block text-xs text-muted-foreground">{label}</span>
            </span>
          </li>
        ))}
      </ul>
      <p className="nums mt-2 flex flex-wrap gap-x-4 gap-y-0.5 text-xs text-muted-foreground">
        {extras.map((extra) => (
          <span key={extra} className="text-foreground/80">{extra}</span>
        ))}
        <span>{t.nutritionNote}</span>
      </p>
    </div>
  );
}

/** In a dish row and on a pick card: the same four numbers as small round chips, per 100 g. */
export function NutritionChips({ nutrition, compact = false, className }: { nutrition: Nutrition; compact?: boolean; className?: string }) {
  const { t } = useI18n();
  return (
    <ul className={cn("flex flex-wrap gap-1.5", className)} aria-label={t.macros}>
      {factsOf(nutrition, t).map(({ key, icon: Icon, value, unit, label }) => (
        <li key={key} title={label} className={cn("nums inline-flex items-center gap-1.5 rounded-full bg-tint text-xs", compact ? "h-6 pl-1.5 pr-2" : "h-7 pl-2 pr-2.5")}>
          <Icon className="h-3.5 w-3.5 text-foreground/70" strokeWidth={1.75} aria-hidden="true" />
          <span>
            {value}
            <span className="text-muted-foreground"> {unit}</span>
            <span className="sr-only"> {label}</span>
          </span>
        </li>
      ))}
    </ul>
  );
}
