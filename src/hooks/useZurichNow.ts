import { useEffect, useState } from "react";
import { zurichNow, type ZurichNow } from "@/lib/menu";

const HALF_A_MINUTE = 30_000;

/** The current day and minute in Zurich, kept fresh so "Open until 14:00" turns into "Closed" by itself. */
export function useZurichNow(): ZurichNow {
  const [now, setNow] = useState<ZurichNow>(() => zurichNow());

  useEffect(() => {
    const timer = window.setInterval(() => {
      const next = zurichNow();
      setNow((current) => (current.date === next.date && current.minutes === next.minutes ? current : next));
    }, HALF_A_MINUTE);
    return () => window.clearInterval(timer);
  }, []);

  return now;
}
