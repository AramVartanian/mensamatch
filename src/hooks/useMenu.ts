import { useQuery, type UseQueryResult } from "@tanstack/react-query";
import { parseMenu, type MenuResponse } from "@/lib/menu";
import { readSavedMenu, saveMenu } from "@/lib/savedMenus";
import { IS_APP, serverUrl } from "@/lib/site";

const FIVE_MINUTES = 5 * 60 * 1000;

async function fetchMenu(date: string, signal: AbortSignal): Promise<MenuResponse> {
  const response = await fetch(serverUrl(`/api/meals?date=${encodeURIComponent(date)}`), { signal });
  if (!response.ok) throw new Error(`The menu API answered with status ${response.status}`);
  const menu = parseMenu(await response.json());
  if (IS_APP) saveMenu(date, menu, Date.now());
  return menu;
}

/**
 * The menu of one day. Kept for five minutes, so flipping between days does not load twice.
 * An answer without ETH's menus is a failed load, so it is asked for again on the next visit to that day.
 * The app opens on the menu it saved last time and loads the fresh one at once; with no connection the saved one
 * stays. The site does not: its first screen comes from the server, and a different one in the browser would clash.
 */
export const useMenu = (date: string): UseQueryResult<MenuResponse> =>
  useQuery({
    queryKey: ["menu", date],
    queryFn: ({ signal }) => fetchMenu(date, signal),
    staleTime: (query) => (query.state.data?.sources.eth ? FIVE_MINUTES : 0),
    initialData: IS_APP ? () => readSavedMenu(date)?.data : undefined,
    initialDataUpdatedAt: IS_APP ? () => readSavedMenu(date)?.savedAt : undefined,
  });
