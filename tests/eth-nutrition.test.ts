import { describe, expect, test } from "vitest";
import { parseEthNutrition } from "../server/eth-nutrition";
import { isProteinRich } from "../src/lib/nutrition";

const CORDON_BLEU = {
  energy: "809",
  "energy-outdated": "193",
  protein: "6.7",
  fat: "12",
  "saturated-fatty-acids": "1.5",
  carbohydrates: "15",
  sugar: "1.0",
  salt: "1.22",
};

describe("parseEthNutrition", () => {
  test("reads the values per 100 g, with kcal from ETH's own kcal field", () => {
    expect(parseEthNutrition(CORDON_BLEU)).toEqual({ kcal: 193, protein: 6.7, fat: 12, carbs: 15, sugar: 1, salt: 1.22 });
  });

  test("works out kcal from kJ when the kcal field is missing", () => {
    expect(parseEthNutrition({ ...CORDON_BLEU, "energy-outdated": null })?.kcal).toBe(193);
  });

  test("treats a dish without values, or with every value at zero, as having none", () => {
    expect(parseEthNutrition({ name: "Rice Up! Bowl", protein: null, fat: null })).toBeUndefined();
    expect(parseEthNutrition({ energy: "0.0", "energy-outdated": "0.0", protein: "0.0", fat: "0.0", carbohydrates: "0.0" })).toBeUndefined();
  });

  test("leaves out sugar and salt when they are not given", () => {
    const parsed = parseEthNutrition({ ...CORDON_BLEU, sugar: null, salt: "" });
    expect(parsed).toEqual({ kcal: 193, protein: 6.7, fat: 12, carbs: 15 });
  });
});

describe("isProteinRich", () => {
  test("is true when at least a fifth of the energy comes from protein", () => {
    expect(isProteinRich({ kcal: 90, protein: 5.7, fat: 4.9, carbs: 8.7 })).toBe(true);
    expect(isProteinRich({ kcal: 193, protein: 6.7, fat: 12, carbs: 15 })).toBe(false);
    expect(isProteinRich(undefined)).toBe(false);
  });
});
