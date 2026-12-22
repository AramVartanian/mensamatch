# MensaMatch

Every ETH mensa menu for the day on one page, with an AI that picks from it when you cannot decide.

**Live:** https://mensamatch.vercel.app

Each dish shows its photo, counter, allergens and price for students, staff or guests. Filter by diet, campus, price and allergens, or type what you feel like ("meat near HG", "vegan under 8 francs") and get up to three picks from that day's real menu. Share a dish with friends as a link and a picture.

Built by [Aram Vartanian](https://aram-site.vercel.app). MensaMatch is finished: it does what it set out to do. Ideas and bug reports are welcome as [issues](../../issues). The code is public to read; all rights are reserved.

## How the AI picker is tested

Every change to the picker runs a fixed set of 29 wishes against real ETH menus. Each answer is checked for the right place, the right diet, real dishes only, and no way to talk the picker into something else.

| Check | Result |
|---|---|
| Picks on the place the wish named | 27 / 27 |
| Wishes answered correctly | 28 / 29 |
| Diet, allergen and budget wishes | 6 / 6 |
| Tricks refused (prompt injection, off-topic requests) | 6 / 6 |
| Median time to an answer | 2.6 s |

Run on 21 December 2026 with DeepSeek V4.1 Flash. The one miss: a wish for something "cheap" where one pick cost 10.90, just over the check's line. Full report in [`docs/evals/`](docs/evals/).

## How it works

- **Menus** come straight from ETH's public menu service. A small server function fetches the week, keeps only what the page needs and caches it for an hour.
- **The first page load** already contains the dishes: `api/page.ts` renders the start page and one page per mensa (`/en/mensa/polyterrasse`) on the server. The plain version is shared through Vercel's cache for a few minutes; a visitor with saved filters gets their own, which is never stored.
- **The picker** never sees anything but that day's menu. The server first removes every dish your filters exclude, then asks the model to choose from the rest by dish code. The answer is checked against a schema, and any code that is not on the menu is thrown away, so it cannot invent dishes.
- **Your wish is treated as data, not instructions.** It is length-limited, stripped of markup, marked as data in the prompt, and rate-limited per visitor with a daily cap across everyone. One setting turns the picker off without a deploy.
- **Stack:** Vite, React, TypeScript and Tailwind on the front, four small Vercel functions in `api/` behind it (page, menus, picker, thumbs up or down), zod for every input and output, and over 270 automated tests.

## Run it yourself

```bash
npm install
npm run dev
```

The site runs on http://localhost:8080. Menus need no key.

The picker needs one AI key. Copy `.env.example` to `.env.local` and set `NEBIUS_API_KEY` (Nebius Token Factory) or `ANTHROPIC_API_KEY`. Without a key the picker is simply hidden and the rest of the site works. `.env.example` lists every other setting, all optional.

## Checks

```bash
npm test
npm run typecheck
npm run build
npm run eval:picker
```

`eval:picker` runs the 29 wishes above against the live model and needs a key; it costs a few cents.

## Licence

All rights reserved, see [LICENSE](LICENSE). You may read the code; you may not copy, modify, redistribute or run your own copy of it without written permission. Menu data and dish photos belong to ETH Zurich and its caterers.
