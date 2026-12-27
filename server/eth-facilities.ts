// ETH's own list of mensas. The menu route knows the usual ones by heart; this covers any other
// ETH mensa in Zurich that publishes a menu, so a new or renamed one shows up without a code change.
import { z } from "zod";

export interface EthFacility {
  facilityId: number;
  name: string;
  /** ETH building code, e.g. "HG", "HIL", "OCT" */
  building: string;
  /** street and number, e.g. "Leonhardstrasse 34"; empty when ETH gives none */
  street: string;
  /** postcode and town, e.g. "8093 Zürich" */
  town: string;
  /** the floor letter in the building, e.g. "E"; empty when ETH gives none */
  floor: string;
  /** the facts about the place that people choose a mensa by */
  features: MensaFeature[];
  /** ways to pay as ETH names them, e.g. "TWINT mobile app" */
  payments: string[];
}

/** What a menu line says about the mensa it comes from. */
export interface MensaPlace {
  features: MensaFeature[];
  payments: string[];
  building: string;
  floor: string;
  /** "Leonhardstrasse 34, 8092 Zürich"; empty when ETH gives no street */
  address: string;
}

export const placeOf = (facility: EthFacility): MensaPlace => ({
  features: facility.features,
  payments: facility.payments,
  building: facility.building,
  floor: facility.floor,
  address: facility.street ? [facility.street, facility.town].filter(Boolean).join(", ") : "",
});

export const MENSA_FEATURES = ["terrace", "takeAway", "reservations", "dinner"] as const;
export type MensaFeature = (typeof MENSA_FEATURES)[number];

/** ETH's own feature codes for the facts worth showing. The rest (coffee, tea, desserts...) says little about the place. */
const FEATURE_CODES: Record<number, MensaFeature> = { 21: "terrace", 18: "takeAway", 19: "reservations", 23: "dinner" };

export type TimeSlug = "lunch" | "dinner";

export interface DiscoveredLocation {
  name: string;
  facilityId: number;
  timeSlug: TimeSlug;
  /** "ETH Zentrum", "ETH Hönggerberg" or "ETH Oerlikon", the same form the known mensas use */
  address: string;
}

const facilitySchema = z.object({
  "facility-id": z.number().int(),
  "facility-name": z.string().trim().min(1).max(80),
  building: z.string().trim().max(12).optional(),
  "address-line-2": z.string().max(80).optional(),
  "address-line-3": z.string().trim().max(80).optional(),
  floor: z.string().trim().max(8).optional(),
  "facility-feature-array": z.array(z.unknown()).optional(),
  "payment-option-array": z.array(z.unknown()).optional(),
});

const codeSchema = z.object({ code: z.number().int() });
const paymentSchema = z.object({ desc: z.string().trim().min(1).max(60) });

/** ETH's street names carry invisible break marks and stray spaces ("Stefano- Franscini- Platz"). */
const cleanStreet = (street: string): string => street.replace(/\u200b/g, "").replace(/\s+/g, " ").replace(/- /g, "-").trim();

/** The features from FEATURE_CODES this place has, in a fixed order; unknown codes and junk are skipped. */
function featuresOf(raw: readonly unknown[] = []): MensaFeature[] {
  const found = new Set(raw.flatMap((entry) => {
    const parsed = codeSchema.safeParse(entry);
    const feature = parsed.success ? FEATURE_CODES[parsed.data.code] : undefined;
    return feature ? [feature] : [];
  }));
  return MENSA_FEATURES.filter((feature) => found.has(feature));
}

function paymentsOf(raw: readonly unknown[] = []): string[] {
  return raw.flatMap((entry) => {
    const parsed = paymentSchema.safeParse(entry);
    return parsed.success ? [parsed.data.desc] : [];
  });
}

