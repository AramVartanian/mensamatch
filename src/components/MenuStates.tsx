import type { ReactNode } from "react";
import { useI18n } from "@/hooks/useI18n";

const primaryButton =
  "inline-flex h-11 items-center big:h-auto big:min-h-11 big:py-2 rounded-full bg-primary px-5 text-sm font-medium text-primary-foreground transition-[background-color,transform] duration-150 hover:bg-primary/90 active:scale-[0.98]";

/** The shape of the list while a day's menu loads. */
export function MenuLoading() {
  const { t } = useI18n();
  return (
    <div role="status" className="space-y-10">
      <span className="sr-only">{t.loadingMenu}</span>
      {[5, 4, 3].map((rows, section) => (
        <div key={section} aria-hidden="true">
          <div className="flex items-center justify-between border-t-2 border-foreground/15 pb-3 pt-4">
            <div className="loading-line h-5 w-44" />
            <div className="loading-line h-3.5 w-32" />
          </div>
          {Array.from({ length: rows }, (_, row) => (
            <div key={row} className="flex items-start justify-between gap-6 border-b border-border py-3.5 last:border-b-0">
              <div className="flex-1">
                <div className="loading-line h-4 w-1/3 min-w-36" />
                <div className="loading-line mt-2 h-3.5 w-2/3" />
              </div>
              <div className="loading-line h-4 w-10" />
            </div>
          ))}
        </div>
      ))}
    </div>
  );
}

interface MenuMessageProps {
  title: string;
  children: ReactNode;
  action?: { label: string; onClick(): void };
}

/** Shown in place of the list when there is nothing to list: says what is going on and what to do next. */
export function MenuMessage({ title, children, action }: MenuMessageProps) {
  return (
    <div className="arrive border-t-2 border-foreground py-10 sm:py-14">
      <h3 className="text-2xl font-medium tracking-[-0.015em]">{title}</h3>
      <p className="mt-2 max-w-[60ch] text-muted-foreground">{children}</p>
      {action && (
        <button type="button" onClick={action.onClick} className={`${primaryButton} mt-6`}>
          {action.label}
        </button>
      )}
    </div>
  );
}
