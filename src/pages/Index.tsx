import { useCallback, useEffect, useMemo, useState } from "react";
import { useLocation, useSearchParams } from "react-router-dom";
import { AskBar } from "@/components/AskBar";
import { DayMenu } from "@/components/DayMenu";
import { FilterControls } from "@/components/FilterControls";
import { MensaIndex, MensaIndexLoading } from "@/components/MensaIndex";
import { MensaSection } from "@/components/MensaSection";
import { MenuLoading, MenuMessage } from "@/components/MenuStates";
import { RoleMenu } from "@/components/RoleMenu";
import { PickCard, type PickedDish } from "@/components/PickList";
import { MAX_PLATES, type Plate } from "@/components/PlateStrip";
import { PixelGround } from "@/components/PixelGround";
import SiteFooter from "@/components/SiteFooter";
import { MENUS_ID, TopBar } from "@/components/TopBar";
import { Switch } from "@/components/ui/switch";
import { useI18n } from "@/hooks/useI18n";
import { useMenu } from "@/hooks/useMenu";
import { usePicker, usePickerEnabled, type Picker } from "@/hooks/usePicker";
import { usePreferences } from "@/hooks/usePreferences";
import { useZurichNow } from "@/hooks/useZurichNow";
import { NO_FILTERS, dishTitle, allergensOf, campusesOf, closedOn, countActiveFilters, filterGroups, groupByMensa, isIsoDate, longDate, addDays, matchesFilters, nextWeekday, startDay, weekdayLong, type Filters, type Meal } from "@/lib/menu";

const DAY_PARAM = "day";
const DISH_PARAM = "dish";
const MAX_SKIP_DAYS = 14;
const NO_MEALS: Meal[] = [];

/** A campus remembered from another day may not serve today. Filtering by it alone would hide everything without saying why. */
function usableFilters(filters: Filters, campuses: readonly string[]): Filters {
  const known = filters.campuses.filter((campus) => campuses.includes(campus));
  return known.length === filters.campuses.length ? filters : { ...filters, campuses: known };
}

