// Nutrition values from ETH's menu system. They are per 100 g of the dish as served, not per portion:
// ETH publishes no portion weights, so a per-plate total cannot be worked out honestly.

export interface Nutrition {
  kcal: number;
  /** grams per 100 g */
  protein: number;
  fat: number;
  carbs: number;
  sugar?: number;
  salt?: number;
}

const KJ_PER_KCAL = 4.184;

/** ETH sends numbers as strings ("6.7"); empty, missing or non-numeric values count as not given. */
function toNumber(value: unknown): number | undefined {
  if (typeof value === "number") return Number.isFinite(value) ? value : undefined;
  if (typeof value !== "string" || value.trim() === "") return undefined;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : undefined;
}

/** The nutrition of one ETH dish, or undefined when ETH lists none (missing values, or every value at zero). */
export function parseEthNutrition(meal: Record<string, unknown>): Nutrition | undefined {
  const protein = toNumber(meal.protein);
  const fat = toNumber(meal.fat);
  const carbs = toNumber(meal.carbohydrates);
  if (protein === undefined || fat === undefined || carbs === undefined) return undefined;

  // "energy-outdated" holds kcal and "energy" kJ; the kcal field wins when it is there.
  const kcalField = toNumber(meal["energy-outdated"]);
  const kj = toNumber(meal.energy);
  const kcal = kcalField && kcalField > 0 ? kcalField : kj && kj > 0 ? Math.round(kj / KJ_PER_KCAL) : undefined;
  if (!kcal) return undefined;

  const sugar = toNumber(meal.sugar);
  const salt = toNumber(meal.salt);
  return {
    kcal,
    protein,
    fat,
    carbs,
    ...(sugar === undefined ? {} : { sugar }),
    ...(salt === undefined ? {} : { salt }),
  };
}

const KCAL_PER_GRAM_PROTEIN = 4;
/** The usual rule for calling food high in protein: at least a fifth of its energy comes from protein. */
const PROTEIN_RICH_SHARE = 0.2;

export function isProteinRich(nutrition: Nutrition | undefined): boolean {
  if (!nutrition) return false;
  return (nutrition.protein * KCAL_PER_GRAM_PROTEIN) / nutrition.kcal >= PROTEIN_RICH_SHARE;
}

/** "6.7" or "12": one decimal at most, no trailing zero. */
export const grams = (value: number): string => String(Math.round(value * 10) / 10);
