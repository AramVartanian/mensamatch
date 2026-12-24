import { createContext, useCallback, useContext, useEffect, useMemo, type ReactNode } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { MESSAGES, type Lang, type Messages } from "@/lib/i18n";
import { DEFAULT_LANG, langPath, rememberLang, splitLangPath } from "@/lib/langPath";
import { pageTitle } from "@/lib/pageTitle";

interface I18n {
  lang: Lang;
  t: Messages;
  setLang(lang: Lang): void;
  /** a page's address in the current language: "/how-it-works" becomes "/en/how-it-works" */
  to(path: string): string;
}

const I18nContext = createContext<I18n | null>(null);

/**
 * The language lives in the address (/en, /de), so a shared link opens in the language it was sent in.
 * An address without one is English; switching language swaps the first part and keeps the page, day and dish.
 */
export function I18nProvider({ children }: { children: ReactNode }) {
  const { pathname, search, hash } = useLocation();
  const navigate = useNavigate();
  const { lang: fromPath, rest } = splitLangPath(pathname);
  const lang = fromPath ?? DEFAULT_LANG;

  const setLang = useCallback(
    (next: Lang) => {
      rememberLang(next);
      navigate(`${langPath(next, rest)}${search}${hash}`);
    },
    [navigate, rest, search, hash],
  );
  const to = useCallback((path: string) => langPath(lang, path), [lang]);

  useEffect(() => {
    document.documentElement.lang = lang;
    // keep the same titles the built HTML gives crawlers (see lib/seoPages)
    document.title = pageTitle(lang, rest);
  }, [lang, rest]);

  const value = useMemo(() => ({ lang, t: MESSAGES[lang], setLang, to }), [lang, setLang, to]);
  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n(): I18n {
  const i18n = useContext(I18nContext);
  if (!i18n) throw new Error("useI18n needs an I18nProvider above it");
  return i18n;
}
