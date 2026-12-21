import { ArrowRight, ArrowUpRight, IdCard, MessageSquarePlus, Star } from "lucide-react";
import type { ReactNode } from "react";
import { GitHubMark, LinkedInMark } from "./BrandIcons";
import { CampusSketch } from "./CampusSketch";
import { PixelGround } from "./PixelGround";
import { TransitionLink } from "./TransitionLink";
import { useI18n } from "@/hooks/useI18n";
import { CODE_URL, IS_REPO_PUBLIC, LEGI_URL, MAKER_LINKEDIN_URL, MAKER_NAME, MAKER_SITE_URL, PROJECT_REPO_URL, SITE_NAME, SUGGEST_URL } from "@/lib/site";

const BAR_LINK = "inline-flex min-h-11 items-center gap-2 whitespace-nowrap text-sm text-white/75 transition-colors hover:text-white";

function OutLink({ href, className, children }: { href: string; className: string; children: ReactNode }) {
  const { t } = useI18n();
  return (
    <a href={href} target="_blank" rel="noopener noreferrer" className={className}>
      {children}
      <span className="sr-only">, {t.opensNewTab}</span>
    </a>
  );
}

/**
 * The page closes on the same blue it opens with, running the full width of the window: the sign-off and the two
 * things worth doing next beside what MensaMatch is, the two campuses sketched under them, and a bar along the bottom
 * with the maker's name on the left and the links on the right.
 */
const SiteFooter = () => {
  const { t } = useI18n();
  return (
    <footer className="hero-ground mt-20 rounded-none text-white [view-transition-name:none]">
      <PixelGround />
      <div className="mx-auto grid max-w-6xl gap-12 px-6 pb-10 pt-16 sm:px-10 sm:pt-20 lg:grid-cols-[1.15fr_1fr] lg:gap-16 lg:px-16">
        <div data-pixel-avoid className="self-start">
          <p className="font-display text-[clamp(2.5rem,6vw,4rem)] font-medium leading-[1.02] tracking-[-0.03em]">{t.signOff}</p>
          <p className="mt-4 max-w-[40ch] text-pretty text-lg text-white/75">{t.footerNote}</p>
          <div className="mt-8 flex flex-wrap gap-3">
            {/* The pill pads its last child, so the hidden "new tab" note sits inside the label. */}
            <a href={LEGI_URL} target="_blank" rel="noopener noreferrer" className="pill gap-2 whitespace-nowrap bg-white text-sm font-medium text-[oklch(0.26_0.05_260)] transition-colors hover:bg-white/90">
              <IdCard className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
              <span>
                {t.showLegi}
                <span className="sr-only">, {t.opensNewTab}</span>
              </span>
            </a>
            <TransitionLink to="/how-it-works" className="pill gap-2 whitespace-nowrap bg-white/10 text-sm font-medium backdrop-blur-sm transition-colors hover:bg-white/20">
              <span>{t.techNav}</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </TransitionLink>
          </div>
        </div>

        <div data-pixel-avoid className="self-start lg:pt-3">
          <h2 className="text-xl font-medium">{t.aboutTitle}</h2>
          <p className="mt-3 max-w-[46ch] text-pretty text-white/75">{t.aboutBody(MAKER_NAME)}</p>
          <p className="mt-3 max-w-[46ch] text-pretty text-sm text-white/55">{t.footer(SITE_NAME)}</p>
        </div>
      </div>

      <CampusSketch className="mx-auto block max-w-6xl px-4 text-white/30 sm:px-10 lg:px-16" />

      {/* The bar: who made it on the left, where to find more on the right; on a phone the links wrap under the name. */}
      <div className="border-t border-white/15">
        <div data-pixel-avoid className="mx-auto flex max-w-6xl flex-col gap-x-8 gap-y-1 px-6 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-10 lg:px-16">
          <OutLink href={MAKER_SITE_URL} className="group inline-flex min-h-11 items-center gap-2 self-start whitespace-nowrap text-sm font-medium text-white sm:self-auto">
            {t.madeBy(MAKER_NAME)}
            <ArrowUpRight className="h-4 w-4 text-white/60 transition-transform [transition-duration:var(--dur-medium)] group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-white" aria-hidden="true" />
          </OutLink>
          <ul className="flex flex-wrap items-center gap-x-6">
            <li>
              <OutLink href={SUGGEST_URL} className={BAR_LINK}>
                <MessageSquarePlus className="h-4 w-4" aria-hidden="true" />
                {t.suggest}
              </OutLink>
            </li>
            {IS_REPO_PUBLIC && (
              <li>
                <OutLink href={PROJECT_REPO_URL} className={BAR_LINK}>
                  <Star className="h-4 w-4" aria-hidden="true" />
                  {t.starOnGitHub}
                </OutLink>
              </li>
            )}
            <li>
              <OutLink href={CODE_URL} className={BAR_LINK}>
                <GitHubMark className="h-4 w-4" />
                GitHub
              </OutLink>
            </li>
            <li>
              <OutLink href={MAKER_SITE_URL} className={BAR_LINK}>
                <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
                aram-site.vercel.app
              </OutLink>
            </li>
            <li>
              <OutLink href={MAKER_LINKEDIN_URL} className={BAR_LINK}>
                <LinkedInMark className="h-4 w-4" />
                LinkedIn
              </OutLink>
            </li>
          </ul>
        </div>
      </div>
    </footer>
  );
};

export default SiteFooter;
