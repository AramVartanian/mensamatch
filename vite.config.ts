import type { IncomingMessage } from "node:http";
import { defineConfig, loadEnv, type Plugin } from "vite";
import react from "@vitejs/plugin-react-swc";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "path";
import { pathToFileURL } from "node:url";
import { LAUNCH_HTML } from "./src/launch/launchHtml";
import { SEO_ROUTES, renderPageHtml, sitemapXml } from "./src/lib/seoPages";

// Server-only env vars the API routes read. Vercel provides them in production;
// in dev they come from .env.local, which Vite does not expose to server code by itself.
const SERVER_ENV_KEYS = [
  "ZFV_API_KEY",
  "AI_ENABLED",
  "AI_PROVIDER",
  "AI_DAILY_LIMIT",
  "NEBIUS_API_KEY",
  "NEBIUS_MODEL",
  "NEBIUS_BASE_URL",
  "ANTHROPIC_API_KEY",
  "ANTHROPIC_MODEL",
  "UPSTASH_REDIS_REST_URL",
  "UPSTASH_REDIS_REST_TOKEN",
  "KV_REST_API_URL",
  "KV_REST_API_TOKEN",
];

// The Vercel API routes, by path. Each file exports one function per HTTP method.
const API_ROUTES: Record<string, string> = {
  "/api/meals": "/api/meals.ts",
  "/api/recommend": "/api/recommend.ts",
  "/api/feedback": "/api/feedback.ts",
};
const MAX_DEV_BODY_BYTES = 100_000;

const readBody = (req: IncomingMessage): Promise<Buffer> =>
  new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    let size = 0;
    req.on("data", (chunk: Buffer) => {
      size += chunk.length;
      if (size > MAX_DEV_BODY_BYTES) reject(new Error("request body too large"));
      else chunks.push(chunk);
    });
    req.on("end", () => resolve(Buffer.concat(chunks)));
    req.on("error", reject);
  });

// Serve the Vercel API routes during `npm run dev`
const apiDevServer = (): Plugin => ({
  name: "api-dev-server",
  configureServer(server) {
    const env = loadEnv(server.config.mode, server.config.root, "");
    for (const key of SERVER_ENV_KEYS) {
      if (env[key] && !process.env[key]) process.env[key] = env[key];
    }

    for (const [route, file] of Object.entries(API_ROUTES)) {
      server.middlewares.use(route, async (req, res) => {
        try {
          const method = req.method ?? "GET";
          const handler = (await server.ssrLoadModule(file))[method] as ((request: Request) => Response | Promise<Response>) | undefined;
          if (!handler) {
            res.statusCode = 405;
            res.end();
            return;
          }
          const headers = new Headers();
          for (const [name, value] of Object.entries(req.headers)) {
            if (typeof value === "string") headers.set(name, value);
          }
          const hasBody = method !== "GET" && method !== "HEAD";
          const response = await handler(
            new Request(`http://${req.headers.host ?? "localhost"}${req.originalUrl}`, { method, headers, body: hasBody ? await readBody(req) : undefined }),
          );
          res.statusCode = response.status;
          response.headers.forEach((value, key) => res.setHeader(key, value));
          res.end(await response.text());
        } catch (error) {
          server.config.logger.error(`API route ${route} failed: ${error instanceof Error ? error.message : String(error)}`);
          res.statusCode = 500;
          res.end();
        }
      });
    }
  },
});

// After the build, give the static pages their own HTML head (title, language, canonical, hreflang) and write the sitemap.
// The menu pages have no file here: api/page.ts renders them, and a file would be served in its place.
// The plain index.html stays as the fallback for every other address, with the English start page's head.
/** The app build (`npm run build:app`) carries the pages into the iPhone app; it needs no search pages or server shell. */
const isAppBuild = Boolean(process.env.VITE_APP_SHELL);

const seoPages = (): Plugin => ({
  name: "seo-pages",
  apply: (_config, { command, isSsrBuild }) => command === "build" && !isSsrBuild && !isAppBuild,
  async closeBundle() {
    const outDir = path.resolve(__dirname, "dist");
    const html = await readFile(path.join(outDir, "index.html"), "utf8");
    for (const route of SEO_ROUTES) {
      if (!route.file) continue;
      const file = path.join(outDir, route.file);
      await mkdir(path.dirname(file), { recursive: true });
      await writeFile(file, renderPageHtml(html, route.lang, route.page));
    }
    await writeFile(path.join(outDir, "index.html"), renderPageHtml(html, "en", "/"));
    await writeFile(path.join(outDir, "sitemap.xml"), sitemapXml());
  },
});

