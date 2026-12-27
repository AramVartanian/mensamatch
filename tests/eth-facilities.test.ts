import { describe, expect, test } from "vitest";
import { campusOf, locationFor, parseFacilities, placeOf, servingHours, withoutMenu } from "../server/eth-facilities";

const RAW = {
  "facility-array": [
    {
      "facility-id": 15, "facility-name": "Bellavista", building: "HGP", floor: "E", "address-line-2": "Hönggerbergring 47", "address-line-3": "8093 Zürich",
      "facility-feature-array": [{ code: 21, desc: "Terrace" }, { code: 18, desc: "Take away" }, { code: 12, desc: "Warm main meals" }, { code: 99 }, "junk"],
      "payment-option-array": [{ code: 10, desc: "TWINT mobile app" }, { desc: "Swiss Lunch-Check" }],
    },
    { "facility-id": 28, "facility-name": "Flavour Kitchen", building: "BSS", "address-line-2": "Klingelbergstrasse 48", "address-line-3": "4056 Basel" },
    { "facility-id": 1, "facility-name": " bQm ", building: "MM", "address-line-3": "8092 Zürich" },
    { "facility-name": "No id" },
    "junk",
  ],
};

describe("parseFacilities", () => {
  test("reads id, name, building, town, floor, the place features people ask about and the ways to pay, and leaves out entries it cannot read", () => {
    expect(parseFacilities(RAW)).toEqual([
      { facilityId: 15, name: "Bellavista", building: "HGP", street: "Hönggerbergring 47", town: "8093 Zürich", floor: "E", features: ["terrace", "takeAway"], payments: ["TWINT mobile app", "Swiss Lunch-Check"] },
      { facilityId: 28, name: "Flavour Kitchen", building: "BSS", street: "Klingelbergstrasse 48", town: "4056 Basel", floor: "", features: [], payments: [] },
      { facilityId: 1, name: "bQm", building: "MM", street: "", town: "8092 Zürich", floor: "", features: [], payments: [] },
    ]);
  });

  test("gives an empty list for anything that is not ETH's answer", () => {
    expect(parseFacilities(null)).toEqual([]);
    expect(parseFacilities({ "facility-array": "nope" })).toEqual([]);
    expect(parseFacilities("<html>")).toEqual([]);
  });
});

describe("placeOf", () => {
  const facility = parseFacilities(RAW)[0];

  test("puts street and town together into one address", () => {
    expect(placeOf(facility)).toEqual({ features: ["terrace", "takeAway"], payments: ["TWINT mobile app", "Swiss Lunch-Check"], building: "HGP", floor: "E", address: "Hönggerbergring 47, 8093 Zürich" });
  });

  test("gives no address without a street, because a postcode alone finds nothing", () => {
    expect(placeOf({ ...facility, street: "" }).address).toBe("");
  });

  test("drops the invisible characters ETH's street names carry", () => {
    const [mendokoro] = parseFacilities({ "facility-array": [{ "facility-id": 16, "facility-name": "Mendokoro", "address-line-2": "Stefano-\u200b Franscini-\u200bPlatz  5", "address-line-3": "8093 Zürich" }] });

    expect(placeOf(mendokoro).address).toBe("Stefano-Franscini-Platz 5, 8093 Zürich");
  });
});

describe("campusOf", () => {
  test("three-letter H buildings are on Hönggerberg, the main building HG is not", () => {
    expect(campusOf({ building: "HGP", town: "8093 Zürich" })).toBe("Hönggerberg");
    expect(campusOf({ building: "HIL", town: "8093 Zürich" })).toBe("Hönggerberg");
    expect(campusOf({ building: "HG", town: "8092 Zürich" })).toBe("Zentrum");
  });

  test("OCT is Oerlikon and everything else in Zurich counts as Zentrum", () => {
    expect(campusOf({ building: "OCT", town: "8050 Zürich" })).toBe("Oerlikon");
    expect(campusOf({ building: "MM", town: "8092 Zürich" })).toBe("Zentrum");
    expect(campusOf({ building: "", town: "8006 Zurich" })).toBe("Zentrum");
  });

  test("a mensa outside Zurich has no campus", () => {
    expect(campusOf({ building: "BSS", town: "4056 Basel" })).toBeNull();
    expect(campusOf({ building: "BSS", town: "" })).toBeNull();
  });
});

