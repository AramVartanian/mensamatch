import { Suspense, lazy, useId, type ReactNode } from "react";
import { Heart, IdCard } from "lucide-react";
import { AboutApp } from "@/components/AboutApp";
import { AllergenChips } from "@/components/AllergenChips";
import { DietChoice } from "@/components/DietChoice";
import { Segmented } from "@/components/Segmented";
import SiteFooter from "@/components/SiteFooter";
import { TopBar } from "@/components/TopBar";
import { TransitionLink } from "@/components/TransitionLink";
import { Switch } from "@/components/ui/switch";
import { useFavouriteList } from "@/hooks/useFavourites";
import { useI18n } from "@/hooks/useI18n";
import { useMenu } from "@/hooks/useMenu";
import { usePreferences } from "@/hooks/usePreferences";
import { useZurichNow } from "@/hooks/useZurichNow";
import { favouriteKey, favouritesOn, toggleFavourite, type FavouriteDish } from "@/lib/favourites";
import { LANGS, type Lang } from "@/lib/i18n";
import { ALLERGENS } from "@/lib/mensaWords";
import { PRICE_ROLES, mensaName, type Filters } from "@/lib/menu";
import { IS_APP, LEGI_URL } from "@/lib/site";

// The reminder only exists in the app, so the site never downloads the notification code.
const LunchReminder = lazy(() => import("@/components/LunchReminder").then((module) => ({ default: module.LunchReminder })));

const LANG_NAMES: Record<Lang, string> = { en: "English", de: "Deutsch" };
const LANG_OPTIONS = LANGS.map((lang) => ({ value: lang, label: LANG_NAMES[lang] }));

interface SettingProps {
  title: string;
  note?: string;
  children: ReactNode;
}

function Setting({ title, note, children }: SettingProps) {
  const id = useId();
  return (
    <section aria-labelledby={id} className="border-t border-border py-6">
      <h3 id={id} className="font-medium">{title}</h3>
      {note && <p className="mt-1 max-w-[60ch] text-sm text-muted-foreground">{note}</p>}
      <div className="mt-3">{children}</div>
    </section>
  );
}

interface FavouriteRowProps {
  dish: FavouriteDish;
  isOnToday: boolean;
}

function FavouriteRow({ dish, isOnToday }: FavouriteRowProps) {
  const { t } = useI18n();
  return (
    <li className="flex items-center gap-3 border-b border-border py-3 big:flex-wrap last:border-b-0">
      <div className="min-w-0 flex-1 big:basis-full">
        <p className="font-medium">{dish.name}</p>
        <p className="mt-0.5 text-sm text-muted-foreground">{mensaName(dish.location, t.dinner)}</p>
      </div>
      {isOnToday && <span className="shrink-0 rounded-full bg-foreground px-2.5 py-1 text-xs font-medium text-background">{t.onToday}</span>}
      <button
        type="button"
        onClick={() => toggleFavourite(dish)}
        aria-label={t.removeFavourite(dish.name)}
        className="-mr-2 grid h-11 w-11 shrink-0 place-items-center rounded-full transition-colors hover:bg-tint"
      >
        <Heart className="h-5 w-5 fill-current" aria-hidden="true" />
      </button>
    </li>
  );
}

/** Favourites, the app's lunch reminder and every setting the menus remember, in one place. All of it stays on the device. The app calls it Settings. */
const YourPage = () => {
  const { t, lang, setLang } = useI18n();
  const now = useZurichNow();
  const menu = useMenu(now.date);
  const favourites = useFavouriteList();
  const [{ role, filters, showAllergens }, updatePreferences] = usePreferences();
  const favouritesId = useId();
  const settingsId = useId();

  const keysOnToday = new Set(favouritesOn(menu.data?.meals ?? [], new Set(favourites.map(favouriteKey))).map(favouriteKey));
  // Today's favourites first, then the latest added.
  const newestFirst = [...favourites].reverse();
  const isOnToday = (dish: FavouriteDish) => keysOnToday.has(favouriteKey(dish));
  const sorted = [...newestFirst.filter(isOnToday), ...newestFirst.filter((dish) => !isOnToday(dish))];
  const changeFilters = (change: Partial<Filters>) => updatePreferences({ filters: { ...filters, ...change } });
  const allergens = [...new Set([...ALLERGENS, ...filters.without])];

  return (
    <div className="flex min-h-dvh flex-col">
      <TopBar />
      <main className="mx-auto w-full max-w-2xl flex-1 px-4 pt-8 sm:px-6 sm:pt-16 big:px-[16px]">
        <h1 className="text-[clamp(1.75rem,7vw,3.25rem)] big:text-[max(min(1.75rem,12vw),min(7vw,3.25rem))] font-medium leading-[1.05] tracking-[-0.025em]">{IS_APP ? t.settings : t.yourPage}</h1>
        <p className="mt-3 text-muted-foreground">{t.yourPageLead}</p>

        <section aria-labelledby={favouritesId} className="mt-10">
          <h2 id={favouritesId} className="text-xl font-medium tracking-[-0.01em]">{t.favourites}</h2>
          {sorted.length > 0 ? (
            <ul className="mt-2">
              {sorted.map((dish) => (
                <FavouriteRow key={favouriteKey(dish)} dish={dish} isOnToday={isOnToday(dish)} />
              ))}
            </ul>
          ) : (
            <div className="mt-3 rounded-3xl bg-tint p-5 big:p-[20px]">
              <p className="text-pretty text-muted-foreground">{t.noFavourites}</p>
              <TransitionLink to="/" className="mt-4 inline-flex h-11 items-center big:h-auto big:min-h-11 big:py-2 rounded-full bg-primary px-5 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90">
                {t.seeToday}
              </TransitionLink>
            </div>
          )}
        </section>

        {IS_APP && (
          <Suspense fallback={null}>
            <LunchReminder menuVersion={menu.dataUpdatedAt} />
          </Suspense>
        )}

        <section aria-labelledby={settingsId} className="mt-12">
          <h2 id={settingsId} className="mb-4 text-xl font-medium tracking-[-0.01em]">{IS_APP ? t.preferences : t.settings}</h2>
          <Setting title={t.prices} note={t.pricesNote}>
            <Segmented label={t.prices} value={role} options={PRICE_ROLES.map((value) => ({ value, label: t.roleShort[value] }))} onChange={(next) => updatePreferences({ role: next })} />
            {role === "student" && (
              <p className="mt-3">
                <a href={LEGI_URL} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center gap-2 text-sm font-medium underline decoration-foreground/30 underline-offset-4 hover:decoration-foreground">
                  <IdCard className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                  <span>
                    {t.showLegi}
                    <span className="sr-only">, {t.opensNewTab}</span>
                  </span>
                </a>
              </p>
            )}
          </Setting>
          <Setting title={t.diet}>
            <DietChoice diet={filters.diet} onChange={(diet) => changeFilters({ diet })} />
          </Setting>
          <Setting title={t.leaveOut} note={t.allergenNote}>
            <AllergenChips options={allergens} avoided={filters.without} onChange={(without) => changeFilters({ without })} />
          </Setting>
          <Setting title={t.showAllergens}>
            <Switch checked={showAllergens} onCheckedChange={(isOn) => updatePreferences({ showAllergens: isOn })} aria-label={t.showAllergens} />
          </Setting>
          <Setting title={t.language}>
            <Segmented label={t.language} value={lang} options={LANG_OPTIONS} onChange={setLang} />
          </Setting>
        </section>

        {IS_APP && <AboutApp />}
      </main>
      <SiteFooter />
    </div>
  );
};

export default YourPage;
