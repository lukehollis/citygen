# Researching a city through time

The featured cities on mused.com/city are reconstructions a historian would stand behind: every
building, street, wall and neighborhood is placed from evidence, dated, and cited, and the whole city
can be shown in any year from its founding to a projection of its future. This guide is for whoever
writes one of those plans (a person, or an agent working from the command line).

The plan format is `client/src/city/types.ts` (read it first: the doc comments are the spec). The
generator turns a plan into a low-poly city for a chosen year: houses fill the districts standing that
year, in the style of the era's culture; landmarks are drawn from their type, size, orientation, order
and material; streets, walls, water and greenery are drawn where and when the plan says.

## What to produce

`fixtures/featured/<slug>.json`: one CityPlan with a `timeline`, and `fixtures/featured/<slug>.notes.md`:
your research notes — the eras and why you drew their boundaries where you did, the big uncertainties
and how you resolved them, which maps you read positions from, and what you could not find.

Validate as you go (from `backend/`):

    uv run python scripts/validate_plan.py ../fixtures/featured/<slug>.json

It must report 0 errors. Read its era summary: every era should have its landmarks, districts and
streets; a gap there is a gap in the research.

Save the file often (it is your progress); write it with a script if it helps, but the data must come
from the evidence below, not from a generator.

## Time: how growth and loss are expressed

- Every feature takes `from` (first year it stood), `to` (the year it was gone), `ruin` (the year it
  became a ruin; shown ruined until `to`, or to the present if it survives as a ruin) and `begun`
  (construction began; it is shown rising until `from`). Undated features stand throughout.
  Years are integers, negative BC: 753 BC is -753, AD 80 is 80.
- `dating`: `documented` (a dated inscription, a contemporary account, an excavation report),
  `approximate` (a scholarly range: take its midpoint and say so), `conjectural` (inferred). Put the
  evidence in `dating_note` in a few words, with the ancient or archival source where there is one
  ("dedicated AD 80 by Titus: Suetonius, Titus 7; Cassius Dio 66.25").
