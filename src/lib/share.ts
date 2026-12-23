import type { Messages } from "./i18n";
import { dishTitle, formatPrice, isPer100g, mensaName, priceFor, type Meal, type PriceRole } from "./menu";

interface ShareInput {
  picks: readonly Meal[];
  /** "Friday, 18 December", in the page's language */
  dateLabel: string;
  role: PriceRole;
  /** the page for that day, so whoever gets the message can open the full menus */
  url: string;
  t: Messages;
  /** "picks" for the AI picker's answer, "dish" for one dish chosen from the list */
  kind?: ShareKind;
}

export type ShareKind = "picks" | "dish";

export interface SharePayload {
  title: string;
  /** the picks, one line each, without the link */
  text: string;
  url: string;
}

function priceLabel(meal: Meal, role: PriceRole, t: Messages): string {
  const price = formatPrice(priceFor(meal, role));
  return price ? `CHF ${price}${isPer100g(meal) ? ` ${t.pricePer100g}` : ""}` : "";
}

const placeOf = (meal: Meal, t: Messages): string => `${mensaName(meal.location, t.dinner)} (${meal.campus})`;

function pickLine(meal: Meal, role: PriceRole, t: Messages): string {
  return [dishTitle(meal.name), placeOf(meal, t), priceLabel(meal, role, t)].filter(Boolean).join(", ");
}

/** One dish from the list: where and when to eat, then the dish. The link that follows shows its photo. */
function dishText(meal: Meal, dateLabel: string, role: PriceRole, t: Messages): string {
  const dish = [dishTitle(meal.name), priceLabel(meal, role, t)].filter(Boolean).join(", ");
  return `${t.shareLetsEat(placeOf(meal, t), dateLabel)}\n${t.shareIdGet(dish)}`;
}

/**
 * The message is for the group chat, to agree on where to eat: several dishes are numbered so friends can answer
 * with a number, one dish is simply a suggestion.
 */
function voteText(picks: readonly Meal[], dateLabel: string, role: PriceRole, t: Messages): string {
  const lines = picks.map((meal) => pickLine(meal, role, t));
  if (lines.length === 1) return `${t.shareOneIntro(dateLabel)}\n${lines[0]}`;
  const options = lines.map((line, index) => `${index + 1}. ${line}`);
  return [t.shareVoteIntro(dateLabel), ...options, t.shareReplyHint].join("\n");
}

/** For the phone's share sheet: the link travels in its own field, so chat apps show a link preview of the site. */
export function pickSharePayload({ picks, dateLabel, role, url, t, kind }: ShareInput): SharePayload {
  const text = kind === "dish" && picks.length === 1 ? dishText(picks[0], dateLabel, role, t) : voteText(picks, dateLabel, role, t);
  return { title: t.shareTitle, text, url };
}

/** For the clipboard, and for shares with a picture: the same message with the link at the end. */
export function pickShareText(input: ShareInput): string {
  const { text, url } = pickSharePayload(input);
  const linkLine = input.kind === "dish" ? input.t.shareTheMenu(url) : input.t.shareAllMenus(url);
  return `${text}\n\n${linkLine}`;
}

/** The address of one dish: the page opens on that day with the dish open. */
/** `page` is the address of the menus in the sender's language, like "https://mensamatch.vercel.app/en". */
export function dishShareUrl(page: string, day: string, code: string): string {
  return `${page}?${new URLSearchParams({ day, dish: code }).toString()}`;
}

const ELLIPSIS = "\u2026";

/** Shortens a line from the end until it fits with an ellipsis. */
function withEllipsis(line: string, maxWidth: number, measure: (text: string) => number): string {
  let cut = line;
  while (cut.length > 0 && measure(`${cut}${ELLIPSIS}`) > maxWidth) cut = cut.slice(0, -1).trimEnd();
  return `${cut}${ELLIPSIS}`;
}

/**
 * Breaks text into at most `maxLines` lines no wider than `maxWidth`, between words where it can.
 * Text that does not fit ends in an ellipsis. `measure` gives a string's width (canvas measureText in the app).
 */
export function wrapLines(text: string, maxWidth: number, measure: (text: string) => number, maxLines: number): string[] {
  const lines = text
    .split(/\s+/)
    .filter(Boolean)
    .reduce<string[]>((all, word) => {
      const last = all[all.length - 1];
      if (last !== undefined && measure(`${last} ${word}`) <= maxWidth) return [...all.slice(0, -1), `${last} ${word}`];
      return [...all, word];
    }, []);
  const isCut = lines.length > maxLines;
  return lines.slice(0, maxLines).map((line, index, kept) => {
    const isLastKept = index === kept.length - 1;
    return (isCut && isLastKept) || measure(line) > maxWidth ? withEllipsis(line, maxWidth, measure) : line;
  });
}
