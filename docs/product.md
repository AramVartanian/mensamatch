# MensaMatch: product brief

Status: draft, written 2026-12-20 from the running app and Aram's notes. Durable product facts live in `PRODUCT.md`; this page is the build brief.

## Problem and user
ETH and UZH people decide where to eat in the minute before lunch, usually on a phone. Today that means opening several mensa pages one by one.

## Core journey
1. Open the page. Today's menus are already there, grouped by mensa. On a day without menus, the page says so and offers the next day that has them.
2. Change the day with the day strip if needed.
3. Narrow the list: diet, campus, price ceiling. Pick once whether you pay student, staff or guest prices. The page remembers all of it.
4. Or ask the picker in your own words ("something warm and vegan under 9 francs"). It answers with up to three dishes from that day's menu, each with a one-line reason.
5. Every dish shows its photo, counter and allergens in the list. Tap a dish to see the large photo and all three prices.
6. Go eat.

## Hero moment
Typing a wish and seeing three real dishes from today's menu light up, with the mensa, the price you pay and a reason, in about two seconds.

## Screens
| Screen | Primary action |
|---|---|
| Menu (the only page) | Read today's dishes |
| Ask bar, part of the menu page | Ask for a pick |
| Dish details, opens in place | Read the details, close |
| About, a dialog | Follow the link to the maker |
| Not found | Go back to the menu |

The old Settings page goes away. It saved nothing. Its useful parts (diet, price role) become the filters on the menu page, stored in the browser.

## States
| Part | Empty | Loading | Error | Success |
|---|---|---|---|---|
| Menu | "No menus on this day" plus a button to the next day with menus | Skeleton rows | "Menus could not be loaded" plus Retry | Dishes grouped by mensa |
| Filters | "Nothing matches these filters" plus Clear filters | n/a | n/a | Count of dishes shown |
| Picker | Example wishes to tap | Three skeleton picks | Plain message next to the bar: too many requests (with wait time), off topic, or temporarily unavailable | Up to three picks with reasons |
| Picker without a key or switched off | The ask bar is not shown | n/a | n/a | n/a |

## V1 vs later
**V1:** day strip, grouped menu list, filters (diet, campus, price ceiling, allergens to avoid, price role) stored in the browser, dish details, AI picker with provider switch, rate limit and kill switch, About and maker credit, not-found page.

**Later:** UZH menus (needs the ZFV key), dinner as its own toggle, saving favourite mensas, opening hours and walking distance, a shareable link to a day, menus in English.

## Success signal
A first-time visitor on a phone names a dish and a mensa within one minute. The picker returns a valid answer from the day's menu for the eval set in `tests/`.
