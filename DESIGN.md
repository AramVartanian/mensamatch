# MensaMatch: design

The contract for every screen. Tokens live in `src/index.css` and `tailwind.config.ts`; components use the tokens, never one-off values. When the design changes, this file changes in the same task.

## Brand core
- **Idea:** one calm page that answers "what is for lunch" for Zurich's university mensas.
- **Personality:** plain, precise, quick. Not playful, not corporate, not a tech demo.
- **Logo:** a mensa tray seen from above: a black rounded square with a white plate and a white knife on it. It sits before the wordmark and is the favicon (`src/components/Logo.tsx`, `public/favicon.svg`).
- **Signature:** a small solid black square, the tray without its plate. It marks every dish the picker chose. Nothing else is decorated.
- **Type voice:** Funnel Display for the name and headings, Funnel Sans for everything else. The same pair as Aram's personal site, so the tool reads as his.
- **Colour meaning:** black and white only. There is no accent colour; dish photos bring the colour.
- **Motion:** almost none. Things that appear fade up a few pixels; rows open in place.
- **Copy voice:** short, direct, says what happens. "What do you feel like today?" / "No dish passes these filters."
- **Wordmark:** "MensaMatch" in Funnel Display, weight 500, slightly tight, after the logo.

## Colour (OKLCH, light only)
| Token | Value | Use |
|---|---|---|
| `--background` | `1 0 0` | Page ground |
| `--foreground` | `0.18 0.012 258` | Text, strong rules, selected controls |
| `--muted-foreground` | `0.47 0.014 258` | Secondary text (passes 4.5:1 on white) |
| `--muted`, `--secondary` | `0.965 0.004 258` | Loading lines, image ground |
| `--accent` | `0.95 0.006 258` | Hover ground |
| `--primary` | `0.18 0.012 258` | Ink, same as the text: primary button, focus, the square |
| `--tint` | `0.965 0.018 257.9` | Ground behind the picker's choices |
| `--destructive` | `0.52 0.19 27` | Reserved; not used on the page today |
| `border` | ink at 13% alpha | Hairlines |
| `input` | ink at 30% alpha | Control outlines |

Rules: greys carry a faint cool tint. Selected controls and the primary action are black. No accent colour. No gradients, no shadows on the page (dropdowns and the dialog keep a small one to lift off the page), no dark mode.

## Type
- Families: `font-display` (Funnel Display Variable), `font-sans` (Funnel Sans Variable). No monospace, no serif.
- Page heading: `clamp(2rem, 6.4vw, 3.25rem)`, weight 500, line height 1.05, tracking -0.025em.
- Day heading 1.5rem, mensa name 1.25rem, both weight 500.
- Body 1rem, secondary text 0.875rem. Nothing smaller than 0.75rem (diet tag, weekday in the day strip).
- **Text size in the app:** the page follows the iPhone's text size, also while the app is open (`src/lib/textSize.ts`). It scales the base size, so everything set in rem grows with it, up to double. Settings below the standard one keep the design's sizes, so buttons stay easy to hit.
- **Large text** (1.2 times and up, the `big:` variant): things that sit side by side stack, a dish shows its photo, text and price under each other, and side padding stays at 16px. The top bar and the tab bar stop growing, like the iPhone's own. New sizes go in rem, and anything in a row needs a `big:` version.
- Prices, counts and times use `.nums` (tabular, lining figures).
- Headings balance, paragraphs wrap pretty, body lines stay under about 60 characters.

## Shape and spacing
- Radius: `--radius` 0.375rem on controls and panels, one step smaller for things nested inside them. Nothing is fully round except the today dot.
- Page width `max-w-6xl`, side padding 1rem / 1.5rem / 2rem.
- A mensa section starts with a 2px black rule; dishes are separated by hairlines. No cards.
- A dish row shows its photo first (96px square, 72px on phones), then name, sides, the counter in small capitals the way ETH signs it (no label), and allergens (alphabetical), then your price. A small black switch next to the day's summary hides the allergen lists; the choice is remembered, and hidden allergens move into the opened row. When a mensa publishes photos, a dish without one keeps an empty grey square so the rows line up; a mensa with no photos has no photo column. Opening the row shows the large photo and all three prices.
- Hit areas are 44px high on touch widths (40px from `sm` up, where a pointer is likely). The diet options are 40px inside a 46px group.

