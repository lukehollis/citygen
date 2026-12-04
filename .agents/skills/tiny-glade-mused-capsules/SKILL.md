---
name: tiny-glade-mused-capsules
description: >-
  Design, render, visually audit (160px squint test on light and dark surfaces), package, wire into Next.js 16 OpenGraph/icon metadata, and deploy high-CTR Roblox-inspired 16:9 capsules, 1:1 icons, lapidary titled OG lockups, and web-optimized lazy rollover GIF/WebP/MP4 loops for historical cities on mused.com. Use whenever creating or refreshing a city's thumbnail capsule, rollover animation, app icon, social share card, or mused.com library card cover.
---

# Mused Historical City Capsules, Icons & Rollover Deployment

Turn any *Tiny Glade* × Roblox R15 historical city into a front-page-grade `mused.com` thumbnail suite that maximizes **Click-Through Rate (CTR)** and **Qualified Play-Through Rate (QPTR)** — grounded 100% in the real game's characters, gear, and architecture rather than washed-out map aerials or generic off-brand AI scenes.

## Companion Script & Visual Deliverables

- **[scripts/build_capsule_suite.py](./scripts/build_capsule_suite.py):** Reusable `uv run --with pillow --with imageio-ffmpeg` CLI tool that crops exact `16:9` / `1.905:1` / `1:1` deliverables (`1920×1080` PNG, `1600×900` JPG, `800×450` Mused card JPG, `1200×630` OG JPG, `1024`/`512`/`192`/`180` icons + multi-size `favicon.ico`), encodes lean 2-pass `ffmpeg` crossfade rollover GIFs (`<= 1.7 MB` at `640×360`), animated WebPs (`~550 KB`), and Ken Burns MP4 hover loops (`~415 KB`), and builds the `160px` light/dark squint-test contact sheet.

---

## 1. Proven Roblox High-CTR × QPTR Capsule Formula (Adapted for Mused)

Wide architectural aerials fail the `150px` squint test on card grids (turning into muted beige static). Top-converting Roblox capsules (*BedWars*, *Arcane Odyssey*, *Brookhaven*, *Adopt Me*, *Rivals*, *Guts & Blackpowder*, *99 Nights in the Forest*, *Fisch*) win clicks through five strict visual rules — adapted to preserve Mused's scholarly authenticity:

1. **Single Oversized Hero Focal Point (`65–70%` Frame Height):** Push one unmistakable period R15 hero character forward on a **24–28mm low-angle wide lens** (subtle `4–6°` tilt) on the rule-of-thirds line, mid-action (charging stride, raised weapon catching a star-glint, lantern held aloft, or mid-parry clash). Never use static standing poses or distant tiny crowds.
2. **True 3D CGI Volumetric Lighting + Blazing Rim Light (Zero 2D Ink Outlines):** Match genuine Blender/Three.js 3D beveled geometry, brushed specular metal/bronze, soft contact AO, volumetric sunbeams, and a **warm golden rim-light halo** carving the hero's silhouette away from a cooler sky or deep twilight shadow. Reject any 2D comic-outlined or glossy toy-plastic draft immediately.
3. **Strict 3-Layer Depth Without Clutter:**
   - *Foreground (`10–15%`):* Grounded cobbles, drifting leaves/embers, kicking sand, or sparks for lens depth — never giant blurry dark cloth blobs blocking corners.
   - *Midground (`55–65%`):* Hero + at most 1–2 readable secondary silhouettes (e.g., welcoming historical statesman/citizen or sparring opponent) for instant "living world" social proof.
   - *Background (`25–30%`, lower contrast):* One unmistakable, **historically intact for the depicted era** landmark (e.g., intact 4-tier AD 120 Colosseum, never the modern ruined wall!) + cohesive civic skyline under a vivid cerulean or deep cobalt-indigo sky.
