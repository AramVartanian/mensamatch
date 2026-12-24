// ETH publishes allergens and ways to pay in German only. These are fixed lists, so they are translated by hand.
// A word that is not listed here stays as ETH wrote it, so nothing is ever left out.
import type { Lang } from "./i18n";

/** The 14 allergens Swiss mensas have to name. */
const ALLERGENS_EN: Readonly<Record<string, string>> = {
  "Ei": "Egg",
  "Erdnüsse": "Peanuts",
  "Fisch": "Fish",
  "Gluten": "Gluten",
  "Krebstiere": "Crustaceans",
  "Lupinen": "Lupin",
  "Milch, Laktose": "Milk/Lactose",
  "Schalenfrüchte": "Tree nuts",
  "Sellerie": "Celery",
  "Senf": "Mustard",
  "Sesam": "Sesame",
  "Soja": "Soy",
  "Sulfite": "Sulphites",
  "Weichtiere": "Molluscs",
};

/** Every allergen by ETH's own name, which is how a visitor's choice is stored. */
export const ALLERGENS: readonly string[] = Object.keys(ALLERGENS_EN);

const PAYMENTS_EN: Readonly<Record<string, string>> = {
  "TWINT Mobile App": "TWINT",
  "NFC fähige Kreditkarten": "Contactless credit cards",
  "Schweizer Lunch-Check": "Swiss Lunch-Check",
};

const PAYMENTS_DE: Readonly<Record<string, string>> = {
  "TWINT Mobile App": "TWINT",
  "NFC fähige Kreditkarten": "Kontaktlose Kreditkarten",
};

const lookUp = (words: Readonly<Record<string, string>>, word: string): string => new Map(Object.entries(words)).get(word) ?? word;

/** An allergen as the visitor reads it. "Milch, Laktose" is one allergen, so its comma becomes a slash. */
export function allergenName(published: string, lang: Lang): string {
  const name = published.trim();
  return (lang === "en" ? lookUp(ALLERGENS_EN, name) : name).replace(/\s*,\s*/g, "/");
}

export const paymentName = (published: string, lang: Lang): string => lookUp(lang === "en" ? PAYMENTS_EN : PAYMENTS_DE, published.trim());