## Controls
- **Primary button:** black fill, white text, one per view (the ask button; the button in an empty or error state).
- **Segmented control** (diet, campus): outlined group; a black background slides to the chosen option (320 ms, ease-out). Full width on phones. Campus is All or one campus, never a count.
- **Price slider:** whole francs from 6 to 15, with "Any price" at the far right; the label says the current ceiling. It filters on the price role shown.
- **Allergen panel:** an outlined button opens a panel of chips; a black chip means dishes with it are left out.
- **Price role:** quiet text menu in the summary line ("Student prices in CHF").
- **Menus and panels** fade and drop in from their button (240 ms, ease-out) and fade out faster (120 ms); chevrons turn while open.
- **ETH engraving:** the ETH main building from the Polyterrasse, drawn as a banknote-style line engraving (`EthEngraving.tsx`), ink at 25%, fading in from the left, behind the right side of the hero. Wide screens only (lg and up); phones stay plain so the field keeps the room. Still, no motion.
- **Language:** a small EN | DE switch in the top bar, the same sliding control in a smaller size. The browser's language picks the first one; the choice is remembered. Dish, mensa and allergen names stay as the mensas publish them.
- **AI picker:** one fixed heading, "What do you feel like?", a field with a sparkle icon, and a black Pick button inside it. No sample wishes, no explainer line.
- **Day:** the page opens on today, or after 20:00 and on weekends on the next weekday, and skips days with no menu (holidays). The date heading is the only way to change it: it opens a small panel with the week strip (seven days, the black background slides to the chosen day, today has a small dot).
- **Text links:** underline appears on hover; in running text they are underlined.
- No pills, no icon-only buttons without a label, no toasts.

## Layout
- Order: top bar, the question with its field, day and filter bar, the list.
- From 1024px the filter bar sticks to the top and a mensa index sits left of the list. Below that the bar scrolls with the page and the index is hidden.
- The ask field is hidden when the picker is off or the day has no dishes; the heading then names the day instead.

## Motion
- `--dur-fast` 120ms, `--dur-medium` 220ms, `--ease-out` for anything entering.
- `.arrive` for results and messages, `.reveal` for dish details, `.loading-line` for skeletons.
- `prefers-reduced-motion` turns all of it off.
- **Opening the app** (iPhone and iPad only, about one second, on a cold start): the launch screen is the empty black tray on the page's ground. The plate and the knife are set down on it, then the finished logo glides to its place in the header while the page fades in (`--dur-slide`, `--ease-glide`). Taps already reach the page. With reduced motion the logo stands still and fades. Code in `src/launch/`, the still part in `LaunchScreen.storyboard`.

## States
Every part has them: skeleton rows while a day loads, a retry message when the menu system does not answer, an empty day that offers the next weekday, filters that match nothing with a clear button, and for the picker: loading, picks, no match, off topic, too many wishes (with the wait), no answer (with retry).

## Bans (on top of `_standards/banned-patterns.md`)
- No second accent colour, no green or orange.
- No cards around dishes, no badges with colour fills, no emoji.
- Diet is marked with an ink-coloured line icon next to the dish name (vegan: the V leaf, vegetarian: a leaf). The diet filter shows the same icons with their names, which is the legend.
- No hero illustration, no background effect.
- No "AI" sparkle icons or gradient text on the picker.

## Filter row (Dec 2026)
- All filter controls share one quiet ground: `bg-tint`, no borders, 40px tall. The segmented diet control slides a white pill with a hairline shadow; nothing in the row is solid black.
- Campus is a short menu ("All campuses" or one campus), not a segmented control, because the number of campuses varies by day.
- An active menu filter shows a small black count badge instead of turning the whole button black.
- The row is exactly as wide as the ask field (max-w-3xl); the price slider takes the spare width. "Clear the filters" lives in the summary line under the date.
- Hero: one plain muted line explains the page, then the question, then the field.

