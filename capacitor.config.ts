import type { CapacitorConfig } from "@capacitor/cli";

/**
 * The iPhone and iPad app. It carries the built pages (`npm run build:app` writes dist-app) and asks the live site
 * for menus, AI picks and feedback. CapacitorHttp sends those requests from the phone itself, so the site's API
 * needs no cross-site rules: they arrive like any app's, without a browser origin, and meet the same limits.
 */
const config: CapacitorConfig = {
  appId: "app.mensamatch",
  appName: "MensaMatch",
  webDir: "dist-app",
  // The page's ground (--background in src/index.css), so nothing flashes white while it starts.
  backgroundColor: "#f5f8fa",
  ios: {
    // The page draws its own safe areas (viewport-fit=cover).
    contentInset: "never",
  },
  plugins: {
    CapacitorHttp: { enabled: true },
  },
};

export default config;
