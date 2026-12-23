// Site name and maker details, shown in the footer and the About dialog.
export const SITE_NAME = "MensaMatch";
/** The public address of the site, for canonical links, the sitemap and pages rendered on the server. */
export const SITE_URL = "https://mensamatch.vercel.app";
/** True in the iPhone and iPad app, which carries the pages with it and asks the live site for menus and picks. */
// Optional, because the build config reads this file too, before Vite has set up its env.
export const IS_APP = import.meta.env?.VITE_APP_SHELL === "ios";
/**
 * Where this copy of the site runs: the browser's own address, so links shared from a preview stay on it.
 * The app's own address only exists on the phone, so it shares and asks the public site instead.
 */
export const siteOrigin = (): string => (typeof window === "undefined" || IS_APP ? SITE_URL : window.location.origin);
/** A server address like "/api/meals": as it is on the site, on the public site in the app. */
export const serverUrl = (path: string): string => (IS_APP ? `${SITE_URL}${path}` : path);
export const MAKER_NAME = "Aram Vartanian";
export const MAKER_GITHUB_URL = "https://github.com/AramVartanian";
/** ETH's EduApp, which holds the digital ETH card the mensa tills accept for student prices. */
export const LEGI_URL = "https://eduapp.ethz.ch/eth-card";
/** Switch to aramvartanian.com once that domain is live. */
export const MAKER_SITE_URL = "https://aram-site.vercel.app";
export const MAKER_LINKEDIN_URL = "https://www.linkedin.com/in/aramvartanian1";
/** The project's code on GitHub. */
export const PROJECT_REPO_URL = "https://github.com/AramVartanian/mensamatch";
/**
 * The repository is private for now, so visitors would hit a 404 there. Until it is public, GitHub links go to the
 * maker's profile and the star button stays hidden. Flip this once the repository is public.
 */
export const IS_REPO_PUBLIC = true;
export const CODE_URL = IS_REPO_PUBLIC ? PROJECT_REPO_URL : MAKER_GITHUB_URL;
/** Where ideas and bug reports go: a GitHub issue once the code is public, until then a message on LinkedIn. */
export const SUGGEST_URL = IS_REPO_PUBLIC ? `${PROJECT_REPO_URL}/issues/new` : MAKER_LINKEDIN_URL;