- **Durations in classes:** write `[transition-duration:var(--dur-slide)]`, never `duration-[var(...)]`. The animation plugin also claims `duration-[...]`, and Tailwind then drops the class without a warning, so the motion runs at 0 ms.

## Hero panel and picks (Dec 2026)
- **Ground:** the hero sits in a rounded panel (`.hero-ground` in index.css): deep ETH blue radial gradients in OKLCH, a soft scrim and a fine grain overlay, like a printed card. White text, centred, the ask field in white with a soft shadow. The ETH engraving sits behind the field in white at 13%, fading in from the top. The technical page reuses the same panel.
- **Picks:** cards in a grid of up to three under the panel: photo (only when at least one pick has one), dish, sides, price, the reason, mensa and hours, and "In the list" to jump to its mensa.
- **Top bar:** "How it works" (its own page at /how-it-works), the EN | DE switch, and a GitHub link with the maker's name. No About dialog.
- **Nutrition:** ETH lists energy, protein, fat, carbs, sugar and salt per 100 g (no portion weights), so the site never shows per-plate totals. The opened dish row shows the per 100 g line with that note; a dish whose protein brings at least a fifth of its energy gets a small "Protein-rich" mark (dumbbell icon) in the row and on its pick card. The AI picker sees the same numbers and the same rule (`server/eth-nutrition.ts`).

## Round 3 (Dec 2026)
- **Hero:** full width, 8 to 12 px from the window edges, radius 1.75rem. ETH blue grain with a soft light from the top, and a still pixel mosaic (`PixelMosaic`, canvas, ordered dither) gathering at the left and right edges, thinning towards the centre so the text sits on calm ground. The ETH line drawing is gone. The How it works page uses the same panel, so moving between the pages reshapes it in place (view transition `hero`, via `TransitionLink`).
- **Rounder:** controls are pills (`.pill` in index.css, from pills.md), the ask field and its button are fully round, cards and popovers use 1.5rem, dish photos 1rem.
- **Sliding:** `--ease-glide` (quick start, long soft landing, no bounce) over `--dur-slide` 420ms for every sliding pill.
- **Divider** under the filters is as wide as the filter row.
- **Serving:** before a mensa opens "Opens 11:15", while open "Closes 14:00", near the end "Closes in 15 min".
- **Macros:** four tiles (Flame energy, Dumbbell protein, Wheat carbs, Droplet fat; lucide, stroke 1.75) in the opened dish, the same four as small chips on pick cards.

## Round 4 (Dec 2026)
- Top bar sticks to the top: white with black ink at rest, the hero's blue (`oklch(0.3 0.06 256)`) once the page scrolls. Logo 28/32 px. Holds a Legi link to ETH's EduApp (digital ETH card for the till).
- The footer is a blue hero-ground card, so the page opens and closes on the same blue.
- `--tint` and `--accent` carry the hero's blue hue (252), so every grey ground and hover reads as soft blue.
- Hero: bigger title, less padding, and a strip of today's plates along the bottom. A plate opens its dish in the list.
- Pick cards are whole buttons that lift on hover; their plate grows a little. Share sends the picks through the phone's share sheet, or copies them on a computer.
- Every dish row shows its macros per 100 g as chips; the opened row shows the tiles under "Macros per 100 g".
- The divider under the filters spans the menu's full width. Mensa jumps scroll without a # in the address.
- Separators in text are spacing, never a middle dot.

## Round 5 (Dec 2026)
- Ground is a very light blue-grey (`--background: 0.977 0.004 250`); cards and hovered rows rise to white.
- The top bar no longer turns blue: it stays the page's ground, slightly see-through, with a hairline once scrolled. The filter bar sits under it.
- The picker's answer replaces the ask bar inside the hero: the white bar grows into a card (`bar-to-card`, clip-path, `--dur-slide`, `--ease-glide`). One dish at a time; "Not that one" moves on, after the last pick or with the cross the bar returns.
- Macros on the card are labelled "Per 100 g, not per plate". No portion estimates: ETH publishes none.
- Footer: centred sign-off ("Enjoy your lunch." / "En Guete!"), source line, links to How it works, Legi, GitHub and LinkedIn.
- Skeletons while a day loads: plate strip, mensa list, summary row, dish list.

