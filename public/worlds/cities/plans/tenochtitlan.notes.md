# Tenochtitlan and Mexico City: research notes

`tenochtitlan.json` is merged from three modules in `tenochtitlan/`:

    cd backend && C=../fixtures/featured/tenochtitlan && uv run python scripts/merge_plan.py \
      $C/mexica.json $C/colonial.json $C/modern.json -o ../fixtures/featured/tenochtitlan.json

Each module is written by a script in `tenochtitlan/build/` (`uv run python ../fixtures/featured/tenochtitlan/build/mexica.py`
from `backend/`). `mexica.py` comes first because it carries the whole city's description and span (1200 to 2100, opening
in 1519). The scripts read an index of OpenStreetMap features and Wikidata places in `build/.cache/` (gitignored; re-fetch
it with `../_lib/fetch_evidence.py tenochtitlan 19.4320 -99.1450 5500`, plus the colonias, streets, parks and water from
`build/fetch_extra.py`). `lake.py` holds the island and the lake, which all three modules share.

## Totals

57 landmarks, 148 districts (9 Mexica, 7 colonial, 132 modern colonias and barrios), 9 streets, 7 bodies of water,
12 parks and gardens, 1 wall, 1 base map, 12 eras from 1200 to 2100, 21 population figures, 38 events, 26 sources.

## Method and evidence

- **The island and the lake.** No survey of the island exists. Its outline in 1519 (`lake.py`) follows the reconstructions
  of González Aparicio (1968), Calnek (1972) and Mundy (2015) laid over today's streets. Tlatelolco reaches north to about
  Nonoalco. The east shore lies beyond La Merced and San Lázaro. The south ends at San Antonio Abad, where the Iztapalapa
  causeway came in. The Alameda, to the west, was lake. The western mainland shore runs from Tepeyac past Tacuba to
  Chapultepec and Tacubaya.
  - The lagoon is drawn as two polygons, north and south of a line through the island. The generator lowers the ground
    under a lake, so this keeps the island out of the water.
  - The lake shrinks in steps through the colonial module, after Gómez de Trasmonte's view of 1628, Candiani on the
    drainage, and the plans of the 18th century. All of these steps are approximate.
- **The sacred precinct.**
  - The Templo Mayor appears in four stages: II (about 1390), III-IV, V-VI (rededicated in 1487) and VII (1502-1521).
    Its sizes follow the Templo Mayor Project (Matos Moctezuma). Stage VII is about 82 x 76 m at the base and 30 m
    high.
  - It is drawn as a twin temple (`towers: 2`): two stairs facing west, Huitzilopochtli's red shrine on the south and
    Tlaloc's blue one on the north. The Tlatelolco temple is drawn the same way.
  - The temple of Ehecatl, the Huey Tzompantli, the ball court and the calmecac stand where the excavations of the 2010s
    found them (López Luján). The House of the Eagle Warriors is north of the temple.
  - The precinct wall is about 460 x 380 m. Accounts give up to 500 m a side.
- **The palaces.** Axayacatl's palace is under the Monte de Piedad and Moctezuma II's under the National Palace, where Cortés,
  Díaz and the later finds put them. Their extents are approximate. The house of birds (totocalli) is on the site of San
  Francisco, where the Franciscans built in 1524.
- **Causeways and water.**
  - The causeways to Tlacopan, Iztapalapa and Tepeyac follow the streets that keep their lines: México-Tacuba, San Antonio
    Abad and Tlalpan, and the Calzada de los Misterios. They are drawn as moles across the lake.
  - The double aqueduct of 1466 runs from the springs of Chapultepec to the precinct's west side. Nezahualcoyotl's dike
    (about 1453), which kept the salt water of the eastern lake out, is drawn as a north-south line east of the island. Its
    line is conjectural.
- **Wards.** The four campan (Moyotlan, Teopan, Atzacoalco and Cuepopan) are quarters of the island round the precinct, as in
  the colonial parcialidades of San Juan, San Pablo, San Sebastián and Santa María. Their bounds are drawn along the causeways
  that divided them. Chinampa fields with farmers' houses fill Moyotlan's south-west edge (Calnek).
- **Colonial.** The Cathedral, the viceregal palace, the convents, the Alameda and the aqueducts of Chapultepec and Santa Fe
  come from their buildings and their dates (OpenStreetMap, Wikidata). The traza follows García Bravo's grid, which the
  Centro Histórico's streets keep. The indigenous parcialidades stand round the traza until about 1860.
- **Modern.**
  - The colonias are OpenStreetMap outlines. Each is dated by its founding where that is known (Jiménez on the Porfiriato),
    and otherwise by its distance from the Zócalo as the city spread over the dry lake bed.
  - The Gran Canal, the Paseo de la Reforma, the monuments and the parks come from their dates.
  - Today's building footprints stand in from 1990.
- **The old map.** `georef.py` fits the Decaen and Debray plan of 1865 to the Alameda, the Plaza Mayor and the Ciudadela
  (5.07 m/px; residuals 31-57 m). `basemaps.py` warps it north-up into `client/public/basemaps/mexico-1865.webp`, the drape
  for the eras of the republic and the Porfiriato.
- **Population.**
  - Before 1790 the figures are conjectural. The figure for 1519 is the survey estimate of 212,500; estimates run from
    60,000 to 400,000.
  - The Revillagigedo census of 1790 and Humboldt's estimate for 1803 follow.
  - After that come the national censuses for the city proper.
  - The future follows CONAPO's projection of a slow loss to the suburbs, extrapolated after 2050 as Mexico's population
    falls.

## Known gaps

- The island's outline, the chinampa canals and the lake's colonial retreat are drawn from reconstructions, not surveys. The
  canals inside the city (Cortés describes them crossed by bridges) are left out, apart from the main eastern acequia,
  which is drawn as a path. The generator draws streets, not waterways.
- The houses of 1519 are the generator's flat-roofed adobe blocks. The calpolli temples and the tecpan (ward houses) are not
  placed.
- Texcoco, Tlacopan, Azcapotzalco, Coyoacán and Iztapalapa lie on or beyond the edge of the 5.5 km circle. They appear in
  the eras and events, not as towns.
- The subsidence of the old lake bed, which still sinks up to 35-50 cm a year in places (Chaussard et al.), is told in the
  events and notes. It is not modelled in the ground.
- OpenStreetMap's footprints have not yet been loaded (`load_featured tenochtitlan` without `--no-osm`), because Overpass
  has been overloaded.
