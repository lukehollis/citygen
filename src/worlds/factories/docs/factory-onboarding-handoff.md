# Handoff: make the factory games understandable to first-time players

> **Status, 8 October 2026: done and released.**
> - The first job (starter layouts, checklist, markers, introduction, spawn and touch fallback) is in, along with full telemetry, a story layer (Chronicle beats, disruption decisions, contract 2–3 checklists, report cards, gallery progress) and a lived-in art pass.
> - The details are in `historical-supply-chains.md` ("First-time players, telemetry and the lived-in art pass" and "Story layer"), and the release and rollback are in `factory-release.md`.
> - Still open:
>   1. **The paid creator still dead-ends for school accounts.** A student sees 500 credits and has no path except Plans. Pricing is the owner's call; `factory_report` now shows how many saw the price, could afford it, or left.
>   2. **Touch devices can't walk the yard.** They can build, route and inspect, but discoveries and walking need a keyboard and mouse.
>   3. **The gallery covers predate the art pass.**

Written 2026-10-08 for the next agent. The owner's hypothesis is that people don't understand the factory games
because each featured world starts **already built and running**: a new player is dropped into a working yard
with nothing to do and no clear first step.

## What we know from real usage (Oct 5–7, first two days live)

The games sit behind Mused sign-in, mostly reached from `/edu/` and `/edu/games/`. Only six real people have
played so far, so treat these as anecdotes.

| Player | Where | What they did | Tab open |
|---|---|---|---|
| Gmail account | Giza | Played, from /edu | ~10 min |
| McKinnon Secondary College student | Giza, then Rome city | Played | ~18 min |
| Gmail account | Giza | Played, from /edu/games | ~42 min |
| McKinnon student | Factory gallery | Opened the worlds list | ~4 min |
| McKinnon student | Factory gallery | Opened the creator, which shows the 500-credit price, then left | ~11 min |
| Gmail account | Rome city | Opened it | ~1 min |

- No factory world was saved (`cities_supplysave` and `cities_supplyworld` are empty).
- No one talked to a crew member.
- No one returned on a later day.
- Times are how long the tab stayed open, judged from the session-token refreshes in mused23's nginx log. Nothing records game progress or events today; see Measurement below.

## Where the code lives

- **Repo.** `~/Projects/mused/city` on branch `main`. This is the combined city and factory app, with remote `github lukehollis/historical-factory-supply-chain`. Factory code is in `client/src/supply/`.
  - `catalog.ts` holds the scenarios: the four listed are `eic`, `giza`, `silk`, `qin`, and `hiddenScenarios` holds seven more. It also defines buildings, recipes, items, `goal`, `targets` (three delivery contracts) and `event`.
  - `engine.ts`, `createGame(s)`, builds the starting state. **Featured worlds install "a complete small line"**: every source and process building, power if needed, a store and dispatch, and routes, unpaused. Only `s.startEmpty`, set for paid custom worlds by `backend/cities/supply_worlds.py`, starts paused and empty, with the notice "Your new yard is paused…".
  - `engine.ts`, `contractRequirements`, sets the contract rules. Contract 1 is a number of deliveries. Contract 2 is a reserve of 6 finished goods in a warehouse (Toyota: an input safety buffer). Contract 3 is expanded capacity, a rest/provision station and healthy welfare. Then comes free play.
  - `SupplyApp.tsx` holds the HUD and panels. That's the `supply-objective` aside (contract N/3 with a progress bar), the builder (Q; buildings show "Unlocks after contract 1"), routes (C), inspect (E), history (H), metrics and the discoveries journal.
  - `SupplyScene.tsx`, `Crew.tsx` and `navigation.ts` hold the 3D scene. The player walks in first person: WASD, mouse look, Shift sprint, Space jump; M switches to the survey view.
  - `SupplyGallery.tsx` is `/factory/` and `SupplyCreate.tsx` is `/factory/new/` (paid custom world, 500 credits).
  - `history.ts` and `discoveries.ts` hold the evidence notes and the "Try this" tips.
- **Backend.** `backend/cities/supply*.py` covers saves, worlds, crew talk and credits, with tests in `backend/cities/test_supply.py`. It is deployed on struct26 under `/srv/struct/city`.
- **Mused pages.** `views_factory.py` serves `/factory/` and `/factory/<slug>/`. The cards are on `/edu`. Everything requires sign-in.
- **Background docs.**
  - `docs/historical-supply-chains.md`: design, controls and evidence.
  - `docs/factory-access.md`: access and credits.
  - `docs/factory-release.md`: production layout and rollback.
  - The owner's memory notes on city art and the release rule.

## What to change

The aim is that within the first minute a new player knows where they are, what the goal is, and what to do
first, and that they do it.

1. **Start featured worlds unfinished and paused, with one obvious job.**
   - Keep the scenery, sources, store and dispatch. Leave out the one production workshop (Giza: the bakery or the stone-dressing yard) and its routes.
   - The first task becomes "Build the bakery", then "Connect grain → bakery", then "Connect bakery → store", then "Start production".
   - A player who sees their own line start working learns the loop: build, route, deliver.
   - This probably means a per-scenario `starter` layout in `catalog.ts`, consumed by `createGame` in place of the all-in install.
   - Keep the paid `startEmpty` path for custom worlds as it is.
