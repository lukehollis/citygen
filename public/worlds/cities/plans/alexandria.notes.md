# Alexandria: research notes

`alexandria.json` is merged from three modules in `alexandria/`:

    cd backend && A=../fixtures/featured/alexandria && uv run python scripts/merge_plan.py \
      $A/ancient.json $A/medieval.json $A/modern.json -o ../fixtures/featured/alexandria.json

Each module is written by a script in `alexandria/build/` (`uv run python ../fixtures/featured/alexandria/build/ancient.py`
from `backend/`). The scripts read positions from an index of OpenStreetMap features and Wikidata places in
`build/.cache/` (gitignored; re-fetch it with `../_lib/fetch_evidence.py alexandria 31.1990 29.9060 4500`, plus the
shiakha outlines, named streets, coastline and water from `build/fetch_extra.py`), and from two historical plans
georeferenced in `build/georef.py` (download the two images into `build/.cache/` as named in `basemaps.py`).

## Totals

156 landmarks, 140 districts (9 ancient, 4 medieval and Ottoman, 127 modern shiakhas), 70 streets, 3 walls, 11 water
bodies, 3 areas of sunken land, 21 gardens and cemeteries, 2 old maps, 16 eras from 400 BC to 2100, 33 population
figures, 70 events.

## Method and evidence

- **The two plans.** El-Falaki's plan of the ancient city (excavated 1865-66; the 1866 plan engraved by Thuillier for
  Vigouroux's *Dictionnaire de la Bible*) and the general plan of the French survey of 1798-1801 (*Description de
  l'Égypte*, État moderne II, pl. 84), both public domain on Wikimedia Commons, fitted by least squares to monuments
  whose sites are known (`georef.py` prints the residuals). The 1798 plate fits to about 30 m (Qaitbay, Pompey's
  Pillar, Kom el-Nadura, the surviving east front of the walls); el-Falaki to 40-140 m (the Pharos, the Serapeum,
  Goddio's Antirrhodos, and the crossing of his R1 and L1, which today's Nabi Daniel Street and Horreya Road follow
  within about 40 m). `basemaps.py` warps both north-up into `client/public/basemaps/` for the 'Old map' drape.
- **Ancient.** Strabo's walk (17.1.6-10), Diodorus, Achilles Tatius and Caesar for what stood where; McKenzie (2007),
  Fraser (1972), Haas (1997) for dates; Empereur's and Goddio's underwater surveys for the Pharos, Antirrhodos and the
  sunken shore. The grid of streets, the walls, the shoreline, the Heptastadion and the harbours are traced from
  el-Falaki. Monuments known only from the texts (the Mouseion and Library, the Soma, the Gymnasium, the Paneion, the
  theatre, the palaces) are placed where el-Falaki or tradition put them and marked conjectural; where he queried a
  place, so does the note. The 'Cirque' of the 1798 survey, by Kom el-Shoqafa, is taken for the Lageion (conjectural).
- **Sea and land through time.** The terrain is today's (ASTER, 128 x 128 over 12.6 km). Where the sea was land
  then, a `land` area raises it for its years (el-Falaki's royal shore, Antirrhodos, the Poseidium, sunk in late
  antiquity); where land is sea-made, dated harbour outlines cut the water back in (both sides of the Heptastadion
  until it silted, c. 1300; the 1798 shores of both ports until the new port's quays of the 1870s and the Corniche of
  1925-1934).
- **Medieval and Ottoman.** The Arab walls with their gates and towers, the Ottoman town on the isthmus, the canal and
  the lake from the 1798 plate; the gate names from the surviving street names (Bab al-Akhdar Street runs past the
  plate's 'Porte des Catacombes'; Ibn Tulun Street runs outside its south front). Monuments from OpenStreetMap and
  Wikidata, with Wikipedia (Attarine Mosque, Qaitbay, the Alexandrian Crusade, Eliyahu Hanavi) for dates. The Latin
  funduqs and the Mamluk customs are documented but their sites are not: placed near the Sea Gate, conjectural.
- **Modern.** The districts are the city's shiakhas (OpenStreetMap neighbourhood outlines), each dated by when it was
  built up (the 1798 plate for what existed then; Ilbert, Reimer and Awad for the growth of the 19th and 20th
  centuries; the rule table is `NAMED` and `classify` in `modern.py`). Today's building footprints stand in from 1950.
  Streets from OpenStreetMap by name, joined end to end. Heritage buildings of 1885-1945 from the Wikidata register with
  their dates. Population: censuses and estimates from 1821 to 2017; the projection carries the 2017 census to 2025
  at the 2006-2017 rate and then by the growth of the UN World Urbanization Prospects 2025 urban area (whose own
  definition is wider: 7.27 million in 2025); 2100 is an extrapolation with a wide range.
- **The future.** Only what is under way (the Abu Qir metro) and the IPCC AR6 sea level range; no flooding is drawn.

## Known gaps

- The ancient walls' course is el-Falaki's hypothesis; the Lochias and the palaces are schematic.
- The medieval city between 641 and 1500 is thin: few buildings of the Fatimid and Mamluk city survive or are placed.
- Smouha and Nouzha are dated by their largest shiakhas, which also hold later informal quarters.
- The Western Harbour breakwater (1870s) and the two Eastern Harbour breakwaters are not drawn (outside the fetched
  area, or undated).
