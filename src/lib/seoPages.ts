import { MESSAGES, type Lang } from "./i18n";
import { MENSAS, mensaOfPath, mensaPath } from "./mensas";
import { pageTitle } from "./pageTitle";
import { SITE_URL } from "./site";

/**
 * Every public page gets its own HTML head: title, description, language, canonical address and links to its
 * other-language twin. How it works is written at build time; the menu pages get theirs when the server renders them.
 */

export const SHARE_IMAGE = `${SITE_URL}/og-image.png`;

const LANGS: readonly Lang[] = ["en", "de"];

/** The pages inside each language, as the router knows them. */
const STATIC_PAGES = ["/how-it-works"] as const;
const PAGES: readonly string[] = ["/", ...STATIC_PAGES, ...MENSAS.map((mensa) => mensaPath(mensa.slug))];

const DESCRIPTIONS: Record<Lang, Record<"/" | "/how-it-works", string>> = {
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
  page: string;
  /** the address, e.g. "/de/how-it-works" */
  path: string;
  /** the built file that serves it, e.g. "de/how-it-works.html"; null when the server renders the page */
  file: string | null;
}

const pathFor = (lang: Lang, page: string): string => (page === "/" ? `/${lang}` : `/${lang}${page}`);

export const SEO_ROUTES: readonly SeoRoute[] = LANGS.flatMap((lang) =>
  PAGES.map((page) => {
    const path = pathFor(lang, page);
    const isStatic = (STATIC_PAGES as readonly string[]).includes(page);
    return { lang, page, path, file: isStatic ? `${path.slice(1)}.html` : null };
  }),
);

const escapeAttr = (text: string): string =>
  text.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

function descriptionFor(lang: Lang, page: string): string {
  const mensa = mensaOfPath(page);
  if (mensa) return MESSAGES[lang].mensaPageDescription(mensa.name, mensa.campus);
  return DESCRIPTIONS[lang][page === "/how-it-works" ? page : "/"];
}

/** What a chat app shows for a shared link to one dish, in place of the site's own card. */
export interface LinkPreview {
  title: string;
  description: string;
  /** an absolute address */
  image: string;
}

/** The tags between the seo markers in index.html, for one page. */
export function seoHead(lang: Lang, page: string, preview?: LinkPreview): string {
  const url = `${SITE_URL}${pathFor(lang, page)}`;
  const title = escapeAttr(pageTitle(lang, page));
  const description = escapeAttr(descriptionFor(lang, page));
  const ogTitle = preview ? escapeAttr(preview.title) : title;
  const ogDescription = preview ? escapeAttr(preview.description) : description;
  // The dish photos come in their own sizes, so the size is only given for the site's card.
  const image = preview
    ? [`<meta property="og:image" content="${escapeAttr(preview.image)}" />`]
    : [`<meta property="og:image" content="${SHARE_IMAGE}" />`, `<meta property="og:image:width" content="1200" />`, `<meta property="og:image:height" content="630" />`];
  const alternates = LANGS.map((other) => `<link rel="alternate" hreflang="${other}" href="${SITE_URL}${pathFor(other, page)}" />`);
  return [
    `<title>${title}</title>`,
    `<meta name="description" content="${description}" />`,
    `<link rel="canonical" href="${url}" />`,
    ...alternates,
    `<link rel="alternate" hreflang="x-default" href="${SITE_URL}${pathFor("en", page)}" />`,
    `<meta property="og:title" content="${ogTitle}" />`,
    `<meta property="og:description" content="${ogDescription}" />`,
    `<meta property="og:type" content="website" />`,
    `<meta property="og:url" content="${url}" />`,
    `<meta property="og:locale" content="${lang === "de" ? "de_CH" : "en_GB"}" />`,
    ...image,
    `<meta name="twitter:card" content="summary_large_image" />`,
  ].join("\n    ");
}

const SEO_BLOCK = /<!-- seo:start -->[\s\S]*?<!-- seo:end -->/;

/** index.html with the language and the seo block swapped for one page. Throws if the markers are missing. */
export function renderPageHtml(html: string, lang: Lang, page: string, preview?: LinkPreview): string {
  if (!SEO_BLOCK.test(html)) throw new Error("index.html has no <!-- seo:start --> ... <!-- seo:end --> block");
  return html
    .replace(/<html lang="[^"]*">/, `<html lang="${lang}">`)
    .replace(SEO_BLOCK, () => `<!-- seo:start -->\n    ${seoHead(lang, page, preview)}\n    <!-- seo:end -->`);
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
