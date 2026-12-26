import { useI18n } from "@/hooks/useI18n";
import { allergenName } from "@/lib/mensaWords";
import { cn } from "@/lib/utils";

interface AllergenChipsProps {
  options: readonly string[];
  avoided: readonly string[];
  onChange(avoided: string[]): void;
}

/** One chip per allergen. A dark chip means dishes containing it are left out. */
export function AllergenChips({ options, avoided, onChange }: AllergenChipsProps) {
  const { lang } = useI18n();
  // The choice is stored by ETH's own name, so it holds in both languages.
  const chips = options.map((allergen) => ({ allergen, label: allergenName(allergen, lang) })).sort((a, b) => a.label.localeCompare(b.label, lang));
  const toggle = (allergen: string) =>
    onChange(avoided.includes(allergen) ? avoided.filter((a) => a !== allergen) : [...avoided, allergen]);

  return (
    <div className="flex flex-wrap gap-1.5">
      {chips.map(({ allergen, label }) => {
        const isAvoided = avoided.includes(allergen);
        return (
          <button
            key={allergen}
            type="button"
            aria-pressed={isAvoided}
            onClick={() => toggle(allergen)}
            className={cn(
              "h-9 rounded-full border px-3.5 text-sm big:h-auto big:min-h-9 big:rounded-[1.125rem] big:py-1.5 big:text-left transition-[background-color,color,border-color,transform] [transition-duration:var(--dur-medium)] ease-out active:scale-[0.97]",
              isAvoided ? "border-foreground bg-foreground text-background" : "border-input hover:border-foreground/50",
            )}
          >
            {label}
          </button>
        );
      })}
    </div>
  );
}
