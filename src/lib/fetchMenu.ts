import { parseMenu, type MenuResponse } from "./menu";
import { saveMenu } from "./savedMenus";
import { IS_APP, serverUrl } from "./site";

/** Loads one day's menu. The app also keeps it, for when there is no connection. */
export async function fetchMenu(date: string, signal?: AbortSignal): Promise<MenuResponse> {
  const response = await fetch(serverUrl(`/api/meals?date=${encodeURIComponent(date)}`), { signal });
  if (!response.ok) throw new Error(`The menu API answered with status ${response.status}`);
  const menu = parseMenu(await response.json());
  if (menu.date !== date) throw new Error(`The menu API answered for ${menu.date} instead of ${date}`);
  if (IS_APP) saveMenu(date, menu, Date.now());
  return menu;
}