const Index = () => {
  const { t, lang } = useI18n();
  const now = useZurichNow();
  const [searchParams, setSearchParams] = useSearchParams();
  const requested = searchParams.get(DAY_PARAM);
  // With no day in the address the page opens on today, or on the next day a mensa serves.
  const openingDay = startDay(now);
  const [skippedTo, setSkippedTo] = useState<string | null>(null);
  const day = isIsoDate(requested) ? requested : (skippedTo ?? openingDay);
  const isToday = day === now.date;

  const [{ role, filters: storedFilters, showAllergens }, updatePreferences] = usePreferences();
  const menu = useMenu(day);

  const meals = menu.data?.meals ?? NO_MEALS;
  const groups = useMemo(() => groupByMensa(meals), [meals]);
  const campuses = useMemo(() => campusesOf(groups), [groups]);
  const allergens = useMemo(() => allergensOf(meals), [meals]);
  const filters = useMemo(() => usableFilters(storedFilters, campuses), [storedFilters, campuses]);
  const hasPicker = usePickerEnabled();
  // The picker obeys the same filters as the list, so it never suggests a dish the list hides.
  const picker = usePicker(day, role, filters, lang);
  const visible = useMemo(() => filterGroups(groups, (meal) => matchesFilters(meal, filters, role)), [groups, filters, role]);
  const visibleCount = visible.reduce((count, group) => count + group.meals.length, 0);

  const pickerState = picker.state;
  const picked: PickedDish[] = useMemo(() => {
    if (pickerState.status !== "done" || pickerState.outcome.kind !== "picks") return [];
    const byCode = new Map(meals.map((meal) => [meal.encoded_meal_code, meal]));
    return pickerState.outcome.picks.flatMap((pick) => {
      const meal = byCode.get(pick.code);
      return meal ? [{ meal, reason: pick.reason }] : [];
    });
  }, [pickerState, meals]);
  const pickedCodes = useMemo(() => new Set(picked.map((pick) => pick.meal.encoded_meal_code)), [picked]);

  const selectDay = (next: string) => {
    setSkippedTo(null);
    setSearchParams(next === openingDay ? {} : { [DAY_PARAM]: next });
  };
  const clearFilters = () => updatePreferences({ filters: NO_FILTERS });
  const changeFilters = (change: Partial<Filters>) => updatePreferences({ filters: { ...storedFilters, ...change } });

  // Picks that are not on the menu the page shows (the menu changed in between) count as no match, never as silence.
  const hasLostPicks = pickerState.status === "done" && pickerState.outcome.kind === "picks" && picked.length === 0;
  const askPicker: Picker = hasLostPicks ? { ...picker, state: { ...pickerState, outcome: { kind: "no_match" } } } : picker;

  const isPickerOff = pickerState.status === "done" && pickerState.outcome.kind === "disabled";
  // The ask field and the filters stay in place while a day loads, so typed text and the layout survive a day change.
  const hasMenuOrLoading = menu.isPending || meals.length > 0;
  const showAsk = hasPicker && !isPickerOff && hasMenuOrLoading;
  const upcoming = nextWeekday(day);

  // Holidays: when the opening day has no menu, move on to the next weekday that has one, up to two weeks out.
  const isEmptyDay = !requested && menu.isSuccess && !menu.isFetching && meals.length === 0;
  useEffect(() => {
    if (isEmptyDay && upcoming <= addDays(openingDay, MAX_SKIP_DAYS)) setSkippedTo(upcoming);
  }, [isEmptyDay, upcoming, openingDay]);

  // A dish someone asked to see from a pick card or a plate: its row opens and scrolls into view.
  const [focus, setFocus] = useState<{ code: string; n: number } | null>(null);
  const showDish = useCallback((code: string) => setFocus((last) => ({ code, n: (last?.n ?? 0) + 1 })), []);
  const plates: Plate[] = useMemo(
    () =>
      visible
        .flatMap((group) => group.meals)
        .filter((meal) => Boolean(meal.image_url))
        .slice(0, MAX_PLATES)
        .map((meal) => ({ code: meal.encoded_meal_code, name: dishTitle(meal.name), url: meal.image_url ?? "" })),
    [visible],
  );
  // Arriving from "Menus" on another page: the list scrolls into view once the day has loaded.
  const { hash } = useLocation();
  const hasMenu = meals.length > 0;
  useEffect(() => {
    if (hash === `#${MENUS_ID}` && hasMenu) document.getElementById(MENUS_ID)?.scrollIntoView();
  }, [hash, hasMenu]);

  const shareDay = useMemo(() => ({ date: day, label: longDate(day, t.locale) }), [day, t.locale]);

  // A shared dish link (?dish=code) opens that dish once the day's menu is there.
  const sharedDish = searchParams.get(DISH_PARAM);
  useEffect(() => {
    if (sharedDish && meals.some((meal) => meal.encoded_meal_code === sharedDish)) showDish(sharedDish);
  }, [sharedDish, meals, showDish]);

  const shareUrl = `${window.location.origin}/${lang}?${DAY_PARAM}=${day}`;

  const closed = useMemo(() => closedOn(menu.data?.closed ?? [], filters.campuses), [menu.data, filters.campuses]);

  const summary =
    visibleCount === meals.length
      ? t.dishesIn(t.dishes(meals.length), t.mensas(groups.length))
      : t.shownOf(visibleCount, meals.length);

  return (
    <div className="flex min-h-dvh flex-col">
      <TopBar />
      <PixelGround variant="page" />
      {/* The hero runs almost to the window's edges, like a card laid on the page; the menu below keeps a reading width. */}
      {showAsk && (
        <div className="px-2 sm:px-3">
          <AskBar
            picker={askPicker}
            hasFilters={countActiveFilters(filters) > 0}
            plates={plates}
            platesLabel={isToday ? t.platesToday : t.platesOn(weekdayLong(day, t.locale))}
            isLoadingPlates={menu.isPending}
            onPlate={showDish}
            pickCard={
              pickerState.status === "done" && picked.length > 0 ? (
                <PickCard
                  key={`${pickerState.query}-${picked[0].meal.encoded_meal_code}`}
                  query={pickerState.query}
                  picks={picked}
                  role={role}
                  isToday={isToday}
                  minutes={now.minutes}
                  dateLabel={longDate(day, t.locale)}
                  date={day}
                  shareUrl={shareUrl}
                  onClose={picker.clear}
                  onShow={showDish}
                />
              ) : null
            }
          />
        </div>
      )}
      <main id={MENUS_ID} className="mx-auto w-full max-w-6xl flex-1 scroll-mt-16 px-4 sm:px-6 lg:px-8">
        {!showAsk && (
          <h1 className="pb-8 pt-8 text-[clamp(1.75rem,7vw,3.25rem)] font-medium leading-[1.05] tracking-[-0.025em] sm:pb-10 sm:pt-16">
            {t.headingWithoutPicker}
          </h1>
        )}

        {hasMenuOrLoading && (
          <div className="z-30 -mx-4 bg-background/95 px-4 pt-5 backdrop-blur-md sm:-mx-6 sm:px-6 lg:sticky lg:top-16 lg:-mx-8 lg:px-8">
            {/* The line under the filters runs the width of the menu, from the mensa list to the allergen switch. */}
            <div className="flex justify-center border-b border-border pb-4">
              <FilterControls
              filters={filters}
              role={role}
              campuses={campuses}
              allergens={allergens}
                onFiltersChange={changeFilters}
              />
            </div>
          </div>
        )}

        <div className="pt-8 lg:grid lg:grid-cols-[12.5rem_minmax(0,1fr)] lg:gap-12">
          {menu.isPending ? <MensaIndexLoading /> : <MensaIndex groups={visible} />}
          <div>
            <div className="mb-6 flex flex-wrap items-start justify-between gap-x-4 gap-y-1">
              <DayMenu day={day} today={now.date} onSelect={selectDay} />
              {menu.isPending && (
                <div aria-hidden="true" className="flex items-center gap-5 pt-3">
                  <div className="loading-line h-3.5 w-24" />
                  <div className="loading-line h-3.5 w-32" />
                  <div className="loading-line h-3.5 w-20" />
                </div>
              )}
              {meals.length > 0 && (
                <div className="flex flex-wrap items-center gap-x-5 gap-y-1 pt-1.5">
                  <p className="nums text-sm text-muted-foreground" aria-live="polite">
                    {summary}
                    {countActiveFilters(filters) > 0 && (
                      <>
                        {" "}
                        <button type="button" onClick={clearFilters} className="relative ml-3 text-foreground underline decoration-foreground/30 underline-offset-2 transition-colors after:absolute after:-inset-2 hover:decoration-foreground">
                          {t.clearFilters}
                        </button>
                      </>
                    )}
                  </p>
                  <RoleMenu role={role} onChange={(next) => updatePreferences({ role: next })} />
                  <label className="inline-flex min-h-11 cursor-pointer items-center gap-2 text-sm sm:min-h-0">
                    {t.allergens}
                    <Switch
                      checked={showAllergens}
                      onCheckedChange={(isOn) => updatePreferences({ showAllergens: isOn })}
                      className="h-5 w-9 data-[state=checked]:bg-foreground [&>span]:h-4 [&>span]:w-4 [&>span]:shadow-sm [&>span]:data-[state=checked]:translate-x-4"
                    />
                  </label>
                </div>
              )}
            </div>

            {menu.isPending && <MenuLoading />}

            {menu.isError && (
              <MenuMessage title={t.menuFailedTitle} action={{ label: t.tryAgain, onClick: () => void menu.refetch() }}>
                {t.menuFailedBody}
              </MenuMessage>
            )}

            {menu.isSuccess && meals.length === 0 && !menu.data.sources.eth && (
              <MenuMessage title={t.menuFailedTitle} action={{ label: t.tryAgain, onClick: () => void menu.refetch() }}>
                {t.ethFailedBody}
              </MenuMessage>
            )}

            {menu.isSuccess && meals.length === 0 && menu.data.sources.eth && (
              <MenuMessage title={t.noMenusOn(weekdayLong(day, t.locale))} action={{ label: t.see(longDate(upcoming, t.locale)), onClick: () => selectDay(upcoming) }}>
                {t.noMenusBody}
              </MenuMessage>
            )}

            {meals.length > 0 && visible.length === 0 && (
              <MenuMessage title={t.noDishPasses} action={{ label: t.clearFilters, onClick: clearFilters }}>
                {t.noDishPassesBody(t.dishes(meals.length))}
              </MenuMessage>
            )}

            <div className="space-y-10">
              {visible.map((group) => (
                <MensaSection key={group.location} group={group} role={role} isToday={isToday} minutes={now.minutes} pickedCodes={pickedCodes} showAllergens={showAllergens} focus={focus} day={shareDay} />
              ))}
            </div>

            {meals.length > 0 && closed.length > 0 && (
              <p className="mt-10 text-sm text-muted-foreground">
                {t.closedMensas(closed.length, closed.map((mensa) => mensa.name).join(", "))}
              </p>
            )}

          </div>
        </div>
      </main>
      <SiteFooter />
    </div>
  );
};

export default Index;
