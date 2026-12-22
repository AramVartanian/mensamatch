import { MESSAGES, type Lang } from "./i18n";

/**
 * The app renders in the browser, so crawlers and link previews only see what index.html says.
 * At build time each public page gets its own copy of index.html with its own title, description,
 * language, canonical address and links to its other-language twin.
 */

export const SITE_URL = "https://mensamatch.vercel.app";
export const SHARE_IMAGE = `${SITE_URL}/og-image.png`;

const LANGS: readonly Lang[] = ["en", "de"];

/** The pages inside each language, as the router knows them. */
const PAGES = ["/", "/how-it-works"] as const;
type Page = (typeof PAGES)[number];

const DESCRIPTIONS: Record<Lang, Record<Page, string>> = {
  en: {
    "/": "Every dish at the ETH mensas today, with prices for students, staff and guests. Filter by diet, campus and price, or say what you feel like and get three picks from the menu.",
    "/how-it-works": "How MensaMatch reads the ETH mensa menus, picks three dishes for you, and keeps the picks honest.",
  },
  de: {
    "/": "Alle Gerichte der ETH-Mensen von heute, mit Preisen für Studierende, Mitarbeitende und Gäste. Nach Ernährung, Campus und Preis filtern oder sagen, worauf du Lust hast, und drei Vorschläge bekommen.",
    "/how-it-works": "Wie MensaMatch die Menüs der ETH-Mensen liest, drei Gerichte für dich auswählt und dabei ehrlich bleibt.",
  },
};

export interface SeoRoute {
  lang: Lang;
  page: Page;
  /** the address, e.g. "/de/how-it-works" */
  path: string;
  /** the built file that serves it, e.g. "de/how-it-works.html" */
  file: string;
}

const pathFor = (lang: Lang, page: Page): string => (page === "/" ? `/${lang}` : `/${lang}${page}`);

export const SEO_ROUTES: readonly SeoRoute[] = LANGS.flatMap((lang) =>
  PAGES.map((page) => ({ lang, page, path: pathFor(lang, page), file: `${pathFor(lang, page).slice(1)}.html` })),
);

const escapeAttr = (text: string): string =>
  text.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

const titleFor = (lang: Lang, page: Page): string =>
  page === "/" ? MESSAGES[lang].pageTitle : `${MESSAGES[lang].techTitle} | MensaMatch`;

/** The tags between the seo markers in index.html, for one page. */
export function seoHead(lang: Lang, page: Page): string {
  const url = `${SITE_URL}${pathFor(lang, page)}`;
  const title = escapeAttr(titleFor(lang, page));
  const description = escapeAttr(DESCRIPTIONS[lang][page]);
  const alternates = LANGS.map((other) => `<link rel="alternate" hreflang="${other}" href="${SITE_URL}${pathFor(other, page)}" />`);
  return [
    `<title>${title}</title>`,
    `<meta name="description" content="${description}" />`,
    `<link rel="canonical" href="${url}" />`,
    ...alternates,
    `<link rel="alternate" hreflang="x-default" href="${SITE_URL}${pathFor("en", page)}" />`,
    `<meta property="og:title" content="${title}" />`,
    `<meta property="og:description" content="${description}" />`,
    `<meta property="og:type" content="website" />`,
    `<meta property="og:url" content="${url}" />`,
    `<meta property="og:locale" content="${lang === "de" ? "de_CH" : "en_GB"}" />`,
    `<meta property="og:image" content="${SHARE_IMAGE}" />`,
    `<meta property="og:image:width" content="1200" />`,
    `<meta property="og:image:height" content="630" />`,
    `<meta name="twitter:card" content="summary_large_image" />`,
  ].join("\n    ");
}

const SEO_BLOCK = /<!-- seo:start -->[\s\S]*?<!-- seo:end -->/;

/** index.html with the language and the seo block swapped for one page. Throws if the markers are missing. */
export function renderPageHtml(html: string, lang: Lang, page: Page): string {
  if (!SEO_BLOCK.test(html)) throw new Error("index.html has no <!-- seo:start --> ... <!-- seo:end --> block");
  return html
    .replace(/<html lang="[^"]*">/, `<html lang="${lang}">`)
    .replace(SEO_BLOCK, `<!-- seo:start -->\n    ${seoHead(lang, page)}\n    <!-- seo:end -->`);
}

/** sitemap.xml listing every public page with its language twins. */
export function sitemapXml(): string {
  const urls = SEO_ROUTES.map(({ path, page }) => {
    const alternates = LANGS.map(
      (other) => `    <xhtml:link rel="alternate" hreflang="${other}" href="${SITE_URL}${pathFor(other, page)}" />`,
    ).join("\n");
    return `  <url>\n    <loc>${SITE_URL}${path}</loc>\n    <changefreq>daily</changefreq>\n${alternates}\n  </url>`;
  });
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">\n${urls.join("\n")}\n</urlset>\n`;
}