2. **A guided first contract.**
   - Add a short step checklist in the objective panel, derived from game state, not a separate tutorial mode. Steps tick as they're met.
   - Each step points at its target: highlight the building or the Q/C tool, and show an on-screen arrow or marker in the 3D view toward the site.
   - Steps in order: open the builder, place the workshop, draw the two routes, unpause, and see the first delivery.
   - The existing contract-1 target counts as completing it. Contracts 2–3 stay as they are.
3. **A one-screen intro on first load.**
   - Shown per world and per account, and dismissable. Saves are already keyed by account and scenario, so a "seen" flag can live there.
   - Content: the place and year in one line, the goal in one sentence ("Feed the crews and deliver dressed stone to the pyramid"), and the 4–5 controls that matter (move, Q build, C routes, E inspect, P pause).
   - Keep the history caveat one click away.
4. **Make the first minute readable from where the player stands.**
   - Spawn the player facing the gap where the workshop goes, not the middle of the yard.
   - Consider opening in the survey view (M) until the first workshop is placed, then dropping them in on foot.
5. **Check input devices.**
   - Students use Chromebooks, often touchscreen ones, and phones. I found no touch handling in `client/src/supply` or `client/src/ui`.
   - At minimum, show a clear "needs a keyboard and mouse" message on touch-only devices.
   - Better, add tap-to-select and on-screen build and route buttons. The toolbar already exposes the tools.
6. **The Create-your-own price.** A student opened the creator and left at the 500-credit price. Don't change pricing; that's the owner's call. Flag it in your report if the flow still dead-ends for school accounts.

Keep everything else: the evidence notes, the welfare mechanics, events, contracts 2–3, the discoveries and the art.

## Constraints

- **Release rule (hard).** Build every client release from city `main`, the combined app. Never build from the factory branch `historical-supply-chains` alone: a factory-only build on 2026-10-06 wiped every city from the site. Merge factory work into `main` first.
- **Art.** Factory worlds use the Lospec Miyazaki 16 palette with golden-hour light; see the owner's notes. Judge renders against the cozy references: no flat noon light, grey haze or burned-out skies. New UI should match the existing HUD styling (`factory-ui.css`, `supply.css`).
- **History.** Keep the caveats and the framing of coercion and colonial context. Don't present a layout as a surveyed reconstruction.
- **Mused pages.** Don't touch the homepage cover or menus. The Mused-side pages (`/factory/`, `/edu`) use Mused's own templates and design system, not app styling.
- **Credits.** Don't change prices or the ledger.
- **Shared worktree.** Other sessions work in this repo and in `~/Projects/mused/mused`. Stage explicit paths only. There are unrelated untracked files in the city repo (city covers, `featured/*-buildings.json`); leave them alone.

## Build, test and release

1. **Tests.**
   - Client: from `client/`, run `npm run typecheck` and `npm test`. That's vitest; the suite was 153 passing with 1 skip at release. Add tests in `engine.test.ts` for the new starter layouts and for checklist completion in each listed world.
   - Backend, only if you change it: `backend/cities/test_supply.py`.
2. **Try it like a new player.**
   - Run vite locally (see `docs/` and the city notes for the dev harness), or use headless Playwright with `channel: "chrome"` for a real GPU. Earlier sessions used `~/Projects/sphr/sphr-next-cues/node_modules`.
   - For each listed world (eic, giza, silk, qin), screenshot the intro, the first 60 seconds and the moment of the first delivery.
   - Fresh-account check: a new save shows the intro and the unfinished yard. An existing save loads unchanged; don't break old saves.
3. **Build.** From `client/`, with `client/.env.production.local` present: `VITE_SUPPLY_ART_REVISION=8479e07da3e9 npx vite build`. Use the current art revision if the art changed.
4. **Release.**
   - On mused23, make a new directory under `~/mused/mused/mused/static/city-releases/<date>-<name>`: `cp -al` the current release, rsync `client/dist` into it, and write `release.json`. Then switch the `static/city` symlink atomically.
   - The current release is `20261007-cities`.
   - Rollback is pointing the symlink back.
   - struct26 changes only if the backend changed; see `docs/factory-release.md`.
5. **Verify on production.** Sign in, then check:
   - `/factory/` lists four worlds;
   - Giza shows the intro and the unfinished yard;
   - the cities still load: `/city/` and Rome at `/city/cXNFjbGOE44r/rome/`;
   - `/edu`'s City Simulations and factory sections still have cards.

## Measurement (ask the owner before adding it if it's out of scope)

There is no game telemetry, so we can't tell whether the change works. The smallest useful addition is a few
events posted to the existing Mused or city backend:

- the world opened;
- the intro dismissed;
- each checklist step done;
- the first delivery;
- each contract completed;
- time in the game, as a heartbeat every 60 s while the tab is visible.

Store them per account and world. The owner wants to compare first-session completion and time in game before and after.
