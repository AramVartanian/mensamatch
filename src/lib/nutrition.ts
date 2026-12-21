import { z } from "zod";

/** Nutrition per 100 g of the dish as served. ETH publishes no portion weights, so there is no per-plate total. */
export const nutritionSchema = z.object({
  kcal: z.number().positive(),
  protein: z.number().nonnegative(),
  fat: z.number().nonnegative(),
  carbs: z.number().nonnegative(),
  sugar: z.number().nonnegative().optional(),
  salt: z.number().nonnegative().optional(),
});
export type Nutrition = z.infer<typeof nutritionSchema>;

// The protein rule and number format are shared with the AI picker, so the page and the model always agree.
export { grams, isProteinRich } from "../../server/eth-nutrition";
