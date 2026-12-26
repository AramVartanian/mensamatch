import { useI18n } from "@/hooks/useI18n";
import { campusesOf, mensaAnchor, mensaName, type MensaGroup } from "@/lib/menu";

/** Scrolls to a mensa's section without putting a # in the address. */
function scrollToMensa(location: string) {
  const section = document.getElementById(mensaAnchor(location));
  if (!section) return;
  const isCalm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  section.scrollIntoView({ behavior: isCalm ? "auto" : "smooth", block: "start" });
}

/** On wide screens: every mensa that has dishes in the list, by campus, with its dish count. Each line jumps to it. */
export function MensaIndex({ groups }: { groups: readonly MensaGroup[] }) {
  const { t } = useI18n();
  return (
    <nav aria-label={t.mensasNav} className="sticky top-44 hidden max-h-[calc(100dvh-12rem)] self-start overflow-y-auto pb-4 text-sm lg:block big:hidden">
      {campusesOf(groups).map((campus) => (
        <div key={campus} className="mb-5 last:mb-0">
          <p className="mb-1 px-3 font-medium">{campus}</p>
          <ul>
            {groups
              .filter((group) => group.campus === campus)
              .map((group) => (
                <li key={group.location}>
                  <button
                    type="button"
                    onClick={() => scrollToMensa(group.location)}
                    className="flex w-full items-baseline justify-between gap-3 rounded-full px-3 py-1.5 text-left text-muted-foreground transition-colors duration-150 hover:bg-hover hover:text-foreground focus-visible:[outline-offset:-2px]"
                  >
                    <span className="truncate">{mensaName(group.location, t.dinner)}</span>
                    <span className="nums">{group.meals.length}</span>
                  </button>
                </li>
              ))}
          </ul>
        </div>
      ))}
    </nav>
  );
}

/** Holds the mensa list's place while the day loads. */
export function MensaIndexLoading() {
  return (
    <div aria-hidden="true" className="sticky top-44 hidden space-y-6 self-start lg:block">
      {[3, 2].map((rows, campus) => (
        <div key={campus} className="space-y-3 px-3">
          <div className="loading-line h-4 w-24" />
          {Array.from({ length: rows }, (_, row) => (
            <div key={row} className="flex justify-between gap-3">
              <div className="loading-line h-3.5 w-28" />
              <div className="loading-line h-3.5 w-4" />
            </div>
          ))}
        </div>
      ))}
    </div>
  );
}
