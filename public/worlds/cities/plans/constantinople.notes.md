# Constantinople: research notes

`constantinople.json` is merged from four modules in `constantinople/`:

    cd backend && C=../fixtures/featured/constantinople && uv run python scripts/merge_plan.py \
      $C/ancient.json $C/byzantine.json $C/ottoman.json $C/modern.json -o ../fixtures/featured/constantinople.json

Each module is written by a script in `constantinople/build/` (`uv run python ../fixtures/featured/constantinople/build/ancient.py`
from `backend/`; `modern.py` reads `byzantine.json`, so build that first). The scripts read positions from an index of
OpenStreetMap features and Wikidata places in `build/.cache/` (gitignored; re-fetch it with
`../_lib/fetch_evidence.py constantinople 41.0150 28.9650 4500`, plus the mahalle outlines, coast, streets, railways,
parks and bridges from `build/fetch_extra.py`), and from two plans georeferenced in `build/georef.py` (download them into
`build/.cache/` as named in `basemaps.py`). `mahalle.py` dates the mahalles for the Ottoman and modern modules;
`osmgeo.py` holds the helpers for the OpenStreetMap layers; `overlay.py` draws a module over either plan to check it.

## Totals

123 landmarks, 214 districts (4 ancient, 12 Byzantine, 114 Ottoman mahalles, 84 modern), 20 streets, 8 walls, 8 harbours,
cisterns and seas, 1 area of reclaimed land, 18 cemeteries, gardens and parks, 2 old maps, 17 eras from about 6400 BC to
2100, 29 population figures, 73 events.

## Method and evidence

- **The two plans.** Alexander van Millingen's map of Byzantine Constantinople for the Encyclopaedia Britannica (1910-11),
  fitted to ten monuments to 1-92 m (a sketch map), and Carl Stolpe's plan of 1:15,000 corrected to 1882 (BnF, public
  domain), fitted to ten monuments to 8-59 m. Both are draped as old maps: van Millingen's under the Byzantine eras,
  Stolpe's under the 19th century.
- **Ancient (to 330).** The Neolithic village at Yenikapı from the Marmaray excavations; Byzantion from Herodotus, Polybius,
  Dionysius of Byzantium, Cassius Dio and the Patria; the Severan wall as van Millingen drew it. The archaic walls and the
  temples of the acropolis are conjectural.
- **Byzantine (330-1453).** Müller-Wiener's topography, Janin for the churches, Mango and Magdalino for the city's growth
  and decline, Bassett for the fora and statues, Asutay-Effenberger for the land walls, Crow for the water supply, the
  Notitia (c. 425) and Procopius. The land walls, Blachernae and the surviving churches from OpenStreetMap; the Marmara sea
  walls along the railway of 1871 that runs just inside them; the Golden Horn walls, Constantine's wall and the harbours
  traced from van Millingen. The city is drawn in phases: the late antique city to the plague of 541, the shrunken city to
  800, the middle Byzantine revival, the Latin city and the Palaiologan city of villages, with the ground between
  Constantine's and Theodosius's walls always thin.
- **Ottoman (1453-1923).** Necipoğlu for Sinan, Kafescioğlu for Mehmed II's city, İnalcık for the resettlement and the
  survey of 1477, Çelik for the 19th century, Behar for the population. The districts are today's mahalles, each dated by
  when it was built up and who lived in it (`mahalle.py`): wooden quarters with tiled roofs, and the masonry of Galata and
  Pera. Minarets as built (six at the Blue Mosque, four at Hagia Sophia and the Süleymaniye).
- **Modern (1923-2100).** Gül and Bilsel and Pinon for the Republic's planning; the wooden quarters are rebuilt as
  apartment blocks from 1955; the stone quarters stand. Before 1957 the sea comes up to the Marmara walls (a band of sea
  where Kennedy Caddesi runs on fill); the Yenikapı square is land from 2014. Today's building footprints stand in from
  1990. Population: the censuses to 2024; projections at Istanbul's 2024 share of TÜİK's main scenario for Türkiye (2024).
- **The future.** Only what is under way or forecast: the expected Marmara earthquake (Parsons 2004) and the population
  peak about 2050. Nothing is drawn that has not been built or begun.

## Known gaps

- The Great Palace is drawn as a few blocks; its terraces and halls are known mostly from texts.
- Constantine's wall, the Golden Horn walls and the harbours follow a sketch map (to some 50-100 m).
- The Ottoman mahalles are today's, larger than the hundreds of small Ottoman mahalles; the fires that rebuilt whole
  quarters are events, not drawn.
- Üsküdar and Kadıköy are mostly outside the 4.5 km circle.
