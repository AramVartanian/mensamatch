// The page's filters, applied on the server before the model sees the menu, so the picker can never
// suggest a dish the visitor has filtered out. Mirrors matchesFilters in src/lib/menu.ts.
import { z } from "zod";
import type { PriceRole, PromptMeal } from "./prompt.js";

export const pickerFiltersSchema = z
  .object({
    diet: z.enum(["any", "vegetarian", "vegan"]).default("any"),
    campuses: z.array(z.string().max(40)).max(12).default([]),
    maxPrice: z.number().positive().max(100).nullable().default(null),
    without: z.array(z.string().max(40)).max(30).default([]),
  })
  .strict();

export type PickerFilters = z.infer<typeof pickerFiltersSchema>;

export const NO_PICKER_FILTERS: PickerFilters = { diet: "any", campuses: [], maxPrice: null, without: [] };

const priceFor = (meal: PromptMeal, role: PriceRole): number | undefined =>
  role === "student" ? meal.price_student : role === "staff" ? meal.price_staff : meal.price_extern;

export function keepsMeal(meal: PromptMeal, filters: PickerFilters, role: PriceRole): boolean {
  const isVegan = meal.dietary.includes("vegan");
  if (filters.diet === "vegan" && !isVegan) return false;
  if (filters.diet === "vegetarian" && !isVegan && !meal.dietary.includes("vegetarian")) return false;
  if (filters.campuses.length > 0 && !filters.campuses.includes(meal.campus)) return false;
  // A dish with no allergens listed stays in: the mensa's data does not say it contains one.
  if (filters.without.some((allergen) => meal.allergens.includes(allergen))) return false;
  if (filters.maxPrice === null) return true;
  if (meal.price_unit === "100g") return false;
  const price = priceFor(meal, role);
  return typeof price === "number" && price <= filters.maxPrice;
}