4. **No Text on Card Thumbnails; Chiseled Lapidary Lockup Only on Social OG / Dedicated Titled Variant:** Keep the primary `mused.com` card thumbnail (`rome.jpg`) **100% text-free** so site card titles never collide with baked text. Put carved period serif lettering (e.g. `ROMA` + delicate `S·P·Q·R` laurel crest) only on the `1200×630` OpenGraph/Twitter card and dedicated titled master, placed in clean open sky well inside the `75% × 70%` safe zone.
5. **Dedicated `1:1` Square Icon Composition (Never Crop 16:9):** Render a bespoke tight waist/chest-up hero portrait (`1024×1024`) with face, headwear crest, weapon glint, shield, and iconic landmark silhouette packed inside the center `82%` rounded-square/squircle mask so it reads crisply down to `64px` and `32px`.

---

## 2. Mandatory Multi-Round Reference & Squint-Test Workflow

Never ship Round-1 renders unchecked. Always run this exact 4-stage loop:

1. **Stage Clean Real-Game Reference Plates:** Crop sharp close-ups from actual game renders (`scratch/wardrobe-review/*/11-kits-fighting.png`, live character screenshots, and HUD-free city art-review shots like `320-forum-low.jpg`, `320-colosseum.jpg`, `320-subura-dusk.jpg`) and pass them directly into `image-generator` so every helmet rivet, shield heraldry, tunic stripe, window lattice, and roof tile matches the playable build (zero QPTR mismatch).
2. **Generate 3 Distinct A/B Archetypes in Parallel:**
   - **Variant A (Flagship Daylight Hero):** Hero in bustling landmark square + welcoming historical figure + intact monument under sunlit cerulean sky (broadest QPTR appeal — primary `mused.com` cover).
   - **Variant B (High-Action Clash):** Dynamic diagonal/triangle combat or spectacle inside an iconic arena/monument with sparks/dust/sunbeams (peak action CTR).
   - **Variant C (Twilight Warm-vs-Cool Discovery):** Blazing warm torch/brazier/window glow against deep cobalt-indigo dusk sky (maximum luminance pop on both light and dark pages).
3. **Run the `160px` Mobile Squint Test + Historical Defect Audit:** Inspect every render at full size AND on a side-by-side contact sheet at `360px` card width and `160px` mobile width over BOTH light (`#f7f5f0`) and dark (`#141210`) backgrounds. Fix every P0/P1 flaw via targeted edit passes before exporting:
   - *P0 Blockers:* Modern ruined monument silhouette in an ancient-zenith scene; misspelled lockup text; distorted faces/limbs; engine/trademark jargon in copy/alt text.
   - *P1 Polish:* 2D comic outlines instead of true 3D CGI depth; undersized hero (`< 55%` frame height); distracting upper-corner cloth/shield artifacts; misplaced personal heraldry repeated on stadium banners.
4. **Export Exact-Aspect Web Assets & Rollover Sequence:** Run `scripts/build_capsule_suite.py` via `~/.local/bin/uv run --with pillow --with imageio-ffmpeg`.

---

## 3. Web-Optimized Rollover GIF, WebP & MP4 Recipe

**Hard Anti-Pattern:** Never export a 60–90 frame continuous Ken Burns zoom as a `.gif` — changing 100% of pixels every frame breaks LZW inter-frame compression and explodes a `640×360` GIF to `11–21 MB`.

Instead, separate the format strategies cleanly:
- **Rollover `.gif` & `.webp` (`640×360` primary web target, `800×450` HD option):** Use **12 variable-duration frames** (`1` crisp static hold frame at `1400 ms` per capsule + `3` smoothstep crossfade frames at `80 ms` between capsules = `4.92 s` seamless loop). Encode GIF via `ffmpeg` concat demuxer + 2-pass `palettegen=max_colors=160:stats_mode=full` + `paletteuse=dither=bayer:bayer_scale=3:diff_mode=rectangle`. Result: **`~1.6 MB` GIF** and **`~550 KB` animated WebP** with crisp holds and smooth dissolves.
- **Hover `.mp4` (`416 KB` at `640×360` / `569 KB` at `800×450`):** Reserve continuous smooth Ken Burns push-in (`1.00× → 1.045×` ease toward per-slide focal point at `12–15 fps`) for H.264 `yuv420p` `+faststart` MP4 where inter-frame motion vectors compress cheaply.

