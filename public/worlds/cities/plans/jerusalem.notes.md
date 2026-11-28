# Jerusalem: research notes

`jerusalem.json` is merged from four modules in `jerusalem/`:

    cd backend && J=../fixtures/featured/jerusalem && uv run python scripts/merge_plan.py \
      $J/ancient.json $J/late-antique.json $J/medieval.json $J/modern.json -o ../fixtures/featured/jerusalem.json

Each module is written by a script in `jerusalem/build/` (`uv run python ../fixtures/featured/jerusalem/build/ancient.py`
from `backend/`; `late_antique.py` writes `late-antique.json`). The scripts read positions from an index of
OpenStreetMap features and Wikidata places in `build/.cache/` (gitignored; re-fetch it with
`../_lib/fetch_evidence.py jerusalem 31.7767 35.2300 4000`, plus the neighbourhoods, streets, Old City streets, parks,
water, railways and the barrier from `build/fetch_extra.py`), and from the Ordnance Survey of 1864-65 georeferenced in
`build/georef.py` (download the 3840 px copy into `build/.cache/os1865.jpg`; `basemaps.py` warps it for the 'Old map'
drape). `build/osmgeo.py` holds the shared helpers for the OpenStreetMap layers.

## Totals

149 landmarks, 167 districts (9 ancient, 5 late antique, 10 medieval and Ottoman, 143 modern), 78 streets, 11 walls,
22 gardens, groves and cemeteries, 1 old map, 21 eras from about 4000 BC to 2100, 33 population figures, 80 events.

## Method and evidence

- **The 1864-65 survey.** Captain Charles Wilson's Ordnance Survey of Jerusalem (1:2,500), public domain on Wikimedia
  Commons, fitted by least squares to the eight gates and monuments whose sites are certain (0.51 m per pixel,
  residuals 3-28 m; `georef.py` prints them). It gives the Haram, the pools, the valleys and the Moroccan Quarter, which
  was demolished in 1967 and is traced from it, with the gardens below it and the village of Silwan.
- **Ancient (to AD 70).** The Bible, the Siloam inscription and Josephus (War 5) for what stood where; Geva's survey of
  the archaeology, Reich and Shukron (the Gihon fortifications), Avigad (the Jewish Quarter), Eilat Mazar, Ben-Ami (the
  Akra) and Broshi (population). Where the evidence is disputed (Solomon's Temple, David's palace, the Second and Third
  Walls) the feature is conjectural and its note says why.
- **Late antique (70-1099).** Aelia Capitolina's streets follow the Old City's (the Madaba map's colonnaded cardo is
  Khan ez-Zeit street), traced from the survey; Eusebius for the Holy Sepulchre, Procopius and Avigad for the Nea,
  Grabar for the Dome of the Rock and al-Aqsa; the walls of Aelia, Eudocia and the Fatimids follow Geva.
- **Medieval and Ottoman (1099-1860).** Boas for the Crusader city, Burgoyne's survey and Mujir al-Din for the Mamluk
  buildings, Cohen and Lewis for the Ottoman tax registers, Ben-Arieh for the 19th century. Suleiman's walls, the gates,
  the four quarters and the main streets are today's (OpenStreetMap), which have barely moved since 1541. The
  Ottoman-era quarter boundaries are the present ones; the 19th-century Jewish Quarter was smaller.
- **Modern (1860-2100).** Kark and Oren-Nordheim and Ben-Arieh for the founding of the neighbourhoods; Wasserstein,
  Klein and Dumper for the divided and contested city. Each neighbourhood is the area nearer its OpenStreetMap centre
  than any other (a Voronoi cell, at most 900 m), growing in three rings: its first houses within 180 m from its
  founding, out to 450 m a generation or two later, and the whole cell by about 1950 in the west and 1965 in the
  east; post-1948 estates are built at once. Arab villages keep an old core. Densities are set so that the number of
  houses follows the censuses (about 5,200 in 1865, 9,300 in 1900, 19,500 in 1935). Today's building footprints stand
  in from 1990. Streets come from OpenStreetMap by name with their dates.
- **The houses.** Every district is drawn as the Levant's flat-roofed, domed stone houses (the British required stone
  facing from 1918), except the Templers' tiled roofs in the German Colony and the flat-roofed blocks of the Mandate and
  after; the era's culture dresses the people.
- **Contested history.** The notes say what happened and who did what (the expulsions and flight of 1948 on both sides,
  the destruction of the Jewish Quarter's synagogues, the demolition of the Moroccan Quarter, the annexation of 1967
  and its non-recognition, the barrier and the ICJ's opinion, the Sheikh Jarrah evictions) without taking a side on
  sovereignty.
- **The future.** Only what is under way: the Green Line (first section opened 21 August 2026), the Blue Line (about
  2030), the Gateway business district (conjectural). Population: the Jerusalem Institute's 1,005,900 for 2022, carried
  forward at Israel's medium projected growth (Central Bureau of Statistics, 2017) to 2065; 2100 is an extrapolation
  with a wide range.

## Known gaps

- The 1949 armistice line is traced approximately by hand, not from the armistice maps.
- The Hinnom and Kidron valleys are drawn as bands round hand-traced valley lines, to keep houses off the valley floors.
- Neighbourhood cells are geometric: where a neighbourhood's centre is far from its neighbours' its cell takes in open
  ground that it never built on before the footprints of 1990 take over.
- Few Crusader and Mamluk houses are known individually; the medieval districts are the walled city as a whole.
- The Hadassah hospital on Mount Scopus, the Italian hospital and the Jerusalem Great Synagogue are not placed.
