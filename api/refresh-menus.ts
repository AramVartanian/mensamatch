// Loads the coming weeks' menus ahead of time, so nobody waits for ETH. Vercel runs it on the schedule in vercel.json;
// its trigger makes it private, so it has no address on the internet.
import { handleSchedule } from "@vercel/schedules";
import { refreshSavedMenus } from "./meals.js";

export const POST = handleSchedule(async () => {
  const { saved, failed } = await refreshSavedMenus();
  console.info(JSON.stringify({ event: "menus_refreshed", saved, failed }));
  // Marks the run as failed in Vercel's list. What did load is saved, and the rest keeps its last good copy.
  if (failed.length > 0) throw new Error(`Not refreshed: ${failed.join(", ")}`);
});
