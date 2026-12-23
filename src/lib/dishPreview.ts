import { MESSAGES, type Lang } from "./i18n";
import { PRICE_ROLES, dishTitle, formatPrice, longDate, mensaName, priceFor, sideDishes, type Meal } from "./menu";
import { isEthPhoto } from "./photo";
import { SHARE_IMAGE, type LinkPreview } from "./seoPages";

/**
 * The link preview for a shared dish (`?dish=<code>`): its name and mensa, the day, the sides and the prices, with the
 * dish's own photo. So one pasted message carries the picture, and nobody has to send it separately.
 */
export function dishPreview(meals: readonly Meal[], code: string | null, day: string, lang: Lang): LinkPreview | undefined {
  if (!code) return undefined;
  const meal = meals.find((candidate) => candidate.encoded_meal_code === code);
  if (!meal) return undefined;
  const t = MESSAGES[lang];
  const place = `${mensaName(meal.location, t.dinner)} (${meal.campus})`;
  const prices = PRICE_ROLES.map((role) => {
    const price = formatPrice(priceFor(meal, role));
    return price ? `${t.roleShort[role]} ${price}` : "";
  }).filter(Boolean);
  const description = [longDate(day, t.locale), sideDishes(meal.description), prices.length > 0 ? `CHF ${prices.join(", ")}` : ""].filter(Boolean).join(". ");
  return {
    title: t.dishPreviewTitle(dishTitle(meal.name), place),
    description,
    image: isEthPhoto(meal.image_url) ? meal.image_url : SHARE_IMAGE,
  };
}