---

## 4. `mused.com` Card Integration & Next.js 16 Metadata Wiring

### A. `mused.com` Website Rollover Contract (`mused23`)
- Static featured city covers live at `/home/lrh/mused/mused/mused/static/city/featured/covers/<slug>.jpg` (`800×450` progressive JPEG, `~100–130 KB`), automatically cache-busted by `os.path.getmtime()` in `mused/app/lib/city_assets.py`.
- Optional rollover GIFs live beside them as `<slug>-rollover.gif` (`640×360`, `<= 1.7 MB`). `get_city_simulations()` attaches `cover_hover` only when `<slug>-rollover.gif` exists.
- In `cities.twig`, `partials/city-library.twig`, and `partials/library-games.twig`, include `partials/city-hover-script.twig` and render the overlay `<img>` with inline positioning styles (`style="position:absolute;inset:0;width:100%;height:100%;object-fit:cover;opacity:0;pointer-events:none;transition:opacity 260ms ease;"`) so **no Tailwind CSS rebuild is required**.
- **Lazy-load strictly on first hover/focus**, gated by `(hover: hover)` and `prefers-reduced-motion: reduce`, adding zero bytes to mobile or initial page load.
- Verify with `manage.py test app.tests.test_library_simulations app.tests.test_library_games app.tests.test_library_pages --settings=config.settings_factory_tests` before pushing to `origin/main` and pulling `--ff-only` on `mused23` + `sudo systemctl restart gunicorn`.

### B. `citygen` Next.js 16 OpenGraph, Twitter & Icon Wiring (`struct26`)
- Store web-served capsule assets in `public/capsules/` and archival masters in `docs/capsules/`.
- In `src/app/layout.tsx` and `src/app/<city>/page.tsx`, set `metadataBase: new URL(SITE_ORIGIN)` (`https://mused.com`) and prefix every relative image/icon path through `withBasePath("/capsules/...")` from `src/lib/appBasePath.ts`.
- **Zero internal engine or external platform brand terms in `<head>`:** Keep `<title>`, `description`, and `og:image:alt` 100% historically grounded — never include `"Tiny Glade"`, `"Blender"`, or `"Roblox"` in player-facing metadata.

---

## 5. Atomic `struct26` Standalone Deploy Gate (Never Ship a Blank `basePath` 404)

In shared workspaces where another session may run plain `next build` without env vars, building and tarring in separate turns can silently package a `basePath: ""` standalone bundle that serves `404` under `/city/<id>/<slug>/`.

Always build, assert, and tar **atomically in one shell command**:

1. `rm -rf .next/standalone`
2. `NEXT_PUBLIC_ROOT_WORLD=<city> NEXT_PUBLIC_BASE_PATH=/city/<id>/<slug> pnpm exec next build --webpack`
3. **Hard pre-tar assertions:** Verify `.next/standalone/.next/required-server-files.json` has `config.basePath === "/city/<id>/<slug>"`, `.next/standalone/.next/server/app/index.html` contains the expected full `https://mused.com/city/<id>/<slug>/capsules/<city>-og-1200x630.jpg`, and contains zero banned internal/external brand terms.
4. Package with `COPYFILE_DISABLE=1 tar --no-xattrs -czf ...` (eliminating macOS `LIBARCHIVE.xattr` noise), stage `.next/standalone` + `.next/static` into `/opt/citygen-<city>/releases/<ts>` and `public/capsules/` into `/opt/citygen-<city>/shared/public/capsules/`, symlink `data` & `public`, `chown -R struct:struct`, atomically flip `/opt/citygen-<city>/current`, restart `citygen-<city>.service`, and **immediately curl both localhost (`127.0.0.1:3050`) and public `https://mused.com/...`** confirming `HTTP 200` on the page HTML, `og:image`, icons, `rome.jpg`, and `rome-rollover.gif`.
