/** How far back and ahead a menu can be asked for. Anything else is refused before ETH is asked. */
const DAYS_BACK = 7;
const DAYS_AHEAD = 21;
const MS_PER_DAY = 86_400_000;

/** A real calendar day (not 31 February) within the weeks that can have a menu. */
export function isDateInRange(date: string, today: string): boolean {
  const time = Date.parse(`${date}T00:00:00Z`);
  if (Number.isNaN(time) || new Date(time).toISOString().slice(0, 10) !== date) return false;
  const diff = (time - Date.parse(`${today}T00:00:00Z`)) / MS_PER_DAY;
  return diff >= -DAYS_BACK && diff <= DAYS_AHEAD;
}
