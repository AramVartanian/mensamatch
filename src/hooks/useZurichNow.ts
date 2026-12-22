import { useEffect, useState } from "react";
import { zurichNow, type ZurichNow } from "@/lib/menu";
import { useInitialState } from "@/ssr/initialState";

const HALF_A_MINUTE = 30_000;

/** The current day and minute in Zurich, kept fresh so "Open until 14:00" turns into "Closed" by itself. */
export function useZurichNow(): ZurichNow {
  const initial = useInitialState();
  const [now, setNow] = useState<ZurichNow>(() => initial?.now ?? zurichNow());

  useEffect(() => {
    const tick = () => {
      const next = zurichNow();
      setNow((current) => (current.date === next.date && current.minutes === next.minutes ? current : next));
    };
    // The server's page can be a few minutes old, so the clock is set right away.
    tick();
    const timer = window.setInterval(tick, HALF_A_MINUTE);
    return () => window.clearInterval(timer);
  }, []);

  return now;
}
