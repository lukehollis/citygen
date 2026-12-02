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

## Layout review and lock (2026-11-30)

`rome.json` was corrected in place (there is no module source in this repo), and every corrected entry says why in its
`placement_note`. The ancient city (1000 BC to AD 476) is now checked on the solids the builders emit by
`.agents/skills/tiny-glade-city-generation/scripts/city_layout_lock.ts`, against `rome.layout-lock.json`.

Evidence used: OpenStreetMap outlines of the surviving remains (positions to 1-2 m), the georeferenced Platner map of
1911 (Map Warper 72076, the plan's own base map), Lanciani's *Forma Urbis* plates 15, 22 and 23, and the OSM-traced
street courses of the research pass (`scratch/historical-maps/`). Where an OSM outline covers only the excavated part of
a monument (the fora of Trajan and Caesar under Via dei Fori Imperiali, the Templum Pacis, the Porticus Aemilia, the
Baths of Trajan) the monument was rebuilt on its axis from a surviving anchor instead of from the outline's box.

- **Imperial fora.** Forum of Trajan: on the axis through Trajan's Column, the square 132 m from its south-east wall to
  the Basilica Ulpia, facing south-east (its arch had been at the basilica end); Basilica Ulpia across its north-west
  end. Forum of Caesar: on the axis of the Temple of Venus Genetrix (moved 22 m to its podium), sharing a wall with
  the south corner of the Forum of Trajan. Forum of Nerva: 133 x 45 m from the back of the Basilica Aemilia to the
  Temple of Minerva (it had lain 40 m south-west, over the Curia); Templum Pacis against its south-east wall; Forum of
  Augustus symmetric on the Temple of Mars Ultor and stopped at the Forum of Nerva. The Curia Julia was missing and
  has been added.
- **Roman Forum.** Atrium Vestae reduced to the house (it had swallowed the Temple of Vesta); Fornix Fabianus moved from
  inside the Regia onto the Sacra Via; the honorary columns moved out of the Basilica Julia to the edge of the square;
  Tabernae Novae moved in front of the Basilica Aemilia; Temples of Concord and Vespasian to their real depths; Basilica
  Opimia beside the republican Temple of Concord instead of inside it.
- **Palatine.** Domus Tiberiana clipped to the palace (it reached into the House of the Vestals and over the Victoria
  sanctuary); Domus Augustana clipped to meet the Domus Flavia and the Stadium; the Severan baths and substructures
  moved off the Stadium's curved end onto their mapped site.
- **Oppian.** Baths of Titus moved 140 m south to the slope above the Colosseum (they lay across the Baths of Trajan);
  Nero's Oppian pavilion shortened to the edge of Titus's baths; Porticus Liviae moved clear of Trajan's baths.
- **Campus Martius and Circus Flaminius.** Saepta Julia moved 75 m south (Gatti: Via del Seminario to Via del
  Plebiscito), off the Temple of Matidia; Portico of Pompey turned east-west between the theatre and the Curia of
  Pompey, the theatre moved onto that axis; Largo Argentina temples onto their podia; Theatre of Balbus against the
  Crypta Balbi; Circus Flaminius south of the Porticus Octaviae; Theatre of Marcellus clear of Apollo Sosianus.
- **Tiber, Testaccio, Vatican.** The Emporium turned along the left bank (it had been laid across the river, with
  jetties nearly bridging it); the Trastevere wall starts at the river bend instead of crossing Testaccio, and a
  left-bank river wall closes the gap, so Testaccio is inside the Aurelian Wall again; Via Portuensis on the right bank;
  Old St Peter's on the tomb with its nave east-west; the Vatican obelisk on the circus spina beside it.
- **Christian basilicas** (Old St Peter's, San Paolo, Santa Maria Maggiore, Santa Maria in Trastevere, San Clemente and
  eight others) carry `entrance: "end"`: they had been built side-on, like civic basilicas, their naves turned 90°.
- **Streets.** Sacra Via, Clivus Capitolinus, Vicus Iugarius and Vicus Tuscus on their OSM-traced excavated courses,
  with the Sacra Via's last stretch through the Arch of Septimius Severus dated from 203; Argiletum between the Curia
  and the Basilica Aemilia into the Forum of Nerva; the Servian and Aurelian walls made to pass through their own
  gates (Porta Capena was 22 m off its wall) and the consular roads through them; Porta Maggiore's two roads through
  their own arches either side of the tomb of Eurysaces.

### Medieval eras, 476 to 1420 (2026-12-01)

The lock now covers the eras up to the Avignon papacy: `locked_until` is 1419, and every era from 1000 BC to 1419 has no
overlapping landmarks and no documented street cut by more than 3 m. The four medieval eras had 11 overlapping
pair-eras and 152 cut stretches before. Each corrected entry carries a `placement_note` beginning "Layout review
2026-12-01 (medieval)". The edits are in `scratch/layout-review/patch_medieval.py`, which can be re-run from
`rome.before-medieval.json`.

Later buildings in ancient ruins are modelled as reuse, with an `allow` entry giving the reason and a ceiling:

- SS. Cosma e Damiano (527) in the Templum Pacis hall (Liber Pontificalis 56).
- Sant'Angelo in Pescheria (755) in the south range of the Porticus Octaviae.
- The Palazzo Senatorio (1144) on the Tabularium, and where it meets the Temple of Vespasian's back.
- The campanile of S. Maria Maggiore (1377), inside the outline of the whole basilica complex.

Streets were re-traced on OpenStreetMap streets that survive on their course:

- **Via Maior.** It went from the Colosseum up the Caelian by Via dei Santi Quattro to the Campus Lateranensis. It now
  ends in 1588. The straight Via di San Giovanni in Laterano is Sixtus V's street of 1588 (it.wikipedia). It had been
  drawn for the whole period, from inside the Colosseum through the Ludus Magnus, San Clemente's nave and the
  Patriarchium. It is now its own entry, `m2-via-san-giovanni-laterano`, from 1588.
- **Via Papalis.** It now runs from the left-bank end of Ponte Sant'Angelo through Banchi Nuovi, Governo Vecchio,
  Pasquino and San Pantaleo, along Corso Vittorio (on the line of the old Via della Valle and Via del Sudario), past
  San Marco and down the Clivo Argentario to the Arch of Septimius Severus. There it meets the Sacra Via, which with
  the Via Maior carries it to the Lateran. Its old straight line crossed the Tiber beside the bridge and ran through
  the Stadium, Odeon, Saepta, San Marco, the Basilica of Maxentius, Venus and Rome, and the Colosseum.
- **Via Peregrinorum.** Banco di Santo Spirito, Banchi Vecchi and Via del Pellegrino to Campo de' Fiori, south of
  Monte Giordano and west of the old San Lorenzo in Damaso.
- **Via Appia.** From Porta Capena to Porta Appia and out on the Appia Antica, between SS. Nereo e Achilleo and San
  Sisto Vecchio, where it had gone through the nave of SS. Nereo e Achilleo.
- **Via Nomentana.** From Porta Nomentana onto today's road, east of Sant'Agnese; it had ended inside the church.
- **Borgo Vecchio.** It starts at Piazza Pia instead of in the Tiber.
- **Argiletum.** It now passes the Temple of Minerva on its south-east flank. It had run through the temple; the
  Forum of Nerva `enters` exception hid this until the forum ends in 1000.

Placements corrected (the lock's pinned placement updated for each):

- **Odeon of Domitian** (an ancient monument). Turned 65° and moved 33 m south-east, so that its cavea curves along
  the Corso under Palazzo Massimo alle Colonne, whose front follows the seats, with the stage to the north where its
  one column stands in Piazza dei Massimi. It had faced west across Piazza di San Pantaleo. Its semicircular outline
  is now its `footprint`.
- **San Teodoro.** The round church only (28 x 23 m), without Carlo Fontana's forecourt of 1705, which had reached the
  Vicus Tuscus.
- **Santi Quattro Coronati.** Turned to the axis of its OSM outline; the plan had its long side across Via dei Santi
  Quattro. Its north edge is kept off the street.
- **Aracoeli steps.** On the OSM line of the Scalinata: 60 m, up to the church door, not 15 m into the nave.

Still open after 1420: the lock reports 230 overlapping pair-eras and 1,504 cut stretches, down from 267 and 1,883 for
the same eras. Correct them era by era from `m3-era-early-ren` and raise `locked_until`. Some of the remaining
warnings come from streets this pass put on their true courses. Later buildings now stand on those courses, and their
plan boxes may be too big or misplaced:

- the Cancelleria (1495) on Via del Pellegrino;
- Palazzo dei Penitenzieri (1480) on Borgo Vecchio;
- Palazzo Altieri, Palazzo Braschi and SS. Luca e Martina on the Via Papalis;
- Villa Torlonia (1806) on the Via Nomentana;
- the Vittoriano on the Aracoeli steps and on the Via Papalis.

The Via Papalis should probably end when the Vittoriano works destroyed Via di Marforio (1885). The Sistine Via di San
Giovanni in Laterano (1588) now runs over the Ludus Magnus. That era's pass should end the Ludus in 1588, when the
street pulled most of it down, and bring back the excavated north half from 1961 as a ruin.

## Not yet done

- Landmarks outside the 4.5 km radius (EUR, the Foro Italico, the Mosque, the Via Appia beyond the walls) are left out.
- Two medieval events point to features not drawn (Nicholas V's Trevi basin of 1453, the Acqua Pia fountain of 1870).
- Era palettes for the medieval eras use the culture defaults; the modern eras share Rome's ochre and terracotta.
