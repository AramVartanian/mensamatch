import { describe, expect, it } from "vitest";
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
  it("lists both languages for the start page and how it works, served from clean-url html files", () => {
    expect(SEO_ROUTES.map((r) => [r.path, r.file])).toEqual([
      ["/en", "en.html"],
      ["/en/how-it-works", "en/how-it-works.html"],
      ["/de", "de.html"],
      ["/de/how-it-works", "de/how-it-works.html"],
    ]);
  });
});

describe("renderPageHtml", () => {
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