// What api/page.ts sees of the server build. Written out, because the source uses the @/ paths Vercel's compiler does not know.
const SERVER_TYPES = `export function createPageHandler(deps: {
  template: string;
  loadMenu(date: string): Promise<unknown>;
  isPickerEnabled(): boolean;
  now(): number;
  log(event: Record<string, unknown>): void;
  menuTimeoutMs?: number;
}): (request: Request) => Promise<Response>;
`;

/** The app's animated launch screen, in the page itself so it shows before any script runs. The website has none. */
const launchScreen = (): Plugin => ({
  name: "launch-screen",
  apply: () => isAppBuild,
  transformIndexHtml: (html) => html.replace('<div id="root">', `${LAUNCH_HTML}\n    <div id="root">`),
});

/** The part of the server build that this config runs itself. Written out, because the config is checked without the app's JSX settings. */
interface StaticRenderer {
  renderStaticPage(template: string, lang: string, page: string): Promise<string>;
}

// After the server build, put the built index.html next to it as a module, so the function has the page shell
// (with the hashed file names) without reading files at run time. Then fill the static pages with their text, which
// search engines and visitors get at once instead of after the script has run.
const serverTemplate = (): Plugin => ({
  name: "server-template",
  apply: (_config, { command, isSsrBuild }) => command === "build" && Boolean(isSsrBuild) && !isAppBuild,
  async closeBundle() {
    const html = await readFile(path.resolve(__dirname, "dist/index.html"), "utf8");
    const outDir = path.resolve(__dirname, "build-server");
    await writeFile(path.join(outDir, "template.js"), `export const template = ${JSON.stringify(html)};\n`);
    await writeFile(path.join(outDir, "template.d.ts"), "export const template: string;\n");
    await writeFile(path.join(outDir, "entry-server.d.ts"), SERVER_TYPES);

    const entry = pathToFileURL(path.join(outDir, "entry-server.js")).href;
    const { renderStaticPage }: StaticRenderer = await import(entry);
    for (const route of SEO_ROUTES) {
      if (route.file) await writeFile(path.resolve(__dirname, "dist", route.file), await renderStaticPage(html, route.lang, route.page));
    }
  },
});

// Fonts the first screen needs start downloading with the HTML instead of after the CSS is parsed,
// and the dish photos' host gets a head start on its connection.
const earlyHints = (): Plugin => ({
  name: "early-hints",
  apply: (_config, { command, isSsrBuild }) => command === "build" && !isSsrBuild,
  transformIndexHtml(_html, ctx) {
    const fonts = Object.keys(ctx.bundle ?? {}).filter((file) => /funnel-(display|sans)-latin-wght-normal-[\w-]+\.woff2$/.test(file));
    return [
      { tag: "link", attrs: { rel: "preconnect", href: "https://idapps.ethz.ch" }, injectTo: "head" },
      ...fonts.map((file) => ({ tag: "link", attrs: { rel: "preload", href: `/${file}`, as: "font", type: "font/woff2", crossorigin: "" }, injectTo: "head" as const })),
    ];
  },
});

// https://vitejs.dev/config/
export default defineConfig(({ isSsrBuild }) => ({
  server: {
    host: "::",
    port: 8080,
  },
  plugins: [react(), apiDevServer(), earlyHints(), launchScreen(), seoPages(), serverTemplate()],
  build: isSsrBuild
    ? { copyPublicDir: false }
    : {
        rollupOptions: {
          output: {
            // React and the router change rarely, so they get their own file that stays cached across releases.
            manualChunks: { react: ["react", "react-dom", "react-router-dom"] },
          },
        },
      },
  // The server build carries its packages with it, so the function needs nothing from node_modules.
  ssr: { noExternal: isSsrBuild ? true : undefined },
  define: isSsrBuild ? { "process.env.NODE_ENV": '"production"' } : undefined,
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
}));
