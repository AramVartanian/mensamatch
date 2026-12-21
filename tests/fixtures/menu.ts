// A small day of real dishes (Friday 18 December 2026), used by the unit tests and the live evals.
import type { PromptMeal } from "../../server/ai/prompt.js";

const dish = (code: string, location: string, campus: string, name: string, prices: [number, number, number], dietary: string[], description: string, allergens: string[]): PromptMeal => ({
  encoded_meal_code: code,
  name,
  location,
  campus,
  availability: "11:15 - 14:00",
  price_student: prices[0],
  price_staff: prices[1],
  price_extern: prices[2],
  dietary,
  description,
  allergens,
});

export const MENU: PromptMeal[] = [
  dish("poly-hongkong", "Mensa Polyterrasse", "Zentrum", "Hong Kong Rice", [7, 11.5, 14.5], ["vegetarian"], "Lotuswurzeln | Kefen | Sojasprossen | Maiskölbchen | Sesamöl | Erdnüsse", ["Erdnüsse", "Soja", "Sesam"]),
  dish("poly-bolo", "Mensa Polyterrasse", "Zentrum", "Spaghetti Bolo", [7, 11.5, 14.5], ["vegan", "vegetarian"], "Linsenbolognese | Vegane Reibkäse | Salat", ["Gluten"]),
  dish("poly-schnitzel", "Mensa Polyterrasse", "Zentrum", "Paniertes Schweinsschnitzel", [12.5, 14.5, 18.5], [], "Champignonsauce | Käsespätzle | Gemüse Brunoise | Onion Rings", ["Gluten", "Milch", "Ei"]),
  dish("claus-curry", "Clausiusbar", "Zentrum", "INDISCHES GEMÜSE CURRY", [8.9, 11.9, 13.9], ["vegan", "vegetarian"], "Kokosmilch | Linsen Kurkuma | Ingwer Basmatireis", []),
  dish("claus-bulgogi", "Clausiusbar", "Zentrum", "BULGOGI", [9.2, 12.2, 14.5], [], "Schwein Schnitzel - Koreanische Art | Gochujang | Ingwer | Sesamöl", ["Soja", "Sesam"]),
  dish("market-thai", "food market", "Hönggerberg", "Rotes Thai Curry", [7, 11.5, 14.5], ["vegan", "vegetarian"], "Tofu | Karotten | Broccoli | Peperoni | Erdnüssen | Basmatireis", ["Erdnüsse", "Soja"]),
  dish("market-gamberoni", "food market", "Hönggerberg", "Gamberoni al limone", [8.5, 12.5, 15.5], [], "Tagliatelle | Riesencrevetten | Zitronensauce | Reibkäse | Salat", ["Krebstiere", "Gluten", "Milch"]),
  dish("fusion-pork", "FUSION meal", "Hönggerberg", "Pulled Pork", [10.5, 13.5, 16.5], [], "Loaded Sweet Potatoes | Röstzwiebeln | Cranberrys | Apfel-Rotkabis Slaw", []),
  dish("octavo-medaillon", "Octavo", "Oerlikon", "Blumenkohl-Käse-Medaillon", [12.9, 12.9, 14.9], ["vegetarian"], "Kräuterrahmsauce | Spätzle | Rüebli | Broccoli | Beilagensalat", ["Gluten", "Milch", "Ei"]),
  dish("mendo-ramen", "Mendokoro", "Hönggerberg", "Miso Ramen", [10.5, 12.5, 15.5], ["vegetarian"], "Pak Choi | Nori | Mariniertes Ei | Gerösteter Sesam", ["Gluten", "Soja", "Ei", "Sesam"]),
];

export const DATE = "2026-12-18";
