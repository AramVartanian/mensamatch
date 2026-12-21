import { useQuery, type UseQueryResult } from "@tanstack/react-query";
import { parseMenu, type MenuResponse } from "@/lib/menu";

const FIVE_MINUTES = 5 * 60 * 1000;

async function fetchMenu(date: string, signal: AbortSignal): Promise<MenuResponse> {
  const response = await fetch(`/api/meals?date=${encodeURIComponent(date)}`, { signal });
  if (!response.ok) throw new Error(`The menu API answered with status ${response.status}`);
  return parseMenu(await response.json());
}

/**
 * The menu of one day. Kept for five minutes, so flipping between days does not load twice.
 * An answer without ETH's menus is a failed load, so it is asked for again on the next visit to that day.
 */
export const useMenu = (date: string): UseQueryResult<MenuResponse> =>
  useQuery({
    queryKey: ["menu", date],
    queryFn: ({ signal }) => fetchMenu(date, signal),
    staleTime: (query) => (query.state.data?.sources.eth ? FIVE_MINUTES : 0),
  });
