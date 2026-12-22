# Menu in the HTML, and a page per mensa
Status: agreed
Goal: the day's menu is there on the first paint instead of after about 2 seconds, and search engines can read it. Someone who searches for one mensa lands on that mensa's menu.
Out of scope: any change to how the start page looks, server rendering of the how-it-works page, UZH mensas.
Design: same components and tokens as the start page (DESIGN.md).
Data and services: the ETH menu API through `loadMenu`. A new Vercel function, `api/page.ts`. No AI calls.
Risks: one visitor's saved filters must never end up in the copy other visitors get; menu text goes into the HTML, so it must be escaped.
Acceptance criteria:
- [ ] /en and /de contain the day's dishes in the HTML, and the browser takes the page over without an error
- [ ] Saved filters are applied in the HTML, and that answer is never cached
- [ ] The shared copy never outlives the day it shows
- [ ] When ETH is slow or down, the page still opens and loads the menu in the browser, as before
- [ ] /en/mensa/<name> and /de/mensa/<name> exist for all 13 ETH mensas, with their own title, canonical and sitemap entry
- [ ] An unknown mensa answers 404
