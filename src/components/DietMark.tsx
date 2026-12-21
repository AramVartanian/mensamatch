import { Leaf, Vegan, type LucideIcon } from "lucide-react";
import { useI18n } from "@/hooks/useI18n";
import { cn } from "@/lib/utils";

export type MarkedDiet = "vegan" | "vegetarian";

const ICONS: Record<MarkedDiet, LucideIcon> = { vegan: Vegan, vegetarian: Leaf };

/** The icon alone, for places that already name the diet in words (the diet filter). */
export function DietIcon({ diet, className }: { diet: MarkedDiet; className?: string }) {
  const Icon = ICONS[diet];
  return <Icon className={cn("h-4 w-4", className)} strokeWidth={1.75} aria-hidden="true" />;
}

/** The mark next to a dish name. The diet filter shows the same icons with their names, so the icon is explained on the page. */
export function DietMark({ diet }: { diet: MarkedDiet }) {
  const { t } = useI18n();
  const name = t.diets[diet];
  return (
    <span title={name} className="inline-flex translate-y-0.5 self-center">
      <DietIcon diet={diet} />
      <span className="sr-only">{name}</span>
    </span>
  );
}
