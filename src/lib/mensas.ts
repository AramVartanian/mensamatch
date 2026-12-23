import { isIsoDate } from "./menu";

/** The address parameter for a chosen day, on the menu page and on each mensa page. */
export const DAY_PARAM = "day";
// The ETH mensas that have a page of their own, at /en/mensa/<slug> and /de/mensa/<slug>.
// Names are the ones the menu route uses (ETH_LOCATIONS in api/meals.ts); a test keeps the two in step.

export interface MensaEntry {
  slug: string;
  name: string;
  campus: string;
}

export const MENSAS: readonly MensaEntry[] = [
  { slug: "polyterrasse", name: "Mensa Polyterrasse", campus: "Zentrum" },
  { slug: "archimedes", name: "Archimedes", campus: "Zentrum" },
  { slug: "clausiusbar", name: "Clausiusbar", campus: "Zentrum" },
  { slug: "dozentenfoyer", name: "Dozentenfoyer", campus: "Zentrum" },
  { slug: "food-and-lab", name: "food&lab", campus: "Zentrum" },
  { slug: "polysnack", name: "Polysnack", campus: "Zentrum" },
  { slug: "tannenbar", name: "Tannenbar", campus: "Zentrum" },
  { slug: "alumni-quattro-lounge", name: "Alumni quattro Lounge", campus: "Hönggerberg" },
  { slug: "food-market", name: "food market", campus: "Hönggerberg" },
  { slug: "fusion-meal", name: "FUSION meal", campus: "Hönggerberg" },
  { slug: "mendokoro", name: "Mendokoro", campus: "Hönggerberg" },
  { slug: "rice-up", name: "Rice Up!", campus: "Hönggerberg" },
  { slug: "octavo", name: "Octavo", campus: "Oerlikon" },
];

/** A mensa's own page; with a day, it opens on that day instead of today, like the menu page it was reached from. */
export const mensaPath = (slug: string, day?: string | null): string =>
  isIsoDate(day) ? `/mensa/${slug}?${DAY_PARAM}=${day}` : `/mensa/${slug}`;

export const mensaBySlug = (slug: string | undefined): MensaEntry | undefined => MENSAS.find((mensa) => mensa.slug === slug);

/** The mensa a menu location belongs to. The evening service ("... - Abendessen") belongs to its mensa. */
export const mensaByLocation = (location: string): MensaEntry | undefined => {
  const name = location.replace(/\s*-\s*Abendessen$/i, "");
  return MENSAS.find((mensa) => mensa.name === name);
};

const MENSA_PAGE = /^\/mensa\/([a-z0-9-]+)$/;

/** The mensa a page path (without the language) is about, or undefined when it is another page or an unknown mensa. */
export const mensaOfPath = (path: string): MensaEntry | undefined => mensaBySlug(MENSA_PAGE.exec(path)?.[1]);