/** Reads the answer of ETH's facilities service. Entries it cannot read are left out. */
export function parseFacilities(raw: unknown): EthFacility[] {
  const list = z.object({ "facility-array": z.array(z.unknown()) }).safeParse(raw);
  if (!list.success) return [];
  return list.data["facility-array"].flatMap((entry) => {
    const parsed = facilitySchema.safeParse(entry);
    if (!parsed.success) return [];
    const facility = parsed.data;
    return [
      {
        facilityId: facility["facility-id"],
        name: facility["facility-name"],
        building: facility.building ?? "",
        street: cleanStreet(facility["address-line-2"] ?? ""),
        town: facility["address-line-3"] ?? "",
        floor: facility.floor ?? "",
        features: featuresOf(facility["facility-feature-array"]),
        payments: paymentsOf(facility["payment-option-array"]),
      },
    ];
  });
}

const HOENGGERBERG_BUILDING = /^H[A-Z]{2}$/;
const OERLIKON_BUILDING = "OCT";
const IN_ZURICH = /z[uü]rich/i;

/** The campus a mensa belongs to, or null when it is not in Zurich (ETH also runs mensas in Basel). */
export function campusOf(facility: Pick<EthFacility, "building" | "town">): string | null {
  if (!IN_ZURICH.test(facility.town)) return null;
  if (HOENGGERBERG_BUILDING.test(facility.building)) return "Hönggerberg";
  return facility.building === OERLIKON_BUILDING ? "Oerlikon" : "Zentrum";
}

const CLOCK = /^\d{1,2}:\d{2}$/;
const mealTimeSchema = z.object({ "time-from": z.string().regex(CLOCK), "time-to": z.string().regex(CLOCK) });

/** "11:15-13:30" from one meal time of ETH's weekly plan, or null when it carries no usable times. */
export function servingHours(mealTime: unknown): string | null {
  const parsed = mealTimeSchema.safeParse(mealTime);
  return parsed.success ? `${parsed.data["time-from"]}-${parsed.data["time-to"]}` : null;
}

/** A mensa entry for a facility the menu route has no entry for. Null when ETH does not list it or it is outside Zurich. */
export function locationFor(facilities: readonly EthFacility[], facilityId: number, timeSlug: TimeSlug): DiscoveredLocation | null {
  const facility = facilities.find((candidate) => candidate.facilityId === facilityId);
  if (!facility) return null;
  const campus = campusOf(facility);
  if (!campus) return null;
  const name = timeSlug === "dinner" ? `${facility.name} - Abendessen` : facility.name;
  return { name, facilityId, timeSlug, address: `ETH ${campus}` };
}

export interface ClosedMensa {
  name: string;
  campus: string;
  /** when it usually serves lunch, "11:15-14:00" */
  hours: string;
  /** when it usually serves dinner; empty for a mensa without an evening service */
  dinnerHours: string;
  /** missing when ETH's list of mensas did not arrive */
  place?: MensaPlace;
}

interface KnownMensa {
  name: string;
  facilityId: number;
  timeSlug: string;
  mealTime: string;
  address: string;
}

/**
 * The known mensas that serve nothing on a day, with the facts that hold on every day,
 * so the page can say they exist, where they are and when they usually serve.
 * An evening service belongs to its mensa and is not listed on its own.
 */
export function withoutMenu(known: readonly KnownMensa[], serving: ReadonlySet<string>, facilities: readonly EthFacility[] = []): ClosedMensa[] {
  return known
    .filter((location) => location.timeSlug === "lunch" && !serving.has(location.name))
    .map((location) => {
      const facility = facilities.find((entry) => entry.facilityId === location.facilityId);
      const dinner = known.find((entry) => entry.facilityId === location.facilityId && entry.timeSlug === "dinner");
      return {
        name: location.name,
        campus: location.address.replace(/^ETH\s+/, ""),
        hours: location.mealTime,
        dinnerHours: dinner?.mealTime ?? "",
        ...(facility && { place: placeOf(facility) }),
      };
    });
}
