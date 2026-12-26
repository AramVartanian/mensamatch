import { useRef, useState } from "react";
import { CalendarDays, ChevronDown } from "lucide-react";
import { DayStrip } from "./DayStrip";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { useI18n } from "@/hooks/useI18n";
import { longDate } from "@/lib/menu";

interface DayMenuProps {
  day: string;
  today: string;
  onSelect(day: string): void;
}

/** The date heading doubles as the way to another day: it opens the week strip in a small panel. */
export function DayMenu({ day, today, onSelect }: DayMenuProps) {
  const { t } = useI18n();
  const [isOpen, setIsOpen] = useState(false);
  // After a day is picked with the pointer, focus need not jump back to the heading and draw its ring.
  const wasPicked = useRef(false);

  const select = (next: string) => {
    wasPicked.current = true;
    onSelect(next);
    setIsOpen(false);
  };

  return (
    <Popover open={isOpen} onOpenChange={setIsOpen}>
      <h2 className="text-2xl font-medium tracking-[-0.015em]">
        <PopoverTrigger
          aria-label={`${longDate(day, t.locale)}, ${t.otherDay}`}
          className="group -mx-3 inline-flex items-center gap-2 rounded-full px-3 py-1 big:-mx-[12px] big:rounded-2xl big:px-[12px] text-left transition-colors hover:bg-hover"
        >
          {longDate(day, t.locale)}
          <ChevronDown
            aria-hidden="true"
            className="h-5 w-5 text-muted-foreground transition-transform [transition-duration:var(--dur-medium)] ease-out group-data-[state=open]:rotate-180"
          />
        </PopoverTrigger>
      </h2>
      <PopoverContent
        aria-label={t.otherDay}
        align="start"
        onCloseAutoFocus={(event) => {
          if (wasPicked.current) event.preventDefault();
          wasPicked.current = false;
        }} className="w-[min(31rem,calc(100vw-1rem))] p-2 big:w-[calc(100vw-32px)]">
        <p className="flex items-center gap-2 px-2 pb-2 pt-1 text-sm text-muted-foreground">
          <CalendarDays aria-hidden="true" className="h-4 w-4" />
          {t.otherDay}
        </p>
        <DayStrip day={day} today={today} onSelect={select} />
      </PopoverContent>
    </Popover>
  );
}
