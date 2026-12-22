import { describe, expect, it } from "vitest";
import { MENSAS } from "../src/lib/mensas";
import { SEO_ROUTES, renderPageHtml, sitemapXml } from "../src/lib/seoPages";

const TEMPLATE = `<!doctype html>
<html lang="en">
  <head>
    <!-- seo:start -->
    <title>old</title>
    <!-- seo:end -->
  </head>
  <body><div id="root"></div></body>
</html>`;

describe("SEO_ROUTES", () => {
  it("lists every page in both languages", () => {
    const paths = SEO_ROUTES.map((route) => route.path);

    expect(paths).toContain("/en");
    expect(paths).toContain("/de/how-it-works");
    expect(paths).toContain("/de/mensa/polyterrasse");
    expect(paths).toHaveLength(2 * (2 + MENSAS.length));
  });

  it("gives a built file only to how it works, because a file would be served instead of the rendered menu pages", () => {
    expect(SEO_ROUTES.flatMap((route) => route.file ?? [])).toEqual(["en/how-it-works.html", "de/how-it-works.html"]);
  });
});

describe("renderPageHtml", () => {
  it("gives a mensa page its own title and address, with the name escaped", () => {
    const html = renderPageHtml(TEMPLATE, "de", "/mensa/food-and-lab");

    expect(html).toContain("<title>food&amp;lab: Menü heute | MensaMatch</title>");
    expect(html).toContain('<link rel="canonical" href="https://mensamatch.vercel.app/de/mensa/food-and-lab" />');
  });

  it("sets the language, a self canonical and both hreflang twins for a German page", () => {
    const html = renderPageHtml(TEMPLATE, "de", "/how-it-works");

    expect(html).toContain('<html lang="de">');
    expect(html).toContain('<link rel="canonical" href="https://mensamatch.vercel.app/de/how-it-works" />');
    expect(html).toContain('hreflang="en" href="https://mensamatch.vercel.app/en/how-it-works"');
    expect(html).toContain('hreflang="x-default" href="https://mensamatch.vercel.app/en/how-it-works"');
    expect(html).toContain("<title>So funktioniert MensaMatch | MensaMatch</title>");
    expect(html).not.toContain("<title>old</title>");
  });

  it("uses the large share card with the 1200x630 image", () => {
    const html = renderPageHtml(TEMPLATE, "en", "/");

    expect(html).toContain('content="summary_large_image"');
    expect(html).toContain('content="https://mensamatch.vercel.app/og-image.png"');
  });

  it("escapes quotes and apostrophes safely in attributes", () => {
    const html = renderPageHtml(TEMPLATE, "en", "/");

    expect(html).toMatch(/<meta property="og:title" content="MensaMatch: today's menus at the ETH mensas" \/>/);
    expect(html).not.toMatch(/content="[^"]*"[^ />]/);
  });

  it("refuses a template without the seo markers", () => {
    expect(() => renderPageHtml("<html lang=\"en\"><head></head></html>", "en", "/")).toThrow(/seo:start/);
  });
});

describe("sitemapXml", () => {
  it("lists every page once with its language alternates", () => {
    const xml = sitemapXml();

    expect(xml.match(/<loc>/g)).toHaveLength(SEO_ROUTES.length);
    expect(xml).toContain("<loc>https://mensamatch.vercel.app/de</loc>");
    expect(xml).toContain('xmlns:xhtml="http://www.w3.org/1999/xhtml"');
  });
});
