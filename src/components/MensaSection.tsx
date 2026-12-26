import { useId, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { ChevronDown } from "lucide-react";
import { DishRow, type ShareDay } from "./DishRow";
import { TransitionLink } from "./TransitionLink";
import { DAY_PARAM, mensaByLocation, mensaPath } from "@/lib/mensas";
import { mensaAnchor, mensaName, parseServingWindow, servingHours, servingLabel, type MensaGroup, type PriceRole } from "@/lib/menu";
import { useI18n } from "@/hooks/useI18n";
import { paymentName } from "@/lib/mensaWords";
import { cn } from "@/lib/utils";

interface MensaSectionProps {
  day: ShareDay;
  group: MensaGroup;
  role: PriceRole;
  isToday: boolean;
  /** minutes since midnight in Zurich */
  minutes: number;
  pickedCodes: ReadonlySet<string>;
  showAllergens: boolean;
  focus: { code: string; n: number } | null;
}

/** What ETH lists about a mensa: when it serves, where it is, how to pay and what else it offers. Only lines ETH filled in. */
export function MensaFacts({ group }: { group: MensaGroup }) {
  const { t, lang } = useI18n();
  const place = group.meals[0]?.place;
  const servingWindow = parseServingWindow(group.availability);
  const hours = servingWindow ? servingHours(servingWindow, t) : group.availability;
  const extras = (place?.features ?? []).map((feature) => t.features[feature]);
  const rows = [
    { label: t.servingTimes, value: hours },
    { label: t.where, value: place?.building ? `${t.buildingFloor(place.building, place.floor)}, ${group.campus}` : group.campus },
    { label: t.payWith, value: (place?.payments ?? []).map((payment) => paymentName(payment, lang)).join(", ") },
    { label: t.extras, value: extras.join(", ") },
  ].filter((row) => row.value);

  return (
    <dl className="grid grid-cols-[auto_1fr] gap-x-6 gap-y-1.5 pb-4 pt-1 text-sm">
      {rows.map((row) => (
        <div key={row.label} className="contents">
          <dt className="text-muted-foreground">{row.label}</dt>
          <dd className="nums">{row.value}</dd>
        </div>
      ))}
    </dl>
  );
}

/** One mensa: its name, where it is, whether it is serving, and its dishes. Pressing the name opens what ETH lists about it. */
export function MensaSection({ group, role, isToday, minutes, pickedCodes, showAllergens, focus, day }: MensaSectionProps) {
  const { t } = useI18n();
  const [isOpen, setIsOpen] = useState(false);
  const factsId = useId();
  const anchor = mensaAnchor(group.location);
  const name = mensaName(group.location, t.dinner);
  const page = mensaByLocation(group.location);
  // A day chosen on the menu page carries over, so the mensa page opens on that day too.
  const [searchParams] = useSearchParams();
  const chosenDay = searchParams.get(DAY_PARAM);
  const serving = servingLabel(group.availability, isToday, minutes, t);
  const isServing = serving.state === "open" || serving.state === "closing";
  const hasPhotos = group.meals.some((meal) => Boolean(meal.image_url));
  // Only the facts people pick a mensa by; reservations and dinner say little at lunch.
  const features = (group.meals[0]?.place?.features ?? []).filter((feature) => feature === "terrace" || feature === "takeAway");

  return (
    <section id={anchor} aria-labelledby={`${anchor}-name`} className="scroll-mt-24 lg:scroll-mt-44 big:scroll-mt-0">
      <h3 id={`${anchor}-name`} className="border-t-2 border-foreground">
        <button
          type="button"
          onClick={() => setIsOpen((open) => !open)}
          aria-expanded={isOpen}
          aria-controls={factsId}
          className="group flex min-h-11 w-full flex-wrap items-baseline justify-between gap-x-4 gap-y-0.5 rounded-lg pb-1 pt-3 text-left focus-visible:[outline-offset:-2px]"
        >
          <span className="inline-flex items-baseline gap-2 text-xl font-medium tracking-[-0.01em] decoration-foreground/30 underline-offset-4 [@media(hover:hover)]:group-hover:underline">
            {name}
            <ChevronDown className={cn("h-4 w-4 shrink-0 self-center text-muted-foreground transition-transform duration-200 ease-out", isOpen && "rotate-180")} aria-hidden="true" />
          </span>
          <span className="flex flex-wrap gap-x-4 text-sm font-normal text-muted-foreground">
            <span>{group.campus}</span>
            {features.map((feature) => (
              <span key={feature}>{t.features[feature]}</span>
            ))}
            {serving.text && <span className={cn("nums", isServing && "font-medium text-foreground")}>{serving.text}</span>}
          </span>
        </button>
      </h3>
      <div id={factsId} className="reveal" data-open={isOpen} aria-hidden={!isOpen}>
        <div className={cn("transition-[visibility] duration-200", isOpen ? "visible" : "invisible")}>
          <MensaFacts group={group} />
          {page && (
            <TransitionLink to={mensaPath(page.slug, chosenDay)} className="mb-4 inline-flex min-h-11 items-center text-sm underline decoration-foreground/30 underline-offset-2 transition-colors hover:decoration-foreground sm:min-h-0">
              {t.mensaPageLink(page.name)}
            </TransitionLink>
          )}
        </div>
      </div>
      <ul>
        {group.meals.map((meal) => (
          <DishRow key={meal.encoded_meal_code} meal={meal} role={role} isPicked={pickedCodes.has(meal.encoded_meal_code)} hasPhotoColumn={hasPhotos} showAllergens={showAllergens} focus={focus} day={day} />
        ))}
      </ul>
    </section>
  );
}
