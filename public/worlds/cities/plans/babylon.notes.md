# Babylon: research notes

`babylon.json` is merged from three modules in `babylon/`:

    cd backend && B=../fixtures/featured/babylon && uv run python scripts/merge_plan.py \
      $B/ancient.json $B/later.json $B/modern.json -o ../fixtures/featured/babylon.json

Each module is written by a script in `babylon/build/` (`uv run python ../fixtures/featured/babylon/build/ancient.py`
from `backend/`). The scripts read positions from an index of OpenStreetMap features and Wikidata places in
`build/.cache/` (gitignored; re-fetch it with `../_lib/fetch_evidence.py babylon 32.5400 44.4230 4500`, plus the villages,
streets, water and land use from `build/fetch_extra.py`), and from Koldewey's two plans georeferenced in
`build/georef.py` (download the images into `build/.cache/` as named in `basemaps.py`).

## Totals

45 landmarks, 21 districts (9 ancient, 9 later, 3 modern), 6 streets, 5 walls, 4 rivers and canals, 3 groves and
gardens, 2 old maps, 18 eras from about 2300 BC to 2100, 17 population figures, 36 events.

## Method and evidence

- **Koldewey's plans.** The plan of the inner city by the Euphrates ("Plan des am Euphrat gelegenen Teils der inneren
  Stadt", 1.01 m per pixel, fitted to the Ishtar Gate, E-mah, Etemenanki and Esagila within 6-19 m) and his general
  plan of 1919 (Zentralblatt der Bauverwaltung, 30 August 1919; 6.57 m per pixel, within 8-65 m), both public domain.
  The 1919 plan's outer wall agrees with OpenStreetMap's survey of the surviving rampart along its whole length.
  `basemaps.py` warps both north-up for the 'Old map' drape (the 1919 plan under the whole city, the Euphrates plan
  under Nebuchadnezzar's era).
- **Ancient (to 539 BC).** Koldewey (1913) and Wetzel (1930) for the excavated buildings and the walls; George's
  edition of the topographical text Tintir (1992) for the quarters and gates; Pedersén (2021) for the dates; Herodotus
  and Berossus for what the Greeks were told. The western half of the inner city was not excavated: its walls are
  conjectural, set out from the Adad Gate and the eastern half's size. Etemenanki stands from about 590 BC, when
  Nebuchadnezzar finished what Nabopolassar began; its earlier stages are conjectural.
- **Later (539 BC to AD 1899).** Arrian for Alexander's death in the palace; the Astronomical Diaries and chronicles
  (van der Spek) for the Seleucid and Parthian town; Lenzen and Schmid for the Greek theatre; Rich (1815) for the mounds
  and the brick-robbers; the river's shift west and the villages of 1900 from the 1919 plan and the 1905 plan of the
  ruins (approximate).
- **Modern (1899-2100).** The reconstructed Southern Palace, the replica Ishtar Gate and the palace on Saddam Hill from
  OpenStreetMap; John Curtis's report (2004) for the damage done by Camp Alpha; UNESCO's inscription (2019) and the World
  Monuments Fund's Future of Babylon project for the site today. The villages inside the walls are the only houses;
  today's footprints stand in for them. Population is the villages' (a few thousand), projected at Iraq's growth rate.

## Known gaps

- The Ishara temple, the Akitu house outside the city and most of the Merkes houses are not drawn.
- The course of the Euphrates in each period is simplified to two beds (the ancient one through the city, the modern
  one to the west).
- The modern footprints depend on OpenStreetMap; one tile of the footprint fetch timed out on the busy Overpass
  servers and is filled in on the next load.
