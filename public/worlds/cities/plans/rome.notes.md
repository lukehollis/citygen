# Rome: research notes

`rome.json` is merged from ten modules in `rome/` (the plan of the work is `docs/rome-brief.md`):

    cd backend && R=../fixtures/featured/rome && uv run python scripts/merge_plan.py \
      $R/ancient.json $R/a2.json $R/a3.json $R/a4.json $R/a5.json $R/m1.json $R/m2.json $R/m3.json $R/n1.json $R/n2.json \
      -o ../fixtures/featured/rome.json --description "..."

Each module is written by a script in `rome/build/` (`python a2.py` etc., from that folder; `ancient/build.py` for the
Forum module). The scripts read their positions from an index of OpenStreetMap outlines and Wikidata places
(`build/.cache/`, gitignored: rebuild it with `make_index.py` from the downloads, or re-fetch with
`backend/scripts/research_cli.py`), and their dates, sizes and stories from the tables written in them.

## Totals

463 landmarks, 347 districts (42 ancient phases, 12 medieval and early modern, 293 modern from the census), 56 streets,
9 walls, 8 water bodies, 36 gardens and parks, 23 eras from 1000 BC to 2100, 62 population figures, 120 events,
8 old maps.

## Method and evidence

- **Ancient (ancient, a2-a5).** Platner & Ashby's Topographical Dictionary (LacusCurtius) entry by entry for dates,
  sizes and the ancient sources; OpenStreetMap outlines of surviving monuments, measured for centre, size and axis;
  Wikidata for the rest. Where scholarship has moved on since 1929 it is said in the dating note (the temple on the
  Quirinal Platner gave to Sol is now the temple of Serapis; the Porticus Aemilia may be the Navalia; the Pantheon of
  Agrippa's orientation is debated).
- **Walls.** The Aurelian Wall from OpenStreetMap's wall ways (barrier=city_wall), chained into one line clockwise from
  Porta Flaminia (`build/walls_osm.py`); its Trastevere salient and its river wall are conjectural except at the gates.
  The Servian Wall read off Platner's 1911 map (Map Warper 72076) rendered with a lat/lng grid at two scales; the
  reading agrees with Porta Capena and the Arch of Gallienus within about 50 m.
- **Districts.** Ancient districts are drawn to the hills, valleys and roads that bounded them, with phases for the Iron
  Age villages, the archaic city, the Republic, the Empire and the late antique decline; they are approximate by
  nature. Medieval and early modern districts follow the abitato of the Bufalini and Nolli maps. Modern districts
  come from the ISTAT 2011 census sections grouped by quarter and building phase (`build/n1_districts.py`): each is
  dated by the median and 15th-percentile construction period of its buildings, its floors from the census floor counts.
- **Medieval and early modern (m1-m3).** Armellini's churches (1891), Hülsen (1927), Nibby (1838, and his walls of
  1820), Krautheimer; the eras, population and events were drafted by the first research pass and kept.
- **Modern (n1, n2).** ISTAT censuses of the comune 1871-2021; the projection to 2030 and 2050 scales the 2021 census by
  the UN World Urbanization Prospects (2025) trajectory for Rome's urban area, whose definition is narrower than the
  comune (no published projection reaches 2100). The future holds only the Metro C works under contract (Farnesina to
  Piazza Venezia, contract of 15 January 2026; Piazza Venezia station expected 2033) and the IPCC AR6 climate findings
  for the Mediterranean. No future building is invented.

## Main uncertainties

- Positions of vanished ancient buildings without remains: the temples of Victoria, Diana on the Aventine, Ceres, Sol,
  Matidia and Juno Moneta; the Baths of Nero, of Agrippa and of Constantine (whose size is conjectural); the Theatre
  of Balbus (placed west of the Crypta Balbi).
- Ancient district outlines and densities; the Iron Age era has few landmarks because little is known beyond the huts.
- The Aurelian river wall and Trastevere wall; the Leonine Wall between its surviving stretches; the Ghetto outline.
- Medieval towers that are not mapped (Torre Millina, Sanguigna, Anguillara, Margani, Tor di Nona) are placed by the
  square or street named after them.
- The comune's population before 1871 (papal parish counts) and after (ISTAT census within today's borders) are not
  strictly comparable.

## Not yet done

- Landmarks outside the 4.5 km radius (EUR, the Foro Italico, the Mosque, the Via Appia beyond the walls) are left out.
- Two medieval events point to features not drawn (Nicholas V's Trevi basin of 1453, the Acqua Pia fountain of 1870).
- Era palettes for the medieval eras use the culture defaults; the modern eras share Rome's ochre and terracotta.
