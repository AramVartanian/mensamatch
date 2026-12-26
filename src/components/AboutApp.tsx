import { useId } from "react";
import { ArrowRight, ArrowUpRight } from "lucide-react";
import { TransitionLink } from "./TransitionLink";
import { useI18n } from "@/hooks/useI18n";
import { CODE_URL, MAKER_NAME, SUGGEST_URL } from "@/lib/site";

const ROW = "flex min-h-11 items-center justify-between gap-3 py-2 text-sm transition-colors hover:text-muted-foreground";
const ICON = "h-4 w-4 shrink-0 text-muted-foreground";

/** Only in the app, at the very end of the settings: what the website says in its footer, kept small. */
export function AboutApp() {
  const { t } = useI18n();
  const id = useId();
  const outLinks = [
    { href: SUGGEST_URL, label: t.suggest },
    { href: CODE_URL, label: t.codeOnGitHub },
  ];
  return (
    <section aria-labelledby={id} className="mt-12">
      <h2 id={id} className="mb-2 text-xl font-medium tracking-[-0.01em]">{t.about}</h2>
      <ul className="divide-y divide-border">
        <li>
          <TransitionLink to="/how-it-works" className={ROW}>
            {t.techNav}
            <ArrowRight className={ICON} aria-hidden="true" />
          </TransitionLink>
        </li>
        {outLinks.map(({ href, label }) => (
          <li key={href}>
            <a href={href} target="_blank" rel="noopener noreferrer" className={ROW}>
              <span>
                {label}
                <span className="sr-only">, {t.opensNewTab}</span>
              </span>
              <ArrowUpRight className={ICON} aria-hidden="true" />
            </a>
          </li>
        ))}
      </ul>
      <p className="mt-4 text-sm text-muted-foreground">{t.madeBy(MAKER_NAME)}</p>
    </section>
  );
}
