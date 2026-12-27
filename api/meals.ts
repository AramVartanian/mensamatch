/**
 * GET /api/meals?date=YYYY-MM-DD
 *
 * ETH (cookpit API) and UZH (ZFV GraphQL API) menus for the given date (default: today in Zurich).
 * ETH's come from a copy that api/refresh-menus.ts saves ahead of time in Vercel's Runtime Cache, so no database is needed.
 * API usage based on fflopsi/mensa-zh (MIT License).
 */
import { getCache, waitUntil } from "@vercel/functions";
import { parseEthNutrition, type Nutrition } from "../server/eth-nutrition.js";
import { isDateInRange } from "../server/date-range.js";
import { rememberGood } from "../server/menu-cache.js";
import { createSavedCopy } from "../server/saved-copy.js";
import { locationFor, parseFacilities, placeOf, type MensaPlace, servingHours, withoutMenu, type ClosedMensa, type EthFacility, type TimeSlug } from "../server/eth-facilities.js";

/** ETH's price-unit-code for a price per 100 g (10 is a portion). */
const ETH_PRICE_PER_100G = 11;

interface MealData {
  name: string;
  description?: string | null;
  price_student: number | null;
  price_staff?: number | null;
  price_extern?: number | null;
  /** "100g" for buffets ETH prices by weight; a plain portion otherwise */
  price_unit?: '100g';
  category?: string | null;
  dietary_info: string[];
  allergens: string[];
  location: string;
  image_url?: string | null;
  /** per 100 g, as ETH lists it; missing for many dishes and for every UZH dish */
  nutrition?: Nutrition;
  /** what ETH publishes about the mensa: terrace, take away, ways to pay, building and floor */
  place?: MensaPlace;
  /** "ETH Zentrum" and the like, for a mensa that is not in the lists below */
  address?: string;
  /** "11:15-13:30" as published for that day; the fixed hours of the mensa are used without it */
  hours?: string | null;
}

/**
 * Generate encoded meal ID
 * Format: LOCATION-CATEGORY-HASH
 * Example: PM-GA-a4f2, UM-MI-3b8e
 */
function generateEncodedMealId(locationName: string, category: string | null | undefined, mealName: string): string {
  // Create location abbreviation (first letters of words, max 3 chars)
  const locParts = locationName.split(/[\s-]+/).filter(p => p.length > 0);
  const locCode = locParts
    .map(p => p[0].toUpperCase())
    .join('')
    .substring(0, 3);
  
  // Create category abbreviation (first letters, max 2 chars)
  const catCode = category 
    ? category.split(/[\s-]+/).filter(p => p.length > 0)
        .map(p => p[0].toUpperCase())
        .join('')
        .substring(0, 2)
    : 'XX';
  
  // Create hash from location + category + meal name for uniqueness
  const hashInput = locationName + '|' + (category || '') + '|' + mealName;
  let hash = 0;
  for (let i = 0; i < hashInput.length; i++) {
    hash = ((hash << 5) - hash) + hashInput.charCodeAt(i);
    hash = hash & hash;
  }
  const hashCode = Math.abs(hash).toString(16).substring(0, 4).padStart(4, '0');
  
  return `${locCode}-${catCode}-${hashCode}`;
}

export function zurichTodayStr(): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Zurich' }).format(new Date());
}

/**
 * Add days to a YYYY-MM-DD string. Uses noon UTC so DST and timezones never shift the date.
 */
