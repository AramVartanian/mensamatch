import { DietIcon } from "./DietMark";
import { Segmented } from "./Segmented";
import { useI18n } from "@/hooks/useI18n";
import { DIETS, type Diet } from "@/lib/menu";

interface DietChoiceProps {
  diet: Diet;
  onChange(diet: Diet): void;
  className?: string;
}

/** Everything, vegetarian or vegan. The icons are the legend for the marks next to the dish names. */
export function DietChoice({ diet, onChange, className }: DietChoiceProps) {
  const { t } = useI18n();
  const options = DIETS.map((value) => ({ value, label: t.diets[value], icon: value === "any" ? null : <DietIcon diet={value} /> }));
  return <Segmented label={t.diet} value={diet} options={options} onChange={onChange} className={className} />;
}
