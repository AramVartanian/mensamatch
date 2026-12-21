import { isLang, type Lang } from "./i18n";

/** The language a visitor gets when the address names none. */
export const DEFAULT_LANG: Lang = "en";

/** "/" in English is "/en", "/#menus" is "/en#menus"; "/how-it-works" in German is "/de/how-it-works". */
export const langPath = (lang: Lang, path: string): string => (/^\/([?#]|$)/.test(path) ? `/${lang}${path.slice(1)}` : `/${lang}${path}`);

interface LangSplit {
  lang: Lang | null;
  /** the page inside the language, always starting with "/" */
  rest: string;
}

/** Reads the language from the first part of the address, and the page after it. */
export function splitLangPath(pathname: string): LangSplit {
  const [, first = "", ...others] = pathname.split("/");
  if (!isLang(first)) return { lang: null, rest: pathname };
  const rest = `/${others.join("/")}`.replace(/\/+$/, "");
  return { lang: first, rest: rest === "" ? "/" : rest };
}
