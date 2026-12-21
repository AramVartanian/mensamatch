# Product

<!-- impeccable:product-schema 1 -->

Status of this record: written on 2026-12-20 from the running app, its live data and Aram's messages. Lines marked (inferred) were not confirmed in an interview yet.

## Platform

web

## Users

- Students and staff at ETH Zurich, later also the University of Zurich, deciding where to eat. (inferred)
- Typical moment: on a phone, shortly before lunch, between two lectures or on the way out of the office. They have a minute, not ten. (inferred)
- A second moment: the evening before or early morning, checking what tomorrow offers. (inferred)
- Visitors who arrive from Aram's personal website and want to see what the tool is and who made it.

## Product Purpose

MensaMatch puts the daily menus of Zurich's university mensas on one page, with the price for students, staff and guests, and lets a visitor narrow them by diet, price and campus. An AI picker answers "what should I eat today" with a few dishes chosen from that day's real menu.

Success: someone opens the page and knows where they are going to eat in under a minute.

## Positioning

- Every mensa on one page, read straight from the mensas' own menu systems and refreshed every hour. Nothing is typed in by hand.
- The AI can only choose from dishes that are actually served that day. It never invents a dish, a price or a mensa.
- A small personal tool made by one person, not a company product.

## Operating Context

- Menus are published per week, Monday to Friday. Weekends and holidays have no menus.
- Lunch is the main service. Some mensas also serve dinner, listed as their own location.
- A normal weekday has 50 to 80 dishes across about a dozen mensas on three campuses: Zentrum, Hönggerberg, Oerlikon.
- Dish names and descriptions arrive in German. The interface is in English.
- Most dishes come with a photo from the mensa's system, some do not.

## Capabilities and Constraints

- Data source: ETH menu system, live. UZH menus come from the ZFV menu API and appear once its key is set.
- Each dish has: name, description, mensa, serving time, station, three prices, diet tags (vegan, vegetarian), allergens, optional photo.
- No accounts and no login. Preferences stay in the browser.
- The AI picker runs on the server. The provider is switchable between Nebius Token Factory and Anthropic through settings, without code changes. It is rate limited and can be switched off.
- Hosted on Vercel at mensamatch.vercel.app.
- Open decision: whether the name stays MensaMatch.

## Brand Commitments

- Name shown to visitors: MensaMatch.
- It must be visible that this is a tool made by Aram Vartanian, with a link to his GitHub. It gets linked from his personal website.
- Rejected by Aram on 2026-12-20: the green and orange palette, the old button styles and the old filter controls. He asked for a modern interface that does not look like a generated template.
- Writing rules: no em dashes, plain human phrasing, none of the banned words in `_standards/banned-patterns.md`.

## Evidence on Hand

- Live menu data for every weekday, including photos for most dishes.
- No user numbers, testimonials or press. None may be invented.

## Product Principles

1. The menu is the product. Everything else stays out of its way.
2. Answer first: today's dishes are visible without a single tap.
3. The AI is a shortcut through the menu, grounded in it, never a general chatbot.
4. Honest states: a day without menus says so and points to the next day that has them.
5. One person's tool: small, direct, signed.

## Accessibility & Inclusion

WCAG 2.2 AA: text contrast at least 4.5:1, every control reachable by keyboard with a visible focus ring, touch targets at least 44 px, reduced motion respected.
