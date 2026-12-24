import { detectLang, isLang, type Lang } from "./i18n";
import { IS_APP } from "./site";

/** The language a visitor gets when the address names none. */
export const DEFAULT_LANG: Lang = "en";

const LANG_KEY = "mensamatch:lang";

/** Remembers the chosen language. Only the app reads it: on the site the address says which one it is. */
export function rememberLang(lang: Lang): void {
  try {
    window.localStorage.setItem(LANG_KEY, lang);
  } catch {
    // Not saved means the app opens in the phone's language next time.
  }
}

/** The language for an address that names none. The app always opens on one: it uses the last choice, then the phone's. */
export function startLang(): Lang {
  if (!IS_APP) return DEFAULT_LANG;
  try {
    const saved = window.localStorage.getItem(LANG_KEY);
    if (isLang(saved)) return saved;
  } catch {
    // Storage is blocked, so the phone's language decides.
  }
  return detectLang(navigator.languages);
}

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
