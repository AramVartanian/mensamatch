import type { MouseEvent } from "react";
import { Settings, Utensils, type LucideIcon } from "lucide-react";
import { useLocation } from "react-router-dom";
import { TransitionLink } from "@/components/TransitionLink";
import { useI18n } from "@/hooks/useI18n";
import { splitLangPath } from "@/lib/langPath";
import { IS_APP } from "@/lib/site";
import { cn } from "@/lib/utils";

interface TabProps {
  to: string;
  label: string;
  icon: LucideIcon;
  isOpen: boolean;
}

function Tab({ to, label, icon: Icon, isOpen }: TabProps) {
  const { pathname } = useLocation();
  // Like in other iPhone apps, tapping the open tab goes back to its top.
  const onClick = (event: MouseEvent<HTMLAnchorElement>) => {
    if (splitLangPath(pathname).rest !== to) return;
    event.preventDefault();
    window.scrollTo({ top: 0 });
  };
  return (
    <TransitionLink
      to={to}
      onClick={onClick}
      aria-current={isOpen ? "page" : undefined}
      className={cn("flex h-14 flex-1 flex-col items-center justify-center gap-1 text-xs font-medium big:h-[68px] big:gap-[4px] big:text-[16px]", isOpen ? "text-foreground" : "text-muted-foreground")}
    >
      <Icon className="h-6 w-6 big:h-[28px] big:w-[28px]" strokeWidth={isOpen ? 2.25 : 1.75} aria-hidden="true" />
      {label}
    </TransitionLink>
  );
}

/** Only in the app: Menus and Settings along the bottom of every page, above the home indicator. Like iOS's own, it stops growing with large text. */
export function AppTabs() {
  const { t } = useI18n();
  const { rest } = splitLangPath(useLocation().pathname);
  if (!IS_APP) return null;
  return (
    <>
      {/* Keeps the end of the page clear of the bar, with some air above it. */}
      <div aria-hidden="true" className="h-[calc(6rem+env(safe-area-inset-bottom))] big:h-[calc(108px+env(safe-area-inset-bottom))]" />
      <nav aria-label={t.tabs} className="fixed inset-x-0 bottom-0 z-40 border-t border-border bg-background/90 pb-[env(safe-area-inset-bottom)] backdrop-blur-md [view-transition-name:app-tabs]">
        <div className="mx-auto flex max-w-md big:max-w-[448px]">
          <Tab to="/" label={t.menusNav} icon={Utensils} isOpen={rest === "/" || rest.startsWith("/mensa/")} />
          <Tab to="/you" label={t.settings} icon={Settings} isOpen={rest === "/you"} />
        </div>
      </nav>
    </>
  );
}