- A building that was rebuilt in a different form is two landmarks (Pantheon of Agrippa, -25 to 80;
  Hadrian's Pantheon, from 126). One that was converted without changing shape is one landmark: put
  the conversion in its description and in the timeline's events.
- Neighborhoods change: draw a district for each phase (the imperial Esquiline residential quarter to
  ~500; vineyards and gardens from ~500 to 1870 as greenery; the Umbertine Esquiline quarter from
  1870). Density, floors and wealth are per phase.
- Streets: the major streets of each era with their dates. The generator fills minor streets inside
  districts, so draw the ones that matter: the main roads, the processional and market streets, the
  ones that survive. Note the surface (`basalt` Roman paving, `dirt`, `cobble` sampietrini, `asphalt`).
- Water: rivers, lakes, harbors and marshes change — drained lakes, silted harbors, landfill shores,
  embanked rivers: date them.
- `timeline.eras`: contiguous periods (each starts where the last ended) that each have one culture
  (from the Culture list) for houses, people and countryside; name them as historians do. Give each
  era `countryside` (shares of field, pasture, vineyard, olive, orchard, forest, marsh, scrub, desert,
  paddy, suburb) and its `trees` (TREE_KINDS) from what is known of the landscape then.
- Each era may give the city's own colors where they differ from its culture's defaults:
  `palette: {walls: [...], roofs: [...]}` (hex) — Rome's ochre, red-ochre and yellow stucco after the
  Renaissance; London's brick; Paris's cream limestone and grey zinc roofs. Use what period paintings,
  photographs and conservation studies show.
- `timeline.population`: estimates for the city itself across its whole history, with `low`/`high`
  where scholars disagree, and the source. Mark future values `projection: true` and cite the
  projection (UN World Urbanization Prospects, national statistics offices).
- `timeline.events`: founding, sieges and sacks, fires, floods, earthquakes, plagues, building
  campaigns, renewals — dated, with `at`/`radius_m` when they struck a place, `features` they made or
  unmade, and `cite`.
- `timeline.present`: the current year (2026). After it, the future: a projection grounded in
  published plans and projections — approved and planned projects (with their source), population
  projections, sea-level and climate projections where they bear on the city (IPCC AR6, national
  agencies). Be clear in descriptions that this is a projection. Do not invent buildings.

## The evidence standard

- Positions: Wikidata coordinates (`research_cli.py wikidata`), OpenStreetMap outlines of what
  survives (`outline`: it measures length, width and bearing for you), the Pleiades gazetteer for
  ancient places, and georeferenced historical maps (`maps`, then `render` to read positions off a
  map drawn with a lat/lng grid — look at the image). For vanished buildings, the scholarly
  reconstruction plans (excavation reports, atlases) — say which in `dating_note` or `description`.
- Sizes: surviving outlines first; otherwise the dimensions published by excavators and in the
  standard topographical dictionaries. `rotation_deg` is the compass bearing the building faces: its
  long axis pointing from the back to the front (a temple whose portico faces north is 0, south 180).
  For a footprint from an outline, still give rotation_deg so the generator knows which end is the front.
  `length_m` is always the longer side. Buildings whose front is a long side — triumphal arches, gates,
  stoas, porticoes, colonnades, palaces, villas, nymphaea and fountains with a backdrop, markets,
  warehouses, town halls, museums, stations, hospitals, universities, schools — face across their length:
  rotation_deg is the bearing their main façade faces (along the road through an arch or gate), and
  length_m runs along that façade. For stairs, rotation_deg is the bearing you face climbing them. Theaters
  face from the back of the cavea toward the stage; a circus from its curved end toward the starting gates.
- Every landmark: `description` (one to three sentences a teacher could read aloud: what it was, who
  built it, what happened to it), dates with `dating_note`, and `cite` to source ids.
- Sources: give each an `id`, `kind`, `author`, `year`, and a `url` only if you opened it. Prefer
  primary sources and peer-reviewed scholarship; Wikipedia is a finding aid — follow it to what it
  cites. Public-domain classics are often online in full (Platner & Ashby's Topographical Dictionary
  of Ancient Rome on LacusCurtius; Lanciani; nineteenth-century surveys); open scholarly projects
  (Pleiades, Digital Augustan Rome, ALPAGE for Paris, Mapping Early Modern London, NYPL Map Warper,
  Mannahatta/Welikia, the Tang Chang'an surveys…) are excellent.
- When scholars disagree, choose the mainstream position, say so, and give the range.
- Uncertain? Mark `dating: "conjectural"` and explain — never hide a guess.
- Neutral language for contested places and periods; name places by their names in their time and
  give the other names in the description (Temple Mount / Haram al-Sharif).
- Never invent a source, a quotation, a page number or a URL.

## Coverage

A featured city is comprehensive: aim for 200–400 landmarks across its history (the major public
buildings of every era — temples, churches, mosques, palaces, markets, baths, theaters, bridges, gates,
fountains, monuments, schools, stations — and the notable houses), 40–120 districts (phases), its walls
of every period with their gates, its waters through time, its green spaces and countryside, 30–80
events, and a population series from founding to 2100. The era summary from the validator is your
checklist: no era should be thin.

## Tools (from backend/)

    uv run python scripts/research_cli.py wikidata --lat 41.8925 --lng 12.4853 --radius 3500
    uv run python scripts/research_cli.py outline --lat 41.8902 --lng 12.4922 --radius 300 --wikidata Q10285
    uv run python scripts/research_cli.py osm --lat .. --lng .. --radius 3000 --kinds ruins,walls,aqueducts
    uv run python scripts/research_cli.py maps --lat .. --lng .. --radius 3000
    uv run python scripts/research_cli.py render --tiles 'https://mapwarper.net/maps/tile/123/{z}/{x}/{y}.png' --lat .. --lng .. --radius 2000 --out /tmp/x.jpg
    uv run python scripts/research_cli.py wiki --query "Servian Wall"
    uv run python scripts/research_cli.py page --url https://penelope.uchicago.edu/...

Overpass (OpenStreetMap) is often busy: the tools retry for up to 150 s; if it still fails, go on with
other evidence and come back. Web search and fetching pages work as usual.

## What the generator draws (so you know what to say)

- Landmark types (LANDMARK_TYPES): pick the closest; the type decides the form (a `temple` gets a
  podium, colonnade and pediment from its `order`, `columns` and `material`; an `amphitheater` its
  tiers of arcades from `levels`; a `church` a nave, apse and campanile from `towers`; a `mosque` its
  domes and minarets; a `skyscraper` its height). Give `height_m` where known.
- Footprints beat center-plus-size when the outline is known (a surviving outline, or a plan read off
  a map). Paths (`points`) for aqueducts, bridges and long stoas.
- Districts: `use`, `density` (0..1), `floors`, `wealth`, `street_pattern` (grid or organic) and
  `street_spacing_m` decide the houses and lanes; `culture` overrides the era's.
- Greenery: gardens, parks, groves, fields, vineyards, orchards, pastures, marshes, cemeteries, with
  their `trees`.
- `biome` (mediterranean, temperate, …) and each era's countryside and trees decide the landscape
  around the city all the way to the horizon.
- The modern city: from the era it starts (`plan.osm_from`, if set), houses come from today's
  OpenStreetMap footprints, dated by the district they stand in — so date the modern districts when
  they were built up.
