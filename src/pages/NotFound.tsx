import { Link } from "react-router-dom";
import SiteFooter from "@/components/SiteFooter";
import { TopBar } from "@/components/TopBar";
import { useI18n } from "@/hooks/useI18n";

const NotFound = () => {
  const { t, to } = useI18n();
  return (
  <div className="flex min-h-dvh flex-col">
    <TopBar />
    <main className="mx-auto w-full max-w-6xl flex-1 px-4 pt-16 sm:px-6 lg:px-8">
      <h1 className="text-[clamp(2rem,6.4vw,3.25rem)] font-medium leading-[1.05] tracking-[-0.025em]">{t.notFoundTitle}</h1>
      <p className="mt-4 max-w-[60ch] text-muted-foreground">{t.notFoundBody}</p>
      <Link
        to={to("/")}
        className="mt-8 inline-flex h-11 items-center rounded-full bg-primary px-5 text-sm font-medium text-primary-foreground transition-[background-color,transform] duration-150 hover:bg-primary/90 active:scale-[0.98]"
      >
        {t.seeToday}
      </Link>
    </main>
    <SiteFooter />
  </div>
  );
};

export default NotFound;