describe("servingHours", () => {
  test("joins the times ETH publishes for a meal time", () => {
    expect(servingHours({ "time-from": "11:15", "time-to": "13:30" })).toBe("11:15-13:30");
  });

  test("is null when a time is missing or not a time", () => {
    expect(servingHours({ "time-from": "11:15" })).toBeNull();
    expect(servingHours({ "time-from": "soon", "time-to": "13:30" })).toBeNull();
    expect(servingHours(null)).toBeNull();
  });
});

describe("locationFor", () => {
  const facilities = parseFacilities(RAW);

  test("makes a mensa from ETH's own list for a facility the app has no entry for", () => {
    expect(locationFor(facilities, 15, "lunch")).toEqual({ name: "Bellavista", facilityId: 15, timeSlug: "lunch", address: "ETH Hönggerberg" });
  });

  test("lists the evening service as its own mensa, like the known ones", () => {
    expect(locationFor(facilities, 1, "dinner")).toEqual({ name: "bQm - Abendessen", facilityId: 1, timeSlug: "dinner", address: "ETH Zentrum" });
  });

  test("leaves out mensas outside Zurich and facilities ETH does not list", () => {
    expect(locationFor(facilities, 28, "lunch")).toBeNull();
    expect(locationFor(facilities, 999, "lunch")).toBeNull();
  });
});

describe("withoutMenu", () => {
  const known = [
    { name: "Archimedes", facilityId: 8, timeSlug: "lunch", mealTime: "11:00-14:00", address: "ETH Zentrum" },
    { name: "Mensa Polyterrasse", facilityId: 9, timeSlug: "lunch", mealTime: "11:15-14:00", address: "ETH Zentrum" },
    { name: "Mensa Polyterrasse - Abendessen", facilityId: 9, timeSlug: "dinner", mealTime: "17:30-19:30", address: "ETH Zentrum" },
    { name: "Octavo", facilityId: 23, timeSlug: "lunch", mealTime: "11:30-13:30", address: "ETH Oerlikon" },
  ];

  test("lists the known mensas that serve nothing on the day, with their campus and usual times", () => {
    expect(withoutMenu(known, new Set(["Mensa Polyterrasse"]))).toEqual([
      { name: "Archimedes", campus: "Zentrum", hours: "11:00-14:00", dinnerHours: "" },
      { name: "Octavo", campus: "Oerlikon", hours: "11:30-13:30", dinnerHours: "" },
    ]);
  });

  test("an evening service is part of its mensa and never listed on its own", () => {
    expect(withoutMenu(known, new Set(["Archimedes", "Octavo"]))).toEqual([{ name: "Mensa Polyterrasse", campus: "Zentrum", hours: "11:15-14:00", dinnerHours: "17:30-19:30" }]);
  });

  test("adds what ETH lists about the place, when ETH's list has the mensa", () => {
    const facilities = parseFacilities({ "facility-array": [{ "facility-id": 8, "facility-name": "Archimedes", building: "GLC", floor: "E", "address-line-2": "Gloriastrasse 37/39", "address-line-3": "8092 Zürich" }] });
    const [archimedes, polyterrasse] = withoutMenu(known, new Set(["Octavo"]), facilities);

    expect(archimedes.place).toMatchObject({ building: "GLC", floor: "E", address: "Gloriastrasse 37/39, 8092 Zürich" });
    expect(polyterrasse.place).toBeUndefined();
  });

  test("is empty when every mensa serves", () => {
    expect(withoutMenu(known, new Set(["Archimedes", "Mensa Polyterrasse", "Octavo"]))).toEqual([]);
  });
});