function addDays(dateStr: string, days: number): string {
  const d = new Date(`${dateStr}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().split('T')[0];
}

/**
 * ISO weekday number for a YYYY-MM-DD string (1=Monday, 7=Sunday)
 */
function isoWeekday(dateStr: string): number {
  const day = new Date(`${dateStr}T12:00:00Z`).getUTCDay();
  return day === 0 ? 7 : day;
}

/**
 * Monday of the week containing the given YYYY-MM-DD string
 */
function mondayOf(dateStr: string): string {
  return addDays(dateStr, 1 - isoWeekday(dateStr));
}

// ETH Location Data from assets/eth/locations.json
export const ETH_LOCATIONS = [
  { id: "67708910-6bab-4890-9c66-46cdc490dcbf", name: "Archimedes", facilityId: 8, timeSlug: "lunch", mealTime: "11:00-14:00", address: "ETH Zentrum" },
  { id: "ca3bb693-22f6-4c87-8d4d-5a73a852668b", name: "Clausiusbar", facilityId: 3, timeSlug: "lunch", mealTime: "11:00-14:00", address: "ETH Zentrum" },
  { id: "cc422893-0cd5-4250-9cca-3d23044083ac", name: "Dozentenfoyer", facilityId: 5, timeSlug: "lunch", mealTime: "11:30-13:30", address: "ETH Zentrum" },
  { id: "dde6cb52-b9df-4244-b42f-6227ffd3fec8", name: "food&lab", facilityId: 7, timeSlug: "lunch", mealTime: "11:30-13:30", address: "ETH Zentrum" },
  { id: "24e3a71a-ff05-4d20-a8c3-fa24f342c1dc", name: "Mensa Polyterrasse", facilityId: 9, timeSlug: "lunch", mealTime: "11:15-14:00", address: "ETH Zentrum" },
  { id: "58c14697-c998-42f1-b6ac-2c0bc782af6d", name: "Mensa Polyterrasse - Abendessen", facilityId: 9, timeSlug: "dinner", mealTime: "17:30-19:30", address: "ETH Zentrum" },
  { id: "f7058f19-1c57-4dd4-9e3c-d3a80bcc8b35", name: "Polysnack", facilityId: 10, timeSlug: "lunch", mealTime: "11:00-13:30", address: "ETH Zentrum" },
  { id: "490c3c0d-3ff2-45ca-b89a-c2062724dfbe", name: "Tannenbar", facilityId: 11, timeSlug: "lunch", mealTime: "11:30-13:30", address: "ETH Zentrum" },
  { id: "0414ece7-d352-4495-99ec-51e9494c5d39", name: "Alumni quattro Lounge", facilityId: 14, timeSlug: "lunch", mealTime: "11:00-16:00", address: "ETH Hönggerberg" },
  { id: "0414ece7-d352-4495-29ec-51e9814c5d39", name: "Alumni quattro Lounge - Abendessen", facilityId: 14, timeSlug: "dinner", mealTime: "16:00-20:00", address: "ETH Hönggerberg" },
  { id: "97699535-5035-42cf-a00e-4f2e3910e5f7", name: "Mendokoro", facilityId: 16, timeSlug: "lunch", mealTime: "11:15-14:00", address: "ETH Hönggerberg" },
  { id: "6bad9247-0c79-4423-9b16-33b8f74a87cd", name: "food market", facilityId: 19, timeSlug: "lunch", mealTime: "11:15-13:45", address: "ETH Hönggerberg" },
  { id: "ba70f3c8-073a-4b9c-b394-5576ec3fd834", name: "FUSION meal", facilityId: 20, timeSlug: "lunch", mealTime: "11:00-14:00", address: "ETH Hönggerberg" },
  { id: "e01cded9-53ea-47c0-9a25-2b5c85909e23", name: "Rice Up!", facilityId: 22, timeSlug: "lunch", mealTime: "10:30-14:30", address: "ETH Hönggerberg" },
  { id: "a9f579c2-1071-4e08-9e82-f68552471435", name: "Octavo", facilityId: 23, timeSlug: "lunch", mealTime: "11:30-13:30", address: "ETH Oerlikon" },
];

// UZH Location Data from assets/uzh/locations_zfv.json
const UZH_LOCATIONS: { id: string; name: string; slug: string; categoryPath: string | null; mealTime: string; address: string }[] = [
  { id: "25588906-4759-4b54-9c0e-bf7b4fd158a4", name: "Untere Mensa", slug: "untere-mensa", categoryPath: "mittag", mealTime: "11:00-14:30", address: "UZH Zentrum" },
  { id: "7a05967f-9d99-40ca-9b4b-064a81261644", name: "Untere Mensa - Abendessen", slug: "untere-mensa", categoryPath: "abend", mealTime: "17:00-19:00", address: "UZH Zentrum" },
  { id: "2e02c699-d208-4845-8b3c-519bde6b9574", name: "Obere Mensa Zentrum", slug: "obere-mensa", categoryPath: null, mealTime: "11:00-14:30", address: "UZH Zentrum" },
  { id: "4bd02416-f190-4578-be30-b407fe8711cb", name: "Lichthof Zentrum", slug: "lichthof", categoryPath: null, mealTime: "11:00-14:00", address: "UZH Zentrum" },
  { id: "575bd916-b658-4a51-a323-f87d16bfcaa6", name: "Rämi 59", slug: "rami-59", categoryPath: null, mealTime: "11:00-14:00", address: "UZH Zentrum" },
  { id: "6d268500-a1dc-4dd1-bb5f-3a1b0ebf167c", name: "Platte 14", slug: "platte-14", categoryPath: null, mealTime: "11:00-13:30", address: "UZH Zentrum" },
  { id: "db4c6c53-7d90-4aa5-a809-e3cd086e6513", name: "ZZM (Zentrum für Zahnmedizin) Mensa", slug: "zzm", categoryPath: null, mealTime: "11:00-13:45", address: "UZH Zentrum" },
  { id: "fd30cf8c-11e8-40c7-ac57-7fa6296187d9", name: "Mensa Irchel", slug: "mensa", categoryPath: null, mealTime: "11:00-14:00", address: "UZH Irchel" },
  { id: "c62c31ee-77f1-4e13-b9ad-89c1868e8932", name: "Green Kitchen Lab", slug: "green-kitchen-lab", categoryPath: null, mealTime: "11:00-14:00", address: "UZH Irchel" },
  { id: "c00789c1-d3a5-422f-91f3-9b12ca1c9d8c", name: "Seerose Irchel", slug: "seerose", categoryPath: "mittag", mealTime: "11:30-13:00", address: "UZH Irchel" },
  { id: "d1d6260e-d9ca-480b-929a-5ebcfe68bc03", name: "Seerose Irchel - Abendessen", slug: "seerose", categoryPath: "abend", mealTime: "17:00-19:30", address: "UZH Irchel" },
  { id: "50f4eedd-5c16-4677-b8a5-f9dab84b0b2e", name: "Mensa Oerlikon (Binzmühle)", slug: "mensa-binzmuhle", categoryPath: null, mealTime: "11:00-14:30", address: "UZH Other" },
  { id: "fbb986b1-36be-4fc7-b5be-4de5046a32b1", name: "Cityport Mensa", slug: "cityport", categoryPath: null, mealTime: "09:00-14:30", address: "UZH Other" },
  { id: "edc3b2cb-004c-41fc-84d3-cd9ade4dff74", name: "Tierspital Mensa", slug: "tierspital", categoryPath: null, mealTime: "06.30-16:30", address: "UZH Other" },
  { id: "7d9d696f-3c4e-4a2e-9b66-469d5d47eeea", name: "Botanischer Garten", slug: "botanischer-garten", categoryPath: null, mealTime: "08:00-15:30", address: "UZH Other" },
];

/** Longest wait for UZH's system before the day counts as not loaded. ETH's limits are in server/saved-copy.ts. */
const UPSTREAM_TIMEOUT_MS = 8_000;
/** The list of mensas only adds the ones the app does not know, so a visitor never waits long for it. */
const FACILITIES_TIMEOUT_MS = 2_000;

/** true when an entry of ETH's list counts on some day of the week that starts on the given Monday */
function isInWeek(rota: EthJson, monday: string): boolean {
  if (!rota) return false;
  const from = String(rota['valid-from'] ?? '').substring(0, 10);
  const to = String(rota['valid-to'] ?? '').substring(0, 10);
  return from <= addDays(monday, 6) && (to === '' || to >= monday);
}

/**
 * Fetch ETH weekly rotas via the cookpit-pub-services API (from mensa-zh).
 * ETH sends every later week along; only the asked one is kept, so the saved copy stays small.
 * Returns null if the request failed.
 */
async function fetchETHWeek(monday: string, timeoutMs: number): Promise<EthJson[] | null> {
  const url = `https://idapps.ethz.ch/cookpit-pub-services/v1/weeklyrotas?client-id=ethz-wcms&lang=de&rs-first=0&rs-size=500&valid-after=${monday}`;
  console.log(`[ETH] Fetching weekly rotas from: ${url}`);

  try {
    const response = await fetch(url, { signal: AbortSignal.timeout(timeoutMs) });
    if (!response.ok) {
      console.error(`[ETH] HTTP ${response.status}`);
      return null;
    }
    const data = await response.json();
    // ETH sends an empty list when nothing is served, so no list at all means something went wrong.
    const rotas = data?.['weekly-rota-array'];
    if (!Array.isArray(rotas)) {
      console.error('[ETH] The answer has no list of menus');
      return null;
    }
    console.log(`[ETH] Received ${rotas.length} weekly rotas for week of ${monday}`);
    return rotas.filter((rota) => isInWeek(rota, monday));
  } catch (error) {
    const errorMsg = error instanceof Error ? error.message : String(error);
    console.error(`[ETH] Fetch error:`, errorMsg);
    return null;
  }
}

/** ETH's own list of mensas, or null when it did not arrive. ETH always has mensas, so an empty list counts as that. */
async function loadETHFacilities(timeoutMs: number): Promise<EthFacility[] | null> {
  const url = 'https://idapps.ethz.ch/cookpit-pub-services/v1/facilities?client-id=ethz-wcms&lang=de&rs-first=0&rs-size=100';
  try {
    const response = await fetch(url, { signal: AbortSignal.timeout(timeoutMs) });
    if (!response.ok) {
      console.error(`[ETH] Facilities HTTP ${response.status}`);
      return null;
    }
    const facilities = parseFacilities(await response.json());
    return facilities.length > 0 ? facilities : null;
  } catch (error) {
    console.error(`[ETH] Facilities fetch error:`, error instanceof Error ? error.message : String(error));
    return null;
  }
}

/** true when at least one dish is listed. ETH also sends mensas without any, on holidays or when its answer is incomplete. */
const hasDishes = (rotas: EthJson[]): boolean => JSON.stringify(rotas).includes('"meal":{');

const savedOptions = {
  // Vercel sets VERCEL. Elsewhere (local work, tests) nothing is saved and ETH is asked directly.
  store: process.env.VERCEL ? getCache({ namespace: 'mensamatch' }) : null,
  inBackground: waitUntil,
  onProblem: (what: string, error?: unknown) => console.error(`[Saved menus] ${what}`, error instanceof Error ? error.message : ''),
};

// The names carry a version: raise it when the saved shape changes, so a new release never reads an old copy.
const savedWeeks = createSavedCopy<EthJson[]>({
  ...savedOptions,
  name: 'eth-week-v1',
  load: fetchETHWeek,
  isValid: (value): value is EthJson[] => Array.isArray(value),
  hasContent: hasDishes,
});
const FACILITIES_KEY = 'all';
const savedFacilities = createSavedCopy<EthFacility[]>({
  ...savedOptions,
  name: 'eth-mensas-v1',
  load: (_key, timeoutMs) => loadETHFacilities(timeoutMs),
  isValid: (value): value is EthFacility[] => Array.isArray(value),
  hasContent: (facilities) => facilities.length > 0,
  visitorTimeoutMs: FACILITIES_TIMEOUT_MS,
});

/** How long ETH's list of mensas is kept in memory. It changes a few times a year at most. */
const FACILITIES_TTL_MS = 24 * 60 * 60 * 1000;
let facilitiesCache: { facilities: EthFacility[]; loadedAt: number } | null = null;

/**
 * ETH's own list of mensas, for the ones not in ETH_LOCATIONS.
 * A failed load gives the last list, or none: the known mensas still show, and the next request tries again.
 */
async function fetchETHFacilities(): Promise<EthFacility[]> {
  if (facilitiesCache && Date.now() - facilitiesCache.loadedAt < FACILITIES_TTL_MS) return facilitiesCache.facilities;
  const facilities = await savedFacilities.get(FACILITIES_KEY);
  if (!facilities) return facilitiesCache?.facilities ?? [];
  facilitiesCache = { facilities, loadedAt: Date.now() };
  return facilities;
}

/** This week and the next three cover every day a visitor can open ahead (server/date-range.ts). One more, so Monday starts complete. */
const WEEKS_SAVED = 5;

/** Saves the coming weeks' menus and the list of mensas, one after the other to go easy on ETH. */
export async function refreshSavedMenus(): Promise<{ saved: number; failed: string[] }> {
  const thisMonday = mondayOf(zurichTodayStr());
  const mondays = Array.from({ length: WEEKS_SAVED }, (_, week) => addDays(thisMonday, week * 7));
  const jobs = [
    ...mondays.map((monday) => ({ what: `week of ${monday}`, run: () => savedWeeks.refresh(monday) })),
    { what: 'list of mensas', run: () => savedFacilities.refresh(FACILITIES_KEY) },
  ];
  const failed: string[] = [];
  for (const { what, run } of jobs) if (!(await run())) failed.push(what);
  return { saved: jobs.length - failed.length, failed };
}

/** ETH's JSON as it arrives. It has no published shape, so every read below may fail; orNothing catches that. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type EthJson = any;

interface LineContext {
  facilityId: number;
  timeSlug: TimeSlug;
  mealTime: EthJson;
  facilities: readonly EthFacility[];
}

/** One counter's dish. Null when there is none, or only a "closed" notice. */
function parseETHLine(line: EthJson, { facilityId, timeSlug, mealTime, facilities }: LineContext): MealData | null {
  const meal = line.meal;
  if (!meal) return null;

  // Find the location that matches this facility and timeSlug: a known one first,
  // otherwise any other ETH mensa in Zurich from ETH's own list
  const location =
    ETH_LOCATIONS.find(loc => loc.facilityId === facilityId && loc.timeSlug === timeSlug) ??
    locationFor(facilities, facilityId, timeSlug);
  if (!location) return null;
  const facility = facilities.find((entry) => entry.facilityId === facilityId);

  // Extract prices from meal-price-array
  const priceArray = meal['meal-price-array'] || [];
  let studentPrice = null;
  let staffPrice = null;
  let externPrice = null;

  for (const priceInfo of priceArray) {
    // Groups: "Stud.", "Int." (staff), "Ext.", "Int. & Stud.", "Alle"
    const group = (priceInfo['customer-group-desc-short'] || '').toLowerCase();
    const everyone = group.startsWith('alle');
    if (everyone || group.includes('stud')) studentPrice = priceInfo.price;
    if (everyone || group.includes('int') || group.includes('pers')) staffPrice = priceInfo.price;
    if (everyone || group.includes('ext')) externPrice = priceInfo.price;
  }

  // Extract dietary info (labels are German with lang=de: "Vegetarisch", "Vegan")
  const dietaryInfo: string[] = [];
  const mealClassArray = meal['meal-class-array'] || [];
  for (const mealClass of mealClassArray) {
    const desc = (mealClass.desc || '').toLowerCase();
    if (desc.includes('vegan')) dietaryInfo.push('vegan', 'vegetarian');
    else if (desc.includes('vegetari')) dietaryInfo.push('vegetarian');
  }

  // Extract allergens
  const allergenArray = meal['allergen-array'] || [];
  const allergens = allergenArray.map((a: EthJson) => a.desc || a['desc-short']).filter(Boolean);

  // Parse meal data properly
  // line.name is the category/station (e.g., "Local", "Garden", "Home")
  // meal.name is the actual dish name
  // meal.description is additional details/ingredients
  const category = line.name || null;
  const dishName = meal.name || '';
  const ingredients = meal.description || '';
  
  // Skip if no dish name
  if (!dishName.trim()) return null;

  // Check if this is a "closed" notice
  if (isClosedNotice(dishName + ' ' + ingredients, category || '')) {
    return null;
  }

  // Add image URL if available
  let imageUrl = meal['image-url'] || null;
  if (imageUrl) {
    imageUrl = `${imageUrl}?client-id=ethz-wcms`;
  }

  return {
    name: dishName.trim(),
    location: location.name,
    address: location.address,
    hours: servingHours(mealTime),
    category: category,
    price_student: studentPrice,
    price_staff: staffPrice,
    price_extern: externPrice,
    price_unit: meal['price-unit-code'] === ETH_PRICE_PER_100G ? '100g' : undefined,
    dietary_info: dietaryInfo,
    allergens: allergens,
    description: ingredients.replace(/\s+/g, ' ').trim() || null,
    image_url: imageUrl,
    nutrition: parseEthNutrition(meal),
    place: facility ? placeOf(facility) : undefined,
  };
}

/** Runs one part of the parsing. A part ETH sent broken is logged and left out, and the rest still counts. */
function orNothing<T>(what: string, parse: () => T[]): T[] {
  try {
    return parse();
  } catch (error) {
    console.error(`[ETH] Skipped a broken ${what}:`, error instanceof Error ? error.message : String(error));
    return [];
  }
}

/** The dishes of one mensa's week that are served on the given date. */
function parseETHRota(rota: EthJson, date: string, facilities: readonly EthFacility[]): MealData[] {
  // Only use rotas that are valid on the date
  if (rota['valid-from'] && date < rota['valid-from'].substring(0, 10)) return [];
  if (rota['valid-to'] && date > rota['valid-to'].substring(0, 10)) return [];

  // API uses 1=Monday ... 7=Sunday
  const days: EthJson[] = (rota['day-of-week-array'] || []).filter((day: EthJson) => day['day-of-week-code'] === isoWeekday(date));
  const mealTimes: EthJson[] = days.flatMap((day) => day['opening-hour-array'] || []).flatMap((hours) => hours['meal-time-array'] || []);
  return mealTimes.flatMap((mealTime) => {
    const timeSlug = parseMealTime(mealTime.name || '');
    if (!timeSlug) return [];
    const context: LineContext = { facilityId: rota['facility-id'], timeSlug, mealTime, facilities };
    return (mealTime['line-array'] || []).flatMap((line: EthJson) => orNothing('line', () => [parseETHLine(line, context)].filter((meal) => meal !== null)));
  });
}

/** The ETH dishes served on the given date (YYYY-MM-DD), from the weekly rotas. */
function parseETHMeals(rotas: EthJson[] | null, date: string, facilities: readonly EthFacility[]): MealData[] {
  const meals = (rotas ?? []).flatMap((rota) => orNothing('week', () => parseETHRota(rota, date, facilities)));
  console.log(`[ETH] ${date}: ${meals.length} meals`);
  return meals;
}

/**
 * Parse meal time string to get lunch/dinner slug
 */
function parseMealTime(mealTime: string): TimeSlug | null {
  const lower = mealTime.toLowerCase();
  if (lower.includes('mittag') || lower.includes('lunch') || lower.includes('pranzo')) {
    return 'lunch';
  }
  if (lower.includes('abend') || lower.includes('dinner') || lower.includes('cena')) {
    return 'dinner';
  }
  return null;
}

/**
 * Check if a menu item is a "closed" notice
 */
function isClosedNotice(description: string, title: string): boolean {
  const closedPhrases = [
    'We look forward to serving you this menu again soon!',
    'Dieses Menu servieren wir Ihnen gerne bald wieder!',
    'Ausverkauft',
    'ausverkauft',
    'is closed',
    'geschlossen',
    'Closed',
    'Geschlossen',
    'novalue',
  ];

  return closedPhrases.some(phrase =>
    description.includes(phrase) || title.includes(phrase)
  );
}

/** The key for UZH's menus, ZFV_API_KEY in the Vercel project's environment variables. Empty while UZH is not set up. */
const zfvApiKey = (): string => process.env.ZFV_API_KEY ?? '';

/**
 * Fetch the current week's UZH menus from the ZFV GraphQL API (from mensa-zh).
 * Returns null if the request failed.
 */
async function fetchUZHWeek(apiKey: string): Promise<any[] | null> {
  try {
    // Build GraphQL query for the week
    const dayQuery = `
      date { weekdayNumber }
      menuItems {
        prices { amount }
        ... on OutletMenuItemDish {
          category { name path }
          dish {
            allergens { allergen { name } }
            name_i18n { label locale }
            media { media { url } }
            isVegetarian isVegan
          }
        }
      }
    `;

    // Query for the current week (simpler approach - get all week data)
    const graphqlQuery = {
      query: `query Client {
        organisation(where: {id: "cm1tjaby3002o72q4lhhak996", tenantId: "zfv"}) {
          outlets(take: 100) {
            slug
            calendar {
              week {
                daily { ${dayQuery} }
              }
            }
          }
        }
      }`,
      operationName: "Client"
    };

    const response = await fetch('https://api.zfv.ch/graphql', {
      method: 'POST',
      headers: {
        'Accept': '*/*',
        'Content-Type': 'application/json',
        'api-key': apiKey,
      },
      body: JSON.stringify(graphqlQuery),
      signal: AbortSignal.timeout(UPSTREAM_TIMEOUT_MS),
    });

    if (!response.ok) {
      console.log(`[UZH] GraphQL API HTTP ${response.status}`);
      return null;
    }

    const result = await response.json();

    if (result.errors) {
      console.error('[UZH] GraphQL errors:', JSON.stringify(result.errors));
      return null;
    }

    if (!result.data?.organisation?.outlets) {
      console.log('[UZH] No outlets data in GraphQL response');
      return null;
    }

    console.log(`[UZH] Found ${result.data.organisation.outlets.length} outlets in GraphQL response`);
    return result.data.organisation.outlets;
  } catch (error) {
    const errorMsg = error instanceof Error ? error.message : String(error);
    console.error(`[UZH] GraphQL fetch error:`, errorMsg);
    return null;
  }
}

/**
 * Extract the UZH meals served on the given date (YYYY-MM-DD) from the current week's outlets
 */
function parseUZHMeals(outlets: any[] | null, date: string): MealData[] {
  const allMeals: MealData[] = [];
  if (!outlets) return allMeals;

  const targetWeekdayNumber = isoWeekday(date);

  try {
    for (const outlet of outlets) {
      const outletSlug = outlet.slug;
      const dailyMenus = outlet.calendar?.week?.daily || [];

      // Find matching location configs for this outlet
      const matchingLocations = UZH_LOCATIONS.filter(loc => loc.slug === outletSlug);

      for (const location of matchingLocations) {
        for (const day of dailyMenus) {
          const weekdayNumber = day.date?.weekdayNumber;

          // Filter: only process meals for the requested day
          if (weekdayNumber !== targetWeekdayNumber) {
            continue; // Skip this day - not the day we're scraping for
          }

          const menuItems = day.menuItems || [];

          for (const item of menuItems) {
            // Filter by category path if specified
            if (location.categoryPath) {
              const categoryPaths = item.category?.path || [];
              const hasMatchingPath = categoryPaths.some((path: string) =>
                path.includes(location.categoryPath!)
              );
              if (!hasMatchingPath) continue;
            }

            const dish = item.dish;
            if (!dish) continue;

            // Get dish name from i18n (German preferred, fallback to English)
            const deName = dish.name_i18n?.find((n: any) => n.locale === 'de')?.label;
            const enName = dish.name_i18n?.find((n: any) => n.locale === 'en')?.label;
            const dishName = deName || enName;

            if (!dishName || !dishName.trim()) continue;

            // Check if this is a "closed" notice
            if (isUZHClosedNotice(dishName)) {
              continue;
            }

            // Parse dish name and ingredients
            // Format: "Dish Name, ingredient1, ingredient2, ..."
            const parts = dishName.split(',').map((p: string) => p.trim());
            const name = parts[0] || dishName; // First part is the name
            const ingredients = parts.slice(1).join(', '); // Rest are ingredients

            // Extract prices
            const prices = (item.prices || [])
              .map((p: any) => p.amount ? parseFloat(p.amount) : null)
              .filter((p: number | null) => p !== null)
              .sort((a: number, b: number) => a - b);

            // Extract allergens
            const allergens = (dish.allergens || [])
              .map((a: any) => a.allergen?.name)
              .filter(Boolean);

            // Extract dietary info
            const dietaryInfo: string[] = [];
            if (dish.isVegan) dietaryInfo.push('vegan', 'vegetarian');
            else if (dish.isVegetarian) dietaryInfo.push('vegetarian');

            // Get image URL
            const imageUrl = dish.media?.[0]?.media?.url || null;

            allMeals.push({
              name: name,
              location: location.name,
              category: item.category?.name || null,
              price_student: prices[0] || null,
              price_staff: prices[1] || prices[0] || null,
              price_extern: prices[2] || prices[0] || null,
              dietary_info: dietaryInfo,
              allergens: allergens,
              description: ingredients || null,
              image_url: imageUrl,
            });
          }
        }
      }
    }

  } catch (error) {
    const errorMsg = error instanceof Error ? error.message : String(error);
    console.error(`[UZH] Parse error:`, errorMsg);
  }

  console.log(`[UZH] ${date}: ${allMeals.length} meals`);
  return allMeals;
}

/**
 * Check if a UZH menu description is a "closed" notice
 */
function isUZHClosedNotice(description: string): boolean {
  const closedPhrases = [
    'kein Abendessen',
    'no dinner',
    'geschlossen',
    'is closed',
    'Wir sind ab Vollsemester',
    'Betriebsferien',
  ];

  return closedPhrases.some(phrase => description.includes(phrase));
}

export type UiMeal = ReturnType<typeof toUiMeal>;

function toUiMeal(meal: MealData, date: string) {
  const config = [...ETH_LOCATIONS, ...UZH_LOCATIONS].find(l => l.name === meal.location);
  const address = meal.address ?? config?.address ?? 'ETH Other';
  const university = address.startsWith('UZH') ? 'UZH' : 'ETH';
  // The hours published for that day win over the mensa's usual hours (holiday weeks close earlier)
  const hours = meal.hours ?? config?.mealTime ?? '';
  const [start, end] = hours.split('-').map(t => t.trim().replace('.', ':'));
  return {
    encoded_meal_code: generateEncodedMealId(meal.location, meal.category, meal.name),
    availability_date: date,
    name: meal.name,
    location: meal.location,
    // "ETH Zentrum" becomes "Zentrum": the campus is what people filter by
    campus: address.replace(/^(ETH|UZH)\s+/, ''),
    university,
    price_student: meal.price_student ?? undefined,
    price_staff: meal.price_staff ?? meal.price_student ?? undefined,
    price_extern: meal.price_extern ?? meal.price_student ?? undefined,
    price_unit: meal.price_unit,
    dietary: [...new Set(meal.dietary_info)],
    description: meal.description ?? undefined,
    availability: start && end ? `${start} - ${end}` : '',
    category: meal.category ?? undefined,
    allergens: meal.allergens,
    image_url: meal.image_url ?? undefined,
    nutrition: meal.nutrition,
    place: meal.place,
  };
}

/** ETH answers with a whole week, so looking for the next open day over the holidays asks once per week, not per day. */
const ethWeek = rememberGood(savedWeeks.get,(rotas) => rotas !== null);
/** The ZFV API only knows the current week, so there is one answer to remember. */
const uzhWeek = rememberGood(() => fetchUZHWeek(zfvApiKey()),(outlets) => outlets !== null);

export interface Menu {
  date: string;
  meals: UiMeal[];
  sources: { eth: boolean; uzh: boolean };
  /** ETH mensas the app knows that serve nothing on this day. Empty when ETH did not answer. */
  closed: ClosedMensa[];
  /** true when a source that should have answered did not, ETH's list of mensas included: without it some mensas are missing */
  failed: boolean;
}

/** The menu of one day (YYYY-MM-DD) from every source, deduplicated. */
export async function loadMenu(date: string): Promise<Menu> {
  // The ZFV API only returns the current week. Without a key UZH is not asked, and that is not a failure.
  const asksUzh = zfvApiKey() !== '' && mondayOf(date) === mondayOf(zurichTodayStr());
  const [ethRotas, ethFacilities, uzhOutlets] = await Promise.all([
    ethWeek(mondayOf(date)),
    fetchETHFacilities(),
    asksUzh ?uzhWeek(mondayOf(date)) : Promise.resolve(null),
  ]);

  const ethMeals = parseETHMeals(ethRotas, date, ethFacilities);
  const scraped = [...ethMeals, ...parseUZHMeals(uzhOutlets, date)];
  const closed = ethRotas === null ? [] : withoutMenu(ETH_LOCATIONS, new Set(ethMeals.map(meal => meal.location)), ethFacilities);

  // Deduplicate by meal code
  const unique = new Map<string, UiMeal>();
  for (const meal of scraped) {
    const ui = toUiMeal(meal, date);
    unique.set(ui.encoded_meal_code, ui);
  }

  return {
    date,
    meals: [...unique.values()],
    sources: { eth: ethRotas !== null, uzh: uzhOutlets !== null },
    closed,
    failed: ethRotas === null || ethFacilities.length === 0 || (asksUzh && uzhOutlets === null),
  };
}

/** How long the CDN may share an answer. Without ETH's menus only a moment, so "Try again" really tries again. */
function cacheControl(hasEth: boolean, failed: boolean): string {
  if (!hasEth) return 'public, s-maxage=15';
  return failed ? 'public, s-maxage=300, stale-while-revalidate=600' : 'public, s-maxage=1800, stale-while-revalidate=600';
}

export async function GET(request: Request): Promise<Response> {
  const url = new URL(request.url);
  const requested = url.searchParams.get('date');
  const today = zurichTodayStr();
  // Only days that can have a menu, so nobody can make the server fetch from ETH for any date they like.
  // Answering with today instead would show today's dishes under the date that was asked for.
  if (requested && !isDateInRange(requested, today)) {
    return new Response(JSON.stringify({ error: 'There is no menu for this date' }), { status: 400, headers: { 'Content-Type': 'application/json' } });
  }
  const date = requested || today;
  const { meals, sources, closed, failed } = await loadMenu(date);

  return new Response(JSON.stringify({ date, meals, totalCount: meals.length, sources, closed }), {
    headers: {
      'Content-Type': 'application/json',
      'Cache-Control': cacheControl(sources.eth, failed),
    },
  });
}
