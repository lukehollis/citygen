# Mused City: client and backend contract

mused.com/city is the City Simulator: a person names a city and a moment ("Rome, 100 CE"), an agent
researches it and writes a **city plan** through time, and the browser generates the plan into a detailed
low-poly or voxel city with people walking its streets. This repo is separate from the map simulator.

## Paths

| Where | Production | Local dev |
|---|---|---|
| Page | `https://mused.com/city/` is Mused's own cities page (`cities.twig`, in Mused's design: featured cities, the community's, and a For Schools band), not this app. This app is `/city/new/` (a new city, the builder) and `/city/<id>/<slug>/` (a city; `/city/<id>/` redirects to it); `/city/gallery/` goes to `/city/`. A Mused view (`views_credits.city_page`) renders `city.twig` with this repo's built client (`client/dist` copied to Mused's `static/city/`; its Vite manifest is `static/city/.vite/manifest.json`, read by `app/lib/city_assets.py`). Every page needs a signed-in Mused account | `http://localhost:3020/city/new/` (Vite; `/city/` opens the builder in dev) |
| REST | `/city/api/...` → nginx on mused23 strips `/city`, proxies to struct26 `/api/...` | Vite proxies `/city/api/` → `127.0.0.1:8075/api/` |
| Websocket | `/city/ws/city/?token=<api token>` → struct26 `/ws/city/` | Vite proxies `/city/ws/` → `127.0.0.1:8075/ws/` |
| Media | `/city/media/...` → nginx serves `MEDIA_ROOT` itself (below) | Vite proxies `/city/media/` → `127.0.0.1:8075/media/` (`cities.media.serve`) |
| Static data | `/static/city/featured/<slug>-buildings.json` etc.: files in `client/public/`, served by Mused with the build | Vite serves `client/public/` at `/`, and rewrites `/static/city/` to it |
| Admin | `/city/api/admin/` (Django admin, staff only: hide and feature cities, read reports, mark staff accounts) | `http://localhost:3020/city/api/admin/` |
| Mused session | `/m-api/map-session/` (Mused, same origin) | Vite proxies to the backend's DEBUG-only `/api/auth/dev-mused-session/` |

`?year=<n>` on a city's page opens it in that year; the page keeps the year shown in the URL (replaceState).
`/city/new/?prompt=<text>` starts that prompt once the person is signed in (the old `/city/?prompt=` redirects there).

### Citygen adapter

Citygen keeps the same session, city-detail, and resident-talk contracts through `src/worlds/cities/api/musedClient.ts` and the restricted Next route `src/app/api/mused/route.ts`. Set `MUSED_ORIGIN` when the account service is not `https://mused.com`; `MUSED_CITY_API_BASE` can override the derived `<origin>/city/api` URL. The route accepts only session exchange, token exchange, a validated city detail read, and resident talk. It forwards cookies or the API token to the appropriate upstream request and never writes them to source or logs. Local procedural Rome remains available signed out; an upstream city detail read and resident talk require Mused sign-in. The proxy's signed-out session and upstream 401 JSON response can be checked without spending a talk credit.

### Media (nginx)

Thumbnails and uploads live under the backend's `MEDIA_ROOT` (`backend/media/`, gitignored) as
`thumbnails/<city>-<key>.jpg` and `uploads/<city>/<key>.<ext>`; the backend only ever stores `.jpg`, `.png`,
`.webp`, `.pdf` and `.txt` (text data of every kind is stored as UTF-8 under a `.txt` name). In production
nginx on mused23 serves them with the same rules `cities/media.py` applies in dev:

```nginx
location /city/media/ {
    alias /home/<user>/city/backend/media/;    # MEDIA_ROOT on struct26 (or an rsync mirror)
    types { image/jpeg jpg; image/png png; image/webp webp; application/pdf pdf; text/plain txt; }
    default_type application/octet-stream;
    add_header X-Content-Type-Options nosniff always;
    add_header Cache-Control "public, max-age=86400" always;
    location ~* \.(jpg|png|webp)$ { add_header Content-Security-Policy "default-src 'none'; img-src 'self' data:; sandbox" always; }
    location ~* \.txt$ { add_header Content-Disposition attachment always; }
    autoindex off;
}
```

Nothing under `/city/media/` is ever HTML or SVG; only images and PDFs are shown inline, everything else downloads.
(If the backend and nginx are on different machines, proxy `/city/media/` to the backend's `/media/` instead.)

## Sign-in

The city uses mused.com accounts and has no login of its own (same scheme as the map simulator).

1. The client `GET /m-api/map-session/` (same origin, credentials) → `{"user": {...} | null, "token": "<signed>" | null}`.
   Mused signs the token with `MAP_AUTH_SECRET` (`django.core.signing`, the map's salt, 5 minute max age).
2. The client `POST /city/api/auth/mused/` `{"token": ...}` → `{"token": "<api token>", "user": {"id", "name", "email", "can_build",
   "verified", "email_verified", "creator", "plan", "credits", "free_left", "is_staff"}}`. `can_build` is true for a verified (email or
   phone) creator account: any Mused plan, or staff. Build emails go only to a verified address (`email_verified`), so
   the page promises one only then. Mused's claims carry `plan`, `creator`, `credits` (with the
   school's pool) and `free_left`, kept on the Account as of the last sign-in or charge.
3. The client keeps the api token in `localStorage['city_token']` and sends `Authorization: Token <t>` on REST calls
   and `?token=<t>` on the websocket.

Nothing is shown signed out: every city, the gallery, uploads and the socket need a token, and the pages send
signed-out visitors to Mused's sign-in (`/login/?redirect_to=...`), which comes back. Signed in, anyone can open
public and unlisted cities read-only with a "Build your own" call to action.

### Credits (`cities/credits.py`)

Mused keeps the balance (the mused repo's `app/lib/credits.py`; `/plans/` lists the plans). A new city is 500
credits and a change 50, charged when the build starts (`build:<city>:<message>`) and refunded if it fails before
the plan changes; the agent is told to finish once a build's OpenRouter cost passes its cap ($2.50 for a new city,
$0.25 for a change) and stopped a few steps later. A message to a resident is 1 credit, from the free daily
messages first. The backend calls Mused server to server at `MUSED_INTERNAL_URL` (`POST /m-api/credits/spend/`
and `/refund/`, signed with `CREDITS_API_SECRET`: `X-Mused-Signature: t=<unix>,v1=<hex HMAC-SHA256 of "<t>.<body>">`).
Without `MUSED_INTERNAL_URL`, in DEBUG only, a stand-in keeps the balance on the Account.

### Accounts

- `Account.is_staff` (set in the Django admin; Mused's sign-in doesn't say who is staff): sees hidden cities,
  can set any city's thumbnail.
- The featured cities belong to one system account, **"Mused"** (`Account.system()`, `mused_user_id = -1`).
  Mused's user ids are positive, so it can never be a real person's; `auth.py` never signs it in and its API
  token never resolves to an account. Its cities show "Mused" as the builder.

## Cities: visibility, the gallery, moderation

- `visibility`: `public` (default: anyone can open it, and it can be in the gallery) · `unlisted` (anyone with
  the link; never in the gallery) · `private` (only its owner). `in_gallery` (default true) is the owner's choice
  to list a public, finished city in the community gallery.
- `featured` + `featured_rank` (staff; `manage.py load_featured` sets them for the featured plans), `hidden`
  (staff moderation: out of the gallery, and 404 for everyone but the owner and staff), `view_count`, `slug`
  (from the title, fixed for featured cities), `thumbnail`.
- Everyone who can see a city can read it (REST) and follow it (websocket). Only its **owner** builds on it,
  prompts, renames, uploads, changes visibility, and deletes. Other people's names are published as
  "First L." (`Account.display_name`), never in full.
- Reports: anyone signed in can report a city they can see; Mused hears by email (`cities/notify.py`,
  Postmark; without `POSTMARK_SERVER_TOKEN` the email is only logged, so dev and tests never send). The email's
  Hide it / Keep it buttons are signed links (`cities/moderation.py`: an HMAC over the city, the action, the
  email's issue time and an expiry, 30 days) that open a confirmation page; confirming hides (or un-hides) the city
  and resolves its open reports filed up to that email (later ones stay open for their own). The done page's undo
  link keeps the original expiry. No sign-in needed. The admin can do the same.
- Build emails (`cities/tasks.py`, from luke@mused.com): a new city, or a change that ran over two minutes, is
  emailed to a verified owner when it's ready, or when the build fails (with a link back to try again, and the
  credits it took if they were given back).

### Featured cities (`manage.py load_featured`)

`fixtures/featured/<slug>.json` (see `docs/research-guide.md`) → a City owned by the system account, id
`featured_city_id(slug)` (stable across databases), slug `<slug>`, public, in the gallery, featured in
`FEATURED_ORDER` rank, status done. Loading fills in `terrain` (the agent's 44×44 grid, `cities/elevation.py`),
`far_terrain` (`{size_m: 50000, n: 48, heights}`, row 0 north, from `OPENTOPO_FAR_DATASET` or the main
dataset) and, when the plan has `osm_from`, `osm_buildings`: today's OpenStreetMap footprints within the radius
+10%, written to `client/public/featured/<slug>-buildings.json` as
`{"buildings": [[height_m_or_0, levels_or_0, lat, lng, lat, lng, …], …]}` (6-decimal coordinates, ≤12 points
each) and referenced as `{"url": "/static/city/featured/<slug>-buildings.json", "count": n}`. Overpass results are
cached under `backend/.cache/` and a failed fetch never stops the plan loading. Commit the buildings file with the
plan. Thumbnails for featured cities: staff open the city and use "Update picture" (`POST .../thumbnail/`).

## REST

Everything is under `/api/`; errors are `{"error": "<text>"}` with the status.

- `GET /api/me` → `{"user": {...}}` or 401
- `GET /api/cities/` → `{"cities": [{"id", "slug", "title", "name", "year", "culture", "status", "visibility", "in_gallery", "thumbnail", "updated_at"}]}` (the caller's, newest first)
- `POST /api/cities/` → an empty city for files attached before the first prompt (201; 200 with the same one
  again while it's empty); the prompt with its `city_id` then builds it
- `GET /api/cities/<id>/` → `{"id", "slug", "path", "title", "plan", "status", "summary", "is_owner", "can_edit",
  "visibility", "in_gallery", "featured", "view_count", "thumbnail", "owner": {"name"},
  "messages": [{"sender": "user"|"agent", "text", "created_at", "uploads"?: [{"id", "name", "kind"}]}],
  "uploads": [upload…], "created_at", "updated_at", "hidden"? (owner and staff)}`
  (anyone for public and unlisted cities; 404 for private or hidden ones unless owner/staff)
- `PATCH /api/cities/<id>/` `{"title"?, "visibility"?, "in_gallery"?}` (owner) → the detail ·
  `DELETE /api/cities/<id>/` (owner, soft delete)
- `POST /api/cities/<id>/view/` → `{"counted": bool}`: the page calls it once when it opens a city (owners,
  bots and the same address within 30 minutes don't count)
- `POST /api/cities/<id>/thumbnail/` `{"image": "data:image/jpeg;base64,..."}` (owner or staff) → `{"thumbnail": url}`:
  the page's current view, kept as an ~800 px JPEG
- `POST /api/cities/<id>/report/` `{"reason": "inappropriate"|"personal"|"copyright"|"inaccurate"|"other", "note"?}` (signed in,
  not the owner) → 201 (200 when it updates the reporter's open report); 429 after 20 reports in a day
- `GET|POST /api/cities/<id>/moderate/hide|keep/?issued=<unix>&expires=<unix>&sig=<hmac>` (the report email's links, no sign-in):
  GET is a confirmation page, POST does it; 403 for a link that was changed, 410 once it has expired
- `POST /api/cities/<id>/talk/` `{"persona": {...}, "messages": [{"role": "user"|"assistant", "text"}]}` → `{"reply"}`:
  talk to one of the city's people (`cities/talk.py`). Anyone who can see the city, signed in: signed out is
  401 `{"error", "code": "auth_required"}`; each reply is a credit (the reply carries `credits` and `free_left`),
  402 `{"error", "code": "no_credits", "plans_url"}` without one; 429 over 20 messages a minute or 150 a day per
  account; 502 when the model fails (the credit goes back). The persona is what the engine made up for that resident: `name, age, sex, occupation,
  social_class, home, workplace, family, activity_now, carrying?, year, era_name, culture, city_name,
  nearby: [landmark names], recent_events: [{year, title}], facts: [short strings]`. The reply is in character,
  short, grounded in the facts and in what is known of daily life then, age-appropriate, in the student's
  language; each resident is imagined but typical, and the page says so.
- `GET /api/gallery/?featured=1|0&sort=recent|popular&q=&page=` (signed in, cached privately a minute) →
  `{"cities": [{"id", "slug", "path", "title", "name", "summary", "era_span": {"start", "end", "default"} | null,
  "thumbnail", "owner", "view_count", "featured", "updated_at", "cover", "about"}], "page", "total", "has_more"}`:
  public, non-hidden, in-gallery, finished cities, 24 a page. `featured=1` is the featured row in rank order, plus
  `"in_progress": [{"id", "slug", "name", "about", "cover", "cover_caption", "rank"}]`, the featured cities in
  `FEATURED_ORDER` not built yet (`cities/featured_cards.py`; a featured city's `cover` is its Commons painting until
  it has a thumbnail). `featured=0` is the community's; neither, both. `q` searches titles, summaries, names and
  descriptions. Mused's cities page reads it. A featured city's page before it's built is 404
  `{"error", "code": "in_progress", "city"}`.

### Activity (`cities/activity.py`, see `docs/city-tours.md`)

- `POST /api/activity/` `{"session", "game": "city"|"factory", "subject": <city id> | "new", "events": [{"name", "t", "props"}]}`
  (signed in) → 202 `{"kept": n}`: what a page did, in batches of up to 100; props are scalars (text cut at 200
  characters); 6,000 events an account a day, the rest dropped quietly
- `GET /api/activity/state/?game=city&subject=<id>` (signed in) → `{"tour": null|"started"|"left"|"done", "step", "visits"}`:
  where the account got to in that city's guided tour
- `POST /api/activity/summary/` `{"since", "until", "game"}` signed `X-Mused-Signature` with `CREDITS_API_SECRET` (Mused's
  daily report) → the report for that window (sessions, minutes, the tour's funnel, what people tried, per city)

### Uploads (historical records)

A city's builder attaches files for the agent to read as evidence: images (`jpg`, `png`, `webp`), `pdf`, and text
data (`txt`, `csv`, `json`, `geojson`, `kml`); 20 MB each, 12 per city. Every file is checked by extension,
declared MIME type and magic bytes; images are re-encoded with Pillow (metadata stripped, ≤4096 px); text is
re-stored as UTF-8 `.txt`; HTML and SVG are never stored or served. Stored names are random.

- `POST /api/cities/<id>/uploads/` multipart field `file` (owner) → 201 `{"id", "name", "kind": "image"|"pdf"|"text",
  "format", "size", "url", "width"?, "height"?, "pages"?, "created_at"}` (200 + `"duplicate": true` for a file the
  city already has); 400 refused, 413 too big
- `GET /api/cities/<id>/uploads/` → `{"uploads": [...]}` (anyone who can see the city)
- `DELETE /api/cities/<id>/uploads/<upload_id>/` (owner; 409 while the agent is building): removes the file and
  takes it out of the plan's `sources` and `base_maps`

A prompt names the uploads it's about (`"uploads": [ids]`, below); the agent is told about every file of the city,
reads them with `read_upload` (images are shown to the model; PDFs come as text, with the first pages as images
when the text is thin; data files summarized), can drape an uploaded map under the city with
`set_upload_base_map` (`base_maps[]` entry with `image` and `bounds: [[south, west], [north, east]]`), and records
each file it read as a source of kind `upload` (`id: "upload-<id>"`), which the city view lists under
"Uploaded by the builder".

## Websocket `/ws/city/?token=...`

Without a token the socket can do nothing: it follows no city, and a `prompt` gets `auth_required`.

Client → server:
- `{"type": "prompt", "city_id": "<id>" | null, "text": "...", "uploads"?: [upload ids]}`: start a build (null makes a new city)
- `{"type": "subscribe", "city_id": "<id>"}`: follow a city (rejoins a running build after a reload)
- `{"type": "capture_result", "request_id", "image": "data:image/jpeg;base64,..." | null, "error": null | "..."}`

Server → client:
- `{"type": "auth_required"}` · `{"type": "verify_required"}` (no verified email or phone) ·
  `{"type": "plan_required", "plans_url"}` (no Mused plan: the builder is for creator accounts)
- `{"type": "credits_required", "city_id", "needed", "credits", "plans_url"}`: not enough credits; nothing was made
  or charged · `{"type": "build_refused", "city_id", "message"}`: credits couldn't be checked
- `{"type": "credits", "credits", "free_left"}`: what the account has after the build's charge
- `{"type": "city_created", "city_id"}`: the client navigates to the city's page
- `{"type": "status", "city_id", "state": "building" | "done" | "error", "message"}`
- `{"type": "worklog", "city_id", "text"}`: what the agent is doing, a phrase at a time
- `{"type": "plan", "city_id", "plan": {...}, "step": "<tool name>"}`: the whole plan after each change
- `{"type": "chat", "city_id", "text"}`: the agent's final summary
- `{"type": "capture", "city_id", "request_id", "camera": {"lat", "lng", "distance", "heading", "pitch"}, "hour": number | null, "year"?: number}`:
  the agent wants to see the city (or, when a build finishes, the thumbnail wants an overview); the owner's open
  page shows that year, renders that view and answers with `capture_result`
- `{"type": "thumbnail", "city_id", "url"}`: the city has a new thumbnail (everyone following it)
- `{"type": "emailed", "email"}`: the finished city was emailed (owner only)

## The city plan

`client/src/city/types.ts` is the schema. Coordinates are `[latitude, longitude]`, sizes in meters, years
negative for BCE, `rotation_deg` the compass bearing a building faces (`docs/research-guide.md`). The backend's
tools validate against the same enums (cultures, landmark types, district uses, roles); keep them in sync
(`cities/agent/schema.py`, checked by `test_schema.py`). The agent writes a `timeline` for every city (eras with
culture, countryside, trees and palette; population estimates; dated events) and dates every feature; its
`finish` is refused until the eras tile the span, the population and events are there, every era has enough
landmarks for a place that size, and `scripts/validate_plan.py`'s `check()` passes.
