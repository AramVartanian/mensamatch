// Vercel route behind /en, /de and the mensa pages (see the rewrites in vercel.json). The logic lives in
// src/ssr/entry-server.tsx, which `npm run build` turns into build-server/; this file only wires in the real parts.
import { createPageHandler } from "../build-server/entry-server.js";
import { template } from "../build-server/template.js";
import { readAiConfig } from "../server/ai/config.js";
import { createMenuCache } from "../server/menu-cache.js";
import { loadMenu } from "./meals.js";

const render = createPageHandler({
  template,
  loadMenu: createMenuCache(loadMenu),
  isPickerEnabled: () => readAiConfig(process.env).enabled,
  now: Date.now,
  log: (event) => console.info(JSON.stringify(event)),
});

export function GET(request: Request): Promise<Response> {
  return render(request);
}
