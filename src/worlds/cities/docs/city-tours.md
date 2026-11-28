# Guided tours and analytics in the cities

Every city opens with one of its own people offering to show the visitor around. A featured city's guide is written
for it; any other city gets a guide drawn from its plan. The tour flies the camera from stop to stop, the guide stands
in the street there, says a few lines, and asks the visitor to try one thing the simulator does. Everything a visitor
does in a city is logged for staff (Activity), so we can see whether the tour works and how the cities are used.

## The tour

| What | Where |
|---|---|
| Tour data, one file per featured city | `client/src/city/tour/tours/<slug>.json` (`CityTour` in `tour/types.ts`) |
| Loading, and the tour made from any plan | `tour/index.ts` (`loadTour`, `genericTour`) |
| The guide's words (welcome card, stop box, farewell, chip) | `tour/GuidePanel.tsx` |
| The guide as a figure in the world, and their portrait | `tour/figure.tsx` (crowd characters, one instance; the portrait is drawn once off screen) |
| The tour's state, camera flights, where the guide stands, task detection | `CityView.tsx` (search "the guided tour") |

How it runs:

- **Offered** once the city stands. A first visit gets the welcome card; a visit after leaving part way gets "carry on";
  an account that finished or declined gets only the "Tour with <guide>" chip and the G key. Where the account got to
  comes from `GET /api/activity/state/` (so it follows the student between Chromebooks) and from localStorage.
  `?tour=1` forces the welcome, `?tour=0` turns it off.
- **Stops.** Each stop names a landmark (standing in the guide's year) or a point in the city's meters. The camera flies
  there (an arc for long hops). A landmark stop frames the landmark and puts the guide on the street in front of it. A
  stop among the people (`talk`, `meet`, `walk`) puts the guide in the named square, or at a point in a quarter on the
  liveliest street with open ground, and picks the lowest camera that can see the guide's head past every roof, along
  the street if it can. A walk starts a few steps from the guide with them in sight at eye height.
- **Overviews** are capped at 1.6 km and look steeply down: chunks farther than ~850 m plus half the camera's height
  are drawn in their far form, which has no houses.
- **Tasks** tick off from what the visitor actually does (opening a landmark, a talk panel, walking, the goods panel,
  the old map, moving 15+ years in time). "Show me" does it for them. The hotbar or toolbar button the task needs pulses.
- **The sun holds** at late afternoon while the guide talks (a day otherwise passes in eight minutes) and the clock
  carries on as it was after the tour.
- **Talking to the guide** (their name tag, or the farewell's button) goes through the residents' talk endpoint with
  `ref: "guide"`, so the guide is one civs character per city (`city:<id>:guide:<name>`) who remembers the student.
  `guide.voice` goes first in their facts so the chat keeps their way of talking.

### Writing a guide

Copy an existing tour. Keep `year` = the plan's `timeline.default`, landmark ids from landmarks standing that year,
`character` from `public/characters/index.json` in the era's character set. Seven stops in this order works: overview
(`look`), the great landmark (`open_landmark`), the people (`talk`), a walk (`walk`), supplies (`goods`), a later event
(`time` with `to`), and the old map or sources, where the guide says once that they are imagined.

The words must sound like that one person talking: no colons, semicolons or dashes, no stock phrases, no keys (the
game writes the instruction under their words), short paragraphs, about 600 to 750 words a tour. The tests in
`tour/tour.test.ts` check the structure. Then look at every stop in the running game: the checker used for the first
eleven took, per stop, the full screen, the world with the interface hidden, a crop around the guide and the screen
after the task (headless Chrome with a real GPU, `window.__tour` and `window.__cityScene` in dev).

## Analytics (Activity)

The client posts what happens (`client/src/api/analytics.ts`, `cityActivity`) to `POST /api/activity/` in batches every
15 s and when the tab hides or closes (fetch with `keepalive`, token in the header). One session per page load per
city. Nothing typed is sent: names of things, choices and counts. Backend in `backend/cities/activity.py`, model
`Activity` (account, session, game `city|factory`, subject = city id or `new`, name, props, elapsed seconds).

Events: `open` (featured, slug, year, touch, viewport, referrer), `ready` (ms to first city, era, buildings), `error`,
`heartbeat` / `leave` (active seconds: tab visible and input in the last 90 s), `first_look`, `select` (kind, landmark
name, role, trade, good), `follow`, `talk_open` / `talk_send` / `talk_reply` / `talk_error` / `life_open` (who:
resident or guide, message count and length), `walk` (on, seconds), `panel` (goods, landmarks, sources), `landmark_pick`,
`source_click`, `old_map`, `year` (from, to, via slider, event, play, tour, show_me), `history_play`, `event_jump`,
`day`, `day_speed`, `hour`, `photo`, `hud`, `explore_check`, and the tour's `tour_offer`, `tour_start`, `tour_resume`,
`tour_step`, `tour_task`, `tour_show_me`, `tour_skip_task`, `tour_exit`, `tour_decline`, `tour_complete`. The builder
page logs `prompt`, `city_created`, `build_your_own`, `chat`.

Reading it:

- **Admin.** `https://mused.com/city/api/admin/cities/activity/` (every event) and its **Report** button
  (`.../activity/report/?days=7`): sessions, accounts, median active minutes, the tour funnel stop by stop, what people
  tried, per city. Staff accounts are left out unless asked.
- **Command.** `manage.py activity_report --days 7 [--game factory] [--staff] [--json]` on struct26.
- **Discord.** Mused's daily report asks `POST /api/activity/summary/` (signed with `CREDITS_API_SECRET`, like the credits
  calls) for the Eastern day and adds a City simulations field.
- Limits: 100 events a batch, 6,000 an account a day; props are scalars, text cut at 200 characters.