## Round 6 (Dec 2026)
- Header across the whole window, three columns: name left, links centred (How it works, Show your Legi, Aram Vartanian, the GitHub mark), language in the right corner. Phones keep the name, "Legi" and the language.
- Brand marks are the real filled GitHub and LinkedIn logos (`BrandIcons.tsx`), not line icons.
- Footer follows WatchBear's closing: a left-aligned sign-off with two pills, then a centred strip with the source line and the maker's links at text-base.
- How it works: claim headings with one short paragraph, the rest behind "More detail", and a live graph of ETH, server, AI picker and page with dots moving along the edges (hidden with reduced motion). Wide and tall layouts.
- Prices ETH lists per 100 g (buffets) show "per 100 g" under the price and never pass a budget filter.
- Opening a dish from the plates closes any other open dish.

## Round 7 (Dec 2026)
- Ground pattern: WatchBear's pixel ground (`PixelGround.tsx`) in the hero, the How it works hero and the footer. A grid of small pale blue squares at the panel's edges, calm in the middle, drifting in a slow wave and lighting up white behind the cursor. Phones get a faint grid over the whole panel that steps around `data-pixel-avoid` (`="text"` hugs the text lines). Still frame with reduced motion, paused off screen.
- Pills pad their first and last child, so a pill's label always sits in its own `<span>`, never as bare text.
- Header: name left; How it works, Show your Legi, GitHub centred; language in the corner.
- Footer: two columns. Sign-off and the two pills on the left, an About card with the maker links on the right. A star button shows once the repository is public (`IS_REPO_PUBLIC` in `src/lib/site.ts`).
- Pick card: thumbs up or down per dish, logged by `/api/feedback` (day, dish code, rank, vote; never the wish). Share sends the link in its own field so chat apps show a link preview.
- Pressing "Pick for me" with nothing typed says what to type.

## Round 8

- **Page grid:** WatchBear's dot grid now sits on the light page itself (`PixelGround variant="page"`), gathering at the sides and calm in the middle, off below 768 px. The hero has no grid any more.
- **Footer:** wide, no card. Sign-off and the two pills on the left, About and "Made by" columns on the right, the campus sketch (HG on the left, Polybahn, Hönggerberg on the right) drawn in white along the bottom.
- **The app has no footer** and says nothing about the maker on the menu. Its second tab is Settings (the website's Your page): favourites, reminder, preferences, and at the very end a small About part with How it works, Suggest an improvement, the code and the maker's name.
- **Header:** Menus, How it works, Legi, GitHub. Menus scrolls to the list on the home page.
- **Share:** made for the group chat, to agree on where to eat. Several dishes are numbered ("Which one:", "Reply with a number.") and the picture shows the same numbers; one dish asks "Who’s in?". Every share carries a portrait picture (1080 x 1350) drawn on the site's blue with the dishes, plus the message with the link last. Picks share as a list, one dish shares with a large photo. Opened dishes have their own share button and link (`?day=&dish=`), which opens that dish.
- **How it works:** a pinned, scrubbed scene on laptops (one per page): a tray rides a rail of six stations from ETH's menu system to your pick, with the real endpoints and limits as chips. Phones, tablets and reduced motion get the same steps as a list.
- **Picker:** a wish is preferences, not hard rules. When nothing meets all of them, the closest dishes come back with honest reasons; diets and allergens are never relaxed.

## Round 9

- **A page per mensa** (`/en/mensa/<name>`, `/de/mensa/<name>`): the mensa's name as the heading, its campus, the day menu, hours, building and payment always open, then the same dish rows as the start page. Below that, links to the other ETH mensas and one black pill back to all of them. Start page filters do not apply here.
- **Start page:** an opened mensa carries a small link to its own page. Nothing else changed.
