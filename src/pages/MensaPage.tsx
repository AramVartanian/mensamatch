import { AppReminders } from "@/components/AppReminders";
import { SavedMenuNote } from "@/components/SavedMenuNote";
import { useParams } from "react-router-dom";
import { DayMenu } from "@/components/DayMenu";
import { DishRow } from "@/components/DishRow";
import { ClosedMensaFacts, MensaFacts } from "@/components/MensaSection";
import { MenuLoading, MenuMessage } from "@/components/MenuStates";
import { RoleMenu } from "@/components/RoleMenu";
import SiteFooter from "@/components/SiteFooter";
import { TopBar } from "@/components/TopBar";
import { TransitionLink } from "@/components/TransitionLink";
import { useI18n } from "@/hooks/useI18n";
import { useMenuDay } from "@/hooks/useMenuDay";
import { usePreferences } from "@/hooks/usePreferences";
import { groupByMensa, longDate, servingLabel } from "@/lib/menu";
import { MENSAS, mensaByLocation, mensaBySlug, mensaPath, type MensaEntry } from "@/lib/mensas";
import NotFound from "@/pages/NotFound";

const LINK = "underline decoration-foreground/30 underline-offset-4 transition-colors hover:decoration-foreground";

/** One mensa's day: what ETH lists about it, then every dish it serves. Filters from the start page do not apply here. */
function MensaMenu({ mensa }: { mensa: MensaEntry }) {
  const { t } = useI18n();
  const { now, day, isToday, menu, meals, selectDay } = useMenuDay();
  const [{ role, showAllergens }, updatePreferences] = usePreferences();
  // Lunch and the evening service are separate groups of the same mensa.
  const groups = groupByMensa(meals).filter((group) => mensaByLocation(group.location)?.slug === mensa.slug);
  const closed = menu.data?.closed.find((other) => other.name === mensa.name);
  const shareDay = { date: day, label: longDate(day, t.locale) };
  const hasFailed = (menu.isError && !menu.data) || (menu.isSuccess && !menu.data.sources.eth);

  return (
    <div className="flex min-h-dvh flex-col">
      <TopBar />
      <AppReminders menuVersion={menu.dataUpdatedAt} />
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 pt-8 sm:px-6 sm:pt-16 lg:px-8 big:px-[16px]">
        <h1 className="text-[clamp(1.75rem,7vw,3.25rem)] big:text-[max(min(1.75rem,12vw),min(7vw,3.25rem))] font-medium leading-[1.05] tracking-[-0.025em]">{mensa.name}</h1>
        <p className="mt-3 text-muted-foreground">ETH {mensa.campus}</p>

        <div className="mb-6 mt-8 flex flex-wrap items-start justify-between gap-x-4 gap-y-1">
          <DayMenu day={day} today={now.date} onSelect={selectDay} />
          {groups.length > 0 && (
            <div className="pt-1.5">
              <RoleMenu role={role} onChange={(next) => updatePreferences({ role: next })} />
            </div>
          )}
        </div>

        {menu.isPending && <MenuLoading />}
        {menu.isError && menu.data && <SavedMenuNote updatedAt={menu.dataUpdatedAt} />}
        {hasFailed && (
          <MenuMessage title={t.menuFailedTitle} action={{ label: t.tryAgain, onClick: () => void menu.refetch() }}>
            {t.menuFailedBody}
          </MenuMessage>
        )}
        {menu.isSuccess && !hasFailed && groups.length === 0 && (
          <>
            <MenuMessage title={t.mensaHasNoMenu(mensa.name)}>{t.mensaHasNoMenuBody}</MenuMessage>
            {closed && <ClosedMensaFacts mensa={closed} />}
          </>
        )}

        <div className="space-y-10">
          {groups.map((group) => {
            const serving = servingLabel(group.availability, isToday, now.minutes, t);
            const isDinner = group.location !== mensa.name;
            return (
              <section key={group.location} className="border-t-2 border-foreground pt-3">
                <div className="flex flex-wrap items-baseline justify-between gap-x-4 pb-2">
                  <h3 className="text-xl font-medium tracking-[-0.01em]">{isDinner ? t.features.dinner : t.menusNav}</h3>
                  {isToday && <p className="nums text-sm text-muted-foreground">{serving.text}</p>}
                </div>
                <MensaFacts group={group} />
                <ul>
                  {group.meals.map((meal) => (
                    <DishRow
                      key={meal.encoded_meal_code}
                      meal={meal}
                      role={role}
                      isPicked={false}
                      hasPhotoColumn={group.meals.some((other) => Boolean(other.image_url))}
                      showAllergens={showAllergens}
                      focus={null}
                      day={shareDay}
                    />
                  ))}
                </ul>
              </section>
            );
          })}
        </div>

        <nav aria-labelledby="other-mensas" className="mt-14">
          <h2 id="other-mensas" className="text-xl font-medium tracking-[-0.01em]">{t.otherMensas}</h2>
          <ul className="mt-3 flex flex-wrap gap-x-6">
            {MENSAS.filter((other) => other.slug !== mensa.slug).map((other) => (
              <li key={other.slug}>
                <TransitionLink to={mensaPath(other.slug)} className={`inline-flex min-h-11 items-center ${LINK}`}>
                  {other.name}
                </TransitionLink>
              </li>
            ))}
          </ul>
          <TransitionLink to="/" className="mt-6 inline-flex h-11 items-center rounded-full bg-primary px-5 text-sm font-medium text-primary-foreground transition-[background-color,transform] duration-150 hover:bg-primary/90 active:scale-[0.98]">
            {t.allMensas}
          </TransitionLink>
        </nav>
      </main>
      <SiteFooter />
    </div>
  );
}

const MensaPage = () => {
  const { slug } = useParams();
  const mensa = mensaBySlug(slug);
  // The key gives every mensa its own state, so an opened dish does not carry over.
  return mensa ? <MensaMenu key={mensa.slug} mensa={mensa} /> : <NotFound />;
};

export default MensaPage;
