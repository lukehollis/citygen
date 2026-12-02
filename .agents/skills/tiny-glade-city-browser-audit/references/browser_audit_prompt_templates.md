# Browser Audit Prompt Templates & Defect Report Schema

Ready-to-use prompt templates for launching parallel `flash` browser subagents (`invoke_subagent` with `TypeName: "browser"`, `Model: "flash"`) against a running Next.js production server (`http://localhost:3000/<slug>`).

---

## 1. Sharded Browser Subagent Prompt Template

Instantiate **3–4 parallel subagents** (one per era cohort), substituting `<CITY_URL>`, `<ERA_NAME>`, `<YEAR>`, `<HOUR>`, `<PRESETS>`, `<ATLAS_POINTS>`, and `<ERA_FORBIDDEN_ANACHRONISMS>`:

```markdown
Audit the live 3D city at `<CITY_URL>?year=<YEAR>&hour=<HOUR>&labels=1` for era **<ERA_NAME> (<YEAR>)**.

Wait until `window.__tgReview?.ready === true` and confirm 0 console errors and 0 failed network requests (verify `/api/<slug>/world`, `era.meta.json`, `era.bin`, and streamed `chunks/*.bin` all return HTTP 200).

Inspect these exact camera stations and capture visual observations for each:
1. **Overview & Horizon**: Call `window.__tgReview.view('aerial')`, wait 1.5s, inspect; then `window.__tgReview.view('horizon')`, wait 1.5s, inspect. Check for ghost holes, fortification silhouettes, organic countryside (no wireframe field boxes or barcode crop strips), and clean horizon transitions.
2. **District & Park Close-Ups**: Visit presets `<PRESETS>` via `window.__tgReview.view(...)`. Check contiguous walls, weathered plaster, zero trees poking through roofs, organic park/lake edges (no square tree stamps), and zero commercial stalls/crates inside protected parks.
3. **Click-Anywhere Street & Park Inspector**: Call `window.__tgReview.selectAtlasPoint(x, z)` at `<ATLAS_POINTS>`. Read the displayed zone title, street name, and story text; verify zero anachronisms (`<ERA_FORBIDDEN_ANACHRONISMS>`).
4. **Building Story & Floor-by-Floor Cutaway**: Call `window.__tgReview.selectLotAt(x, z)` in an active built district, read the building title, canonical story, keeper/trade, and room directory; then call `window.__tgReview.openInterior(lotIdx, 0)` (and floor `1` if multi-storey). Check plain-language Room Role Pills, trade/room synchronization, non-repetitive room vignettes, and clean cutaway geometry, then `window.__tgReview.closeInterior()`.
5. **Floating Labels & Metrics**: Confirm `<= 22` visible labels, no overlap with top HUD chrome, no exact-name duplicate labels, and report `window.__tgReview.renderInfo()` plus exact console/network error counts.

Return a concise structured defect list grouped by severity (P0 / P1 / P2) with exact coordinates/presets and quoted text for any narrative or label bug.
```

---

## 2. Recommended 4-Shard Matrix (Reference: Urbs Aeterna `/rome`)

| Shard | Era & Year | Key Presets | Era-Specific Assertions |
|---|---|---|---|
| **Shard A** | Iron Age Villages (`-700`, hour `10.5`) | `aerial`, `horizon`, `forum`, `subura` | Lush meadow hillside bases (no brown mud slab), natural Forum marsh ponds, wattle-and-daub huts, `Family Hearth Room` cutaway, **zero** "striped shop awnings" / "basalt avenues" / "Domus" / "Insula" copy |
| **Shard B** | Middle/Late Republic (`-146`, hour `14.0`) | `aerial`, `forum`, `emporium`, `trastevere` | Servian Wall & gates intact, growing Emporium river quay (jetties `<= 20%` river width), contiguous Republican blocks, active craft guild streets |
| **Shard C** | Constantinian Peak (`320`, hour `16.8`) | `aerial`, `horizon`, `colosseum`, `pantheon`, `subura`, `mausoleum`, `trastevere` | Zero Naumachia ghost hole in Trastevere, Aurelian Wall circuit crisp, leafy intra-mural suburban villa belt (`>= 24 m` patrol strip), *Horti* pavilions & reflecting pools, pure serene Augustus Park (0 commercial props), multi-floor insula cutaway with distinct room stories & role pills |
| **Shard D** | Medieval Commune (`1200`, hour `11.5`) | `aerial`, `horizon`, `forum`, `campus-martius`, `trastevere` | Contracted *Abitato* in Campus Martius/Trastevere vs green pasture/vineyard *Disabitato* inside outer Aurelian Walls (zero anachronistic suburban villa belt), converted Christian sanctuary / dry bath vaults, medieval trades & tower houses, **zero** classical *"Insula"* or *"Domus"* close-up labels |

Adapt the 4 shards to any target city's equivalent historical phases (e.g., Constantinople: `330` founding → `560` Justinianic peak → `1050` Middle Byzantine → `1380` Late Palaiologan contraction; Kyoto: `810` Heian grid → `1150` Late Heian → `1480` post-Ōnin → `1680` Edo *machiya*).

---

## 3. Standardized Defect Report Format

Aggregate results from all shards into a single table before opening a fix pass:

```markdown
### Multi-Era Browser Audit Summary — <City>

| Shard / Era | Console Err | HTTP Err | Render Info (calls / tris) | P0 | P1 | P2 |
|---|---:|---:|---|---:|---:|---:|
| Shard A (-700) | 0 | 0 | 142 / 0.96M | 0 | 0 | 1 |
| Shard B (-146) | 0 | 0 | 218 / 1.74M | 0 | 0 | 0 |
| Shard C (320) | 0 | 0 | 312 / 2.91M | 0 | 0 | 1 |
| Shard D (1200) | 0 | 0 | 204 / 1.85M | 0 | 0 | 0 |

#### Defects Found
- **[P1][Shard D][1200 CE][Trastevere `(x=-1050, z=420)`]**: Close-up lot label reads `"4-storey Insula"` instead of `"4-storey Tower House"`.
  - **Root cause**: `projectAtlasLabels` step 4 hardcoded Roman building terms instead of calling `houseKind(culture, floors, wealth)`.
  - **Fix & re-bake**: Update `scene.ts`, run `tsc` + `eslint` + `pnpm build`, re-audit Shard D.
```
