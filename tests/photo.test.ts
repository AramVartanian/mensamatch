import { readFileSync } from "node:fs";
import { describe, expect, test } from "vitest";
import { allergenName, paymentName } from "../src/lib/mensaWords";
import { PHOTO_QUALITY, PHOTO_WIDTHS, photoSources } from "../src/lib/photo";

const ETH_URL = "https://idapps.ethz.ch/cookpit-pub-services/v1/images/71784?client-id=ethz-wcms";

describe("photoSources", () => {
  test("tries the resized photo first and ETH's original second", () => {
    expect(photoSources(ETH_URL, "small", true)).toEqual([`/_vercel/image?url=${encodeURIComponent(ETH_URL)}&w=384&q=75`, ETH_URL]);
  });

  test("uses the original where nothing resizes, and for photos from elsewhere", () => {
    expect(photoSources(ETH_URL, "small", false)).toEqual([ETH_URL]);
    expect(photoSources("https://example.com/a.jpg", "large", true)).toEqual(["https://example.com/a.jpg"]);
    expect(photoSources(undefined, "small", true)).toEqual([]);
  });

  test("vercel.json allows exactly the sizes, quality and addresses the page asks for", () => {
    const { sizes, qualities, remotePatterns } = JSON.parse(readFileSync("vercel.json", "utf8")).images;
    const url = new URL(ETH_URL);

    expect(sizes).toEqual(Object.values(PHOTO_WIDTHS));
    expect(qualities).toEqual([PHOTO_QUALITY]);
    expect(remotePatterns).toHaveLength(1);
    expect(url.hostname).toBe(remotePatterns[0].hostname);
    expect(url.pathname).toMatch(new RegExp(remotePatterns[0].pathname));
    expect(url.search).toBe(remotePatterns[0].search);
  });
});

describe("ETH's German words", () => {
  test("allergens are English on the English page and unchanged on the German one", () => {
    expect(allergenName("Schalenfrüchte", "en")).toBe("Tree nuts");
    expect(allergenName("Schalenfrüchte", "de")).toBe("Schalenfrüchte");
    expect(allergenName("Milch, Laktose", "en")).toBe("Milk/Lactose");
    expect(allergenName("Milch, Laktose", "de")).toBe("Milch/Laktose");
  });

  test("a word that is not in the list stays as ETH wrote it", () => {
    expect(allergenName("constructor", "en")).toBe("constructor");
    expect(paymentName("Barzahlung", "en")).toBe("Barzahlung");
  });

  test("ways to pay are translated", () => {
    expect(paymentName("NFC fähige Kreditkarten", "en")).toBe("Contactless credit cards");
    expect(paymentName("TWINT Mobile App", "de")).toBe("TWINT");
  });
});
