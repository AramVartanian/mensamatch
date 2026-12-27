# Menus saved ahead of time
Status: built, first run on Vercel still to check
Goal: nobody waits for ETH. Pages and the AI picker read the menus from a copy MensaMatch saved earlier.
Out of scope: UZH mensas, dish photos, any change to how the site looks.
Design: none, nothing visible changes.
Data and services: the ETH menu API, Vercel Runtime Cache for the copy, Vercel Schedules for the regular load. No new keys, both work on the free plan.
Risks: showing an old menu. A copy older than an hour is still shown but renewed in the background, and the regular load renews it every 30 minutes from 5:00 to 21:59.
Acceptance criteria:
- [ ] Every week a visitor can open ahead (this one and the next three, plus one so Monday starts complete) and the list of mensas are saved on a schedule
- [x] With a saved copy, pages, the menu route and the AI picker answer without waiting for ETH
- [x] When ETH is down or sends a list without dishes, the last good copy stays
- [x] Without a saved copy, or when the store fails, ETH is asked directly, as before
- [ ] The regular load can't be started from the internet
