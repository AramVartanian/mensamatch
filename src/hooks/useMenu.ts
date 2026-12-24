import { useQuery, type UseQueryResult } from "@tanstack/react-query";
import { fetchMenu } from "@/lib/fetchMenu";
import type { MenuResponse } from "@/lib/menu";
import { readSavedMenu } from "@/lib/savedMenus";
import { IS_APP } from "@/lib/site";

export const menuKey = (date: string) => ["menu", date] as const;

const FIVE_MINUTES = 5 * 60 * 1000;

/**
 * The menu of one day. Kept for five minutes, so flipping between days does not load twice.
 * An answer without ETH's menus is a failed load, so it is asked for again on the next visit to that day.
 * The app opens on the menu it saved last time and loads the fresh one at once; with no connection the saved one
 * stays. The site does not: its first screen comes from the server, and a different one in the browser would clash.
 */
export const useMenu = (date: string): UseQueryResult<MenuResponse> =>
  useQuery({
    queryKey: menuKey(date),
    queryFn: ({ signal }) => fetchMenu(date, signal),
    staleTime: (query) => (query.state.data?.sources.eth ? FIVE_MINUTES : 0),
    // Without a connection the load should fail at once, so the page can say so. By default it would wait silently.
    networkMode: "always",
    refetchOnReconnect: true,
    initialData: IS_APP ? () => readSavedMenu(date)?.data : undefined,
    initialDataUpdatedAt: IS_APP ? () => readSavedMenu(date)?.savedAt : undefined,
  });
