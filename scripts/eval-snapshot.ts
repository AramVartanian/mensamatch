/**
 * Saves one day's real menu as the eval's fixed menu, so every eval run grades the picker on the same dishes.
 *   npx tsx scripts/eval-snapshot.ts 2026-12-21
 */
import { writeFile } from "node:fs/promises";
import { loadMenu } from "../api/meals.js";

const date = process.argv[2];
if (!date || !/^\d{4}-\d{2}-\d{2}$/.test(date)) {
  process.stderr.write("Give the day as YYYY-MM-DD.\n");
  process.exit(1);
}
const menu = await loadMenu(date);
// UZH needs its own key and is not part of the picker eval yet, so only ETH has to have answered.
if (!menu.sources.eth || menu.meals.length === 0) {
  process.stderr.write(`The menu for ${date} did not load fully, nothing saved.\n`);
  process.exit(1);
}
const file = `evals/fixtures/menu-${date}.json`;
await writeFile(file, `${JSON.stringify({ date, meals: menu.meals }, null, 1)}\n`);
process.stdout.write(`Saved ${menu.meals.length} dishes to ${file}\n`);
