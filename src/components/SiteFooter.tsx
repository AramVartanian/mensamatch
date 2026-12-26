import { ArrowRight, ArrowUpRight, IdCard, MessageSquarePlus } from "lucide-react";
import type { ReactNode } from "react";
import { GitHubMark, LinkedInMark } from "./BrandIcons";
import { LineArt } from "./LineArt";
import { PixelGround } from "./PixelGround";
import { TransitionLink } from "./TransitionLink";
import { useI18n } from "@/hooks/useI18n";
import { CODE_URL, IS_APP, LEGI_URL, MAKER_LINKEDIN_URL, MAKER_NAME, MAKER_SITE_URL, SUGGEST_URL } from "@/lib/site";

const PILL_GHOST = "pill gap-2 whitespace-nowrap bg-white/10 text-sm font-medium backdrop-blur-sm transition-colors hover:bg-white/20";
/** A pill that opens in a new tab. The pill pads its last child, so the hidden "new tab" note sits inside the label. */
function OutPill({ href, icon, label }: { href: string; icon: ReactNode; label: string }) {
  const { t } = useI18n();
  return (
    <a href={href} target="_blank" rel="noopener noreferrer" className={PILL_GHOST}>
      {icon}
      <span>
        {label}
        <span className="sr-only">, {t.opensNewTab}</span>
      </span>
    </a>
  );
}

/**
 * The page closes on the same blue it opens with, running the full width of the window: the sign-off and the two
 * things worth doing next beside what MensaMatch is, the two campuses sketched under them, and a bar along the bottom
 * with the maker's name on the left and the links on the right. The app has none: it is for picking lunch, and what is
 * worth keeping sits at the end of the settings (AboutApp).
 */
const SiteFooter = () => {
  const { t } = useI18n();
  if (IS_APP) return null;
  return (
    <footer className="hero-ground mt-20 rounded-none text-white [view-transition-name:none]">
      <PixelGround />
      <div className="relative z-10 mx-auto grid max-w-6xl gap-12 px-6 pb-10 pt-16 big:px-[20px] sm:px-10 sm:pt-20 lg:grid-cols-[1.15fr_1fr] lg:gap-16 big:grid-cols-1 lg:px-16">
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
            <TransitionLink to="/how-it-works" className={PILL_GHOST}>
              <span>{t.techNav}</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </TransitionLink>
          </div>
        </div>

        <div data-pixel-avoid className="self-start lg:pt-3">
          <h2 className="text-xl font-medium">{t.aboutTitle}</h2>
          <p className="mt-3 max-w-[46ch] text-pretty text-white/75">{t.aboutBody(MAKER_NAME)}</p>
          {/* Where to find the maker and the code, and where ideas go. */}
          <div className="mt-6 flex flex-wrap gap-3">
            <OutPill href={MAKER_SITE_URL} icon={<ArrowUpRight className="h-4 w-4" aria-hidden="true" />} label={t.personalSite} />
            <OutPill href={MAKER_LINKEDIN_URL} icon={<LinkedInMark className="h-4 w-4" />} label="LinkedIn" />
            <OutPill href={CODE_URL} icon={<GitHubMark className="h-4 w-4" />} label="GitHub" />
            <OutPill href={SUGGEST_URL} icon={<MessageSquarePlus className="h-4 w-4" aria-hidden="true" />} label={t.suggest} />
          </div>
        </div>
      </div>

      {/* The skyline spans the whole width and rises behind the text above it; the text sits on top. */}
      <LineArt art="zurich" className="relative z-0 -mt-16 w-full text-white/25 sm:-mt-32 lg:-mt-48" />
    </footer>
  );
};

export default SiteFooter;
