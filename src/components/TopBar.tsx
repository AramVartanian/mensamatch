import { splitLangPath } from "@/lib/langPath";
import { IdCard, UserRound } from "lucide-react";
import type { MouseEvent, ReactNode } from "react";
import { useLocation } from "react-router-dom";
import { GitHubMark } from "./BrandIcons";
import { Logo } from "./Logo";
import { Segmented } from "./Segmented";
import { TransitionLink, TransitionNavLink } from "./TransitionLink";
import { useHasScrolled } from "@/hooks/useHasScrolled";
import { useI18n } from "@/hooks/useI18n";
import { LANGS, type Lang } from "@/lib/i18n";
import { CODE_URL, IS_APP, LEGI_URL, SITE_NAME } from "@/lib/site";
import { cn } from "@/lib/utils";

export const MENUS_ID = "menus";
const LANG_OPTIONS = LANGS.map((lang) => ({ value: lang, label: lang.toUpperCase() }));
/** How far the page scrolls before the bar shows its edge. */
const SCROLLED_AFTER_PX = 8;
const LINK = "inline-flex min-h-11 items-center gap-1.5 whitespace-nowrap rounded-full px-3 text-sm big:min-h-[44px] big:px-[10px] big:text-[18px] font-medium text-foreground/75 transition-colors hover:text-foreground";

function OutLink({ href, label, className, children }: { href: string; label?: string; className?: string; children: ReactNode }) {
  const { t } = useI18n();
  return (
    <a href={href} target="_blank" rel="noopener noreferrer" aria-label={label} className={cn(LINK, className)}>
      {children}
      {!label && <span className="sr-only">{t.opensNewTab}</span>}
    </a>
  );
}

/** Scrolls to the day's menus, or opens them from another page. */
function MenusLink() {
  const { t } = useI18n();
  const { pathname } = useLocation();
  const onClick = (event: MouseEvent<HTMLAnchorElement>) => {
    const list = splitLangPath(pathname).rest === "/" ? document.getElementById(MENUS_ID) : null;
    if (!list) return;
    event.preventDefault();
    const isCalm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    list.scrollIntoView({ behavior: isCalm ? "auto" : "smooth" });
  };
  return (
    <TransitionLink to={`/#${MENUS_ID}`} onClick={onClick} className={LINK}>
      {t.menusNav}
    </TransitionLink>
  );
}

/**
 * Stays at the top while the page scrolls: the page's own ground, slightly see-through, with a hairline once scrolled.
 * Three columns across the whole window: the name on the left, Menus, How it works, Your page, Legi and GitHub in
 * the middle, the language in the right corner. Phones keep the name, the Legi, Your page and the language; the rest is in the footer.
 * In the app only the name and the Legi are left: Menus and Settings are in the tab bar (AppTabs), the rest in Settings.
 * With large text the bar stops growing, like the iPhone's own bars, and leaves the room to the page.
 */
export function TopBar() {
  const { lang, setLang, t } = useI18n();
  const isScrolled = useHasScrolled(SCROLLED_AFTER_PX);

  const legi = (
    <OutLink href={LEGI_URL}>
      <IdCard className="h-4 w-4 big:h-[24px] big:w-[24px]" strokeWidth={1.75} aria-hidden="true" />
      <span className="sr-only min-[440px]:not-sr-only sm:hidden">{t.legi}</span>
      <span className="hidden sm:inline">{t.showLegi}</span>
      <span className="sr-only">, {t.legiNote}</span>
    </OutLink>
  );

  return (
    <header
      className={cn(
        "sticky top-0 z-40 bg-background/80 pt-[env(safe-area-inset-top)] backdrop-blur-md transition-shadow [transition-duration:var(--dur-medium)] ease-out",
        isScrolled && "shadow-[0_1px_0_rgb(0_0_0/0.06)]",
      )}
    >
      <div className={cn("grid h-16 grid-cols-[1fr_auto] items-center gap-2 px-4 big:h-[72px] big:gap-[8px] big:px-[16px] sm:px-6", !IS_APP && "md:grid-cols-[1fr_auto_1fr]")}>
        <TransitionLink to="/" className="flex h-11 items-center gap-2.5 justify-self-start rounded-full font-display text-lg font-semibold tracking-[-0.02em] sm:text-[1.375rem] big:h-[44px] big:gap-[12px] big:text-[24px]">
          <Logo className="big:h-[34px] big:w-[34px]" />
          {SITE_NAME}
        </TransitionLink>

        {!IS_APP && (
          <nav aria-label={SITE_NAME} className="hidden items-center gap-1 md:flex">
            <MenusLink />
            <TransitionNavLink to="/how-it-works" className={({ isActive }) => cn(LINK, isActive && "text-foreground")}>
              {t.techNav}
            </TransitionNavLink>
            <TransitionNavLink to="/you" className={({ isActive }) => cn(LINK, isActive && "text-foreground")}>
              {t.yourPage}
            </TransitionNavLink>
            {legi}
            <OutLink href={CODE_URL} label={`${t.codeOnGitHub}, ${t.opensNewTab}`} className="text-foreground">
              <GitHubMark className="h-5 w-5" />
              <span className="hidden lg:inline">GitHub</span>
            </OutLink>
          </nav>
        )}

        <div className="-mr-1 flex items-center gap-1 justify-self-end">
          <span className={cn(!IS_APP && "md:hidden")}>{legi}</span>
          {!IS_APP && (
            <>
              <TransitionNavLink to="/you" aria-label={t.yourPage} className="grid h-11 w-11 place-items-center rounded-full text-foreground/75 transition-colors hover:text-foreground aria-[current=page]:text-foreground md:hidden">
                <UserRound className="h-5 w-5" strokeWidth={1.75} aria-hidden="true" />
              </TransitionNavLink>
              <Segmented<Lang> label={t.language} value={lang} options={LANG_OPTIONS} onChange={setLang} size="sm" />
            </>
          )}
        </div>
      </div>
    </header>
  );
}
