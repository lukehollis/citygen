# Rome through time — shared brief for the research modules

Rome is the first featured city on mused.com/city: a scholarly, time-aware reconstruction from the Iron
Age villages (1000 BC) to projections for 2100. It is researched in modules by several historians at
once; each writes its own file under `fixtures/featured/rome/`, and the files are merged into
`fixtures/featured/rome.json`. Read `docs/research-guide.md` (method, evidence standard, conventions)
and `client/src/city/types.ts` (the format; its doc comments are the spec) before you start.

## Shared settings (every module file starts with these exact fields)

    "name": "Rome", "culture": "roman", "style": "lowpoly", "center": [41.8925, 12.4853],
    "radius_m": 4500, "biome": "mediterranean", "osm_from": 1870

Module files hold features (landmarks, districts, streets, walls, water, greenery, base_maps) and their
sources. Only the three frame modules (A5, M3, N2) write a `timeline` (eras, population, events) for
their period; a module without a timeline validates with
`cd backend && uv run python scripts/validate_plan.py ../fixtures/featured/rome/<module>.json --module`,
a frame module with `--part <start> <end>`. Every id you create starts with your module's prefix
(`a2-`, `m1-`, …); source ids too.

## Modules and their boundaries

| file | prefix | period | what |
|---|---|---|---|
| ancient.json (done) | a- | -1000..476 | the Forum Romanum (49 landmarks) and the ancient eras |
| a2.json | a2- | -1000..476 | Capitoline, Palatine, Velabrum, Forum Boarium and Holitorium, Circus Maximus, Aventine, Caelian, Baths of Caracalla, the urban Via Appia and its tombs, the Emporium and Testaccio (Porticus Aemilia, horrea, Monte Testaccio, Pyramid of Cestius) |
| a3.json | a3- | -1000..476 | the Imperial Fora and Trajan's Markets and Column; the Colosseum valley (Colosseum, Ludus Magnus, Meta Sudans, Colossus, Arch of Constantine); Subura, Esquiline, Viminal and Quirinal (Baths of Titus, Trajan, Diocletian, Constantine; Domus Aurea; Temple of Serapis; Castra Praetoria; Minerva Medica); the Lateran, Santa Croce and the Sessorian palace, the Amphitheatrum Castrense; Santa Maria Maggiore, San Pietro in Vincoli, Santa Pudenziana, lower San Clemente |
| a4.json | a4- | -1000..476 | the Campus Martius (Pantheons, Saepta, baths, Largo Argentina, theatres of Pompey, Balbus and Marcellus, porticoes, Circus Flaminius, Stadium and Odeon of Domitian, Mausoleum of Augustus, Ara Pacis, Horologium, the Antonine columns and temples, the Iseum); the Via Lata; the Vatican (Circus of Gaius and Nero, the necropolis, Old St Peter's, Mausoleum of Hadrian); Trastevere (Naumachia of Augustus, early churches); Tiber Island; every ancient bridge |
| a5.json (frame) | a5- | -1000..476 | walls (Servian, Aurelian with every gate), the aqueducts' urban courses, the Latin-named streets, the Tiber (to 1900) and the marshes, all ancient housing district phases (villages to the late antique contraction), greenery (horti, groves, necropoleis, the Campus fields), and the ancient timeline's population and events; era palettes, countryside and trees (edit the eras already in ancient.json — the only change to that file) |
| m1.json | m1- | 476..1420 | churches and monasteries, towers and fortified houses, the Leonine Wall and the Borgo, the Lateran palace, the Senatorial palace, the Passetto, floating mills, the Column of Phocas, medieval bridges and their repairs |
| m2.json | m2- | 1420..1870 | New St Peter's and its piazza, the Vatican palaces, palaces, churches, fountains, piazzas, villas and their casinos, the Janiculum walls, Porta Pia, the Ghetto walls, the re-erected obelisks, Sixtine and Renaissance streets, the Spanish Steps, the ports of Ripetta and Ripa Grande, the Pincio |
| m3.json (frame) | m3- | 476..1870 | the eras 476..1870 (with palettes, countryside, trees), population and events, the abitato and disabitato district phases and the quarters of Renaissance and Baroque growth (with their post-1870 demolitions as `to`), greenery (vigne, orti, villa gardens, Orti Farnesiani), the medieval and early modern street network, base maps (Bufalini, Tempesta, Falda, Nolli) |
| n1.json | n1- | 1870..2100 | every quarter built after 1870 with begun/from, the embanked Tiber and the Lungotevere, the bridges built after 1870, the new streets (Via Nazionale, Corso Vittorio Emanuele II, Via dei Fori Imperiali, Via della Conciliazione, Via del Mare, Via Veneto…), the public parks; palettes for the modern eras (send them to n2, which owns the eras) |
| n2.json (frame) | n2- | 1870..2100 | the eras 1870..2100, population (censuses and projections) and events, the landmarks built from 1870 to today, the projected future (planned works only, with sources), base maps after 1870 |

A feature belongs to the module whose period and place it was first built in, and that module carries
its whole later history to 2026 (ruin, conversions, demolition, excavation, restoration) — the ancient
modules date the Colosseum's ruin and the Pantheon's conversion; the medieval modules end the quarters
demolished after 1870. If you find something that belongs to another module, leave it to them (or, if
you're unsure they'll have it, note it in your notes file).

## How the generator reads your data (short form; the guide has the rest)

- `from` (first standing), `begun` (rising), `ruin` (ruined from then), `to` (gone). Negative years BC.
  A building rebuilt in a different form is two landmarks; a surviving fragment is its own landmark.
- `rotation_deg` is the bearing a building faces. `length_m` is always the longer side. Wide-front
  types (triumphal_arch, gate, stoa, portico, colonnade, palace, villa, nymphaeum, market, warehouse,
  town_hall, museum, station, hospital, university, school, basilica) face across their length. Stairs
  face the way you climb. Theatres face from the back of the cavea toward the stage; a circus from its
  curved end toward the carceres.
- Districts make houses: `use`, `density`, `floors`, `wealth`, `street_pattern`, `street_spacing_m`,
  `trees`, `culture`; `begun`..`from` spreads their building over time; `ruin`..`to` their decline.
  From 1870 (osm_from) houses are OSM footprints dated by the district they stand in.
- Landmarks: type (closest of LANDMARK_TYPES), at or footprint (prefer real outlines:
  research_cli outline measures them), length/width/height, rotation_deg, order, columns, levels,
  towers, dome_diameter_m, material, roof, culture, style, description, cite.

## Evidence and tools

Web search is not available in this session (its budget is spent). Use:
- `backend/scripts/research_cli.py`: `wiki --query` (Wikipedia search and text, any language with
  --lang it/de/fr), `wikidata` (dated places around a point), `outline` (an OSM footprint, measured),
  `osm` (features by kind), `maps` and `render` (georeferenced old maps with a lat/lng grid — look at
  the image with Read), `commons`, `page --url` (read any page or PDF).
- WebFetch on known sources: Platner & Ashby on LacusCurtius
  (https://penelope.uchicago.edu/Thayer/E/Gazetteer/Places/Europe/Italy/Lazio/Roma/Rome/_Texts/PLATOP*/),
  Lanciani's works on LacusCurtius, Pleiades (https://pleiades.stoa.org/places/<id>), Wikipedia pages and
  the references they cite, Treccani, the Sovrintendenza's and the Parco archeologico del Colosseo's
  pages, Roma Capitale and ISTAT (modern), Map Warper (https://mapwarper.net/maps/<id>).
- Never invent a source, a URL, a page number or a quotation. Mark guesses `dating: "conjectural"`.

## Working method

Save your file every ~20 features (an interrupted run loses only the last few), validate, fix every
error. Keep `fixtures/featured/rome/<module>.notes.md`: decisions, uncertainties, what you could not
find. When done, report counts, the main uncertainties, and anything the generator would need to draw
your features well. Read-only research: no accounts, no posting, no uploads. Don't edit files outside
`fixtures/featured/rome/` (A5 may edit only the eras in ancient.json). Don't run git. Never open or
print secrets.
