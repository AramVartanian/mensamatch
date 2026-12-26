import { MESSAGES, type Lang } from "./i18n";
import { mensaOfPath } from "./mensas";
import { IS_APP, SITE_NAME } from "./site";

/** The browser title of a page, given its path without the language. The same for the server's HTML and the running app. */
export function pageTitle(lang: Lang, path: string): string {
  const t = MESSAGES[lang];
  if (path === "/how-it-works") return `${t.techTitle} | ${SITE_NAME}`;
  if (path === "/you") return `${IS_APP ? t.settings : t.yourPage} | ${SITE_NAME}`;
  const mensa = mensaOfPath(path);
  return mensa ? `${t.mensaPageTitle(mensa.name)} | ${SITE_NAME}` : t.pageTitle;
}
