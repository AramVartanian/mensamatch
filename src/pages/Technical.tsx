import { useEffect, useState, type ReactNode } from "react";
import { NavigationType, useNavigationType } from "react-router-dom";
import { ArrowLeft, ChevronDown, MessageSquarePlus } from "lucide-react";
import { LineArt } from "@/components/LineArt";
import { MenuTrip } from "@/components/MenuTrip";
import { PixelGround } from "@/components/PixelGround";
import SiteFooter from "@/components/SiteFooter";
import { TopBar } from "@/components/TopBar";
import { TransitionLink } from "@/components/TransitionLink";
import { useI18n } from "@/hooks/useI18n";
import { MAKER_LINKEDIN_URL, MAKER_NAME, SUGGEST_URL } from "@/lib/site";

const PILL_DARK = "pill gap-2 whitespace-nowrap bg-foreground text-sm font-medium text-background transition-colors hover:bg-foreground/85";
const PILL_LIGHT = "pill gap-2 whitespace-nowrap bg-tint text-sm font-medium transition-colors hover:bg-tint/70";

interface RowProps {
  id: string;
  title: string;
  lead: string;
  more?: readonly string[];
  children?: ReactNode;
}

/**
 * One part of how the site works, as a row: the claim on the left, the explanation on the right, extra detail behind
 * "More detail". Every row shares the same two columns and the same rule above it, so nothing floats.
 */
function Row({ id, title, lead, more = [], children }: RowProps) {
  const { t } = useI18n();
  return (
    <section aria-labelledby={id} className="grid scroll-mt-24 gap-4 border-t border-border py-10 sm:py-14 md:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] md:gap-12 big:grid-cols-1 big:gap-4">
      <h2 id={id} className="text-balance text-[clamp(1.5rem,3vw,2.125rem)] font-medium leading-[1.1] tracking-[-0.025em]">
        {title}
      </h2>
      <div className="min-w-0">
        <p className="max-w-[60ch] text-pretty text-lg leading-relaxed text-muted-foreground">{lead}</p>
        {more.length > 0 && (
          <details className="group mt-2">
            <summary className="inline-flex min-h-11 cursor-pointer list-none items-center gap-1.5 rounded-full font-medium [&::-webkit-details-marker]:hidden">
              {t.moreDetail}
              <ChevronDown className="h-4 w-4 transition-transform [transition-duration:var(--dur-medium)] group-open:rotate-180" aria-hidden="true" />
            </summary>
            <div className="max-w-[60ch] space-y-3 pb-2 pt-1">
              {more.map((paragraph) => (
                <p key={paragraph} className="text-pretty leading-relaxed text-muted-foreground">
                  {paragraph}
                </p>
              ))}
            </div>
          </details>
        )}
        {children}
      </div>
    </section>
  );
}

/** The eval's headline numbers, four across on wide screens and two by two on phones. */
function EvalStats() {
  const { t } = useI18n();
  return (
    <dl className="mt-8 grid grid-cols-2 gap-x-6 gap-y-6 sm:grid-cols-4 big:grid-cols-2">
      {t.evalStats.map((stat) => (
        <div key={stat.label} className="flex flex-col-reverse justify-end border-t border-border pt-3">
          <dt className="mt-1 text-sm leading-snug text-muted-foreground">{stat.label}</dt>
          <dd className="nums font-display text-3xl font-medium tracking-[-0.02em]">{stat.value}</dd>
        </div>
      ))}
    </dl>
  );
}

function OutLink({ href, className, children }: { href: string; className: string; children: ReactNode }) {
  const { t } = useI18n();
  return (
    <a href={href} target="_blank" rel="noopener noreferrer" className={className}>
      {children}
      <span className="sr-only">, {t.opensNewTab}</span>
    </a>
  );
}

/** How the site is built: one lunch followed from ETH to your screen as you scroll, then one row per part. */
const Technical = () => {
  const { t } = useI18n();
  const [source, picker, stack] = t.techSections;

  // How the page was first opened; switching the language later does not change it.
  const navigationType = useNavigationType();
  const [isOpenedByLink] = useState(navigationType !== NavigationType.Pop);

  // Only when coming from another page: someone already reading while the script loads keeps their place.
  useEffect(() => {
    if (isOpenedByLink) window.scrollTo(0, 0);
  }, [isOpenedByLink]);

  return (
    <div className="flex min-h-dvh flex-col">
      <TopBar />
      <PixelGround variant="page" />
      <div className="px-2 sm:px-3">
        <section aria-labelledby="tech-title" className="hero-ground px-5 pb-28 pt-16 text-center text-white sm:px-10 sm:pb-40 sm:pt-24">
          <LineArt art="hg" className="absolute bottom-0 left-1/2 -z-[1] w-[max(36rem,100%)] -translate-x-1/2 translate-y-[24%] text-white/[0.16] sm:w-full" />
          <h1 id="tech-title" className="mx-auto max-w-3xl text-balance text-[clamp(2rem,6vw,3.5rem)] font-medium leading-[1.05] tracking-[-0.025em]">{t.techTitle}</h1>
          <p className="mx-auto mt-4 max-w-xl text-pretty text-white/80 sm:text-lg">{t.techLead}</p>
          <p className="mx-auto mt-6 max-w-xl text-pretty text-sm text-white/65">{t.techByline(MAKER_NAME)}</p>
        </section>
      </div>

      <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-16 sm:px-6 sm:py-24 lg:px-8">
        <MenuTrip />

        <div className="mt-20 sm:mt-28">
          <Row id="tech-source" title={source.title} lead={source.body[0]} more={source.body.slice(1)} />
          <Row id="tech-picker" title={picker.title} lead={picker.body[0]} more={picker.body.slice(1)} />
          <Row id="tech-eval" title={t.evalTitle} lead={t.evalLead} more={t.evalMore}>
            <EvalStats />
          </Row>
          <Row id="tech-stack" title={stack.title} lead={stack.body[0]} more={stack.body.slice(1)} />
          <Row id="tech-finished" title={t.finishedTitle} lead={t.finishedBody}>
            <div className="mt-6 flex flex-wrap gap-3">
              <OutLink href={SUGGEST_URL} className={PILL_DARK}>
                <MessageSquarePlus className="h-4 w-4" aria-hidden="true" />
                <span>{t.suggest}</span>
              </OutLink>
              <OutLink href={MAKER_LINKEDIN_URL} className={PILL_LIGHT}>
                <span>{t.getInTouch}</span>
              </OutLink>
            </div>
          </Row>
        </div>

        <div className="border-t border-border pt-10">
          <TransitionLink to="/" className={PILL_LIGHT}>
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            <span>{t.backToMenus}</span>
          </TransitionLink>
        </div>
      </main>
      <SiteFooter />
    </div>
  );
};

export default Technical;
