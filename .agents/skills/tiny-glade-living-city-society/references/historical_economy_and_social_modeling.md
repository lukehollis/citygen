# Historical Economy, Calendar & Social Modeling Reference

Scholarly anchors and exact era matrices for procedural Roman and historical living-city economies (`romanCalendar.ts`, `dayPlan.ts`, `livingWorld.ts`).

## 1. Multi-Century Institutional Matrix

| Period | Year Range | Monetary / Exchange Regime | Daily Rhythm & Calendar | Civic / Political Factions | Neighborhood Unit | Forbidden Anachronisms |
|---|---|---|---|---|---|---|
| **Iron Age Hill Villages** | `-1000 .. -626` | Pure pastoral barter (`spelt measures`, `salt cakes`) | Seasonal pastoral cycle + Tiber ford barter days + hill-clan hearth rites | Palatine Clan, Quirinal Sabine Clan, Velian Herdsmen, Esquiline Hearth-Kin | `Pagus` (hill settlement) | Any coins (`HS`, `asses`, `denarii`), baths (`gym`), strigils, *annona*, *sportula*, bankers, insula rent, *salutatio* |
| **Archaic & Early Republic** | `-625 .. -265` | `aes_rude` (weighed rough bronze bullion, *librae aeris* / *unciae*) | 8-day *Nundinae* (`A–H`), *Ludi*, *Dies Fasti/Nefasti* | Patrician Curia, Plebeian Assembly, Pontifical College | `Vicus · Lares Compitales` | *Annona* tokens (begins 123 BCE), public *thermae* baths (before -264), Christian liturgy |
| **Middle Republic** | `-264 .. -134` | `aes_grave` (-269..-212) → `imperial_hs` (denarius/sestertius from -211) | 8-day *Nundinae* (courts open post-287 BCE *Lex Hortensia*), *Ludi* | Patrician Curia, Plebeian Assembly, Tiber Merchant Syndicate | `Vicus · Lares Compitales` | *Annona* tokens (before -123), Christian basilicas |
| **Late Republic** | `-133 .. -28` | Republican Denarius & Sestertius (`imperial_hs`) | 8-day *Nundinae*, *Ludi*, seasonal *horae* | `Optimates` vs `Populares` | `Vicus · Lares Compitales` | Christian basilicas, Imperial solidus |
| **High & Crisis Empire** | `-27 .. 311` | `imperial_hs` (-27..273, inflation 1.45× in 193+, 2.4× in 235+) → `diocletian_dc` (274..311, 32× nominal) | 8-day *Nundinae*, *Ludi Romani/Apollinares/Megalenses/Saturnalia*, *Mare Clausum* | Circus Factions: `Veneta` (Blues), `Prasina` (Greens), `Russata` (Reds), `Albata` (Whites) | `Vicus · Lares Compitales` | Medieval *Arti*, Colonna/Orsini |
| **Late Antiquity** | `312 .. 549` | `solidus` (Gold Solidus & Folles; `1 solidus ≈ 288 folles`) | 8-day cycle transitioning to Christian feast days (`>= 391 CE`), *Mare Clausum* | Circus Factions (`Veneta`/`Prasina` dominant) | `Titulus Parish` (`>= 391 CE`) | Pagan sacrifices (`>= 391 CE`); wet baths, strigils, *annona* (`>= 537 CE` Gothic aqueduct cut) |
| **Medieval Rome** | `550 .. 1419` | `medieval_denari` (`12 denari = 1 soldo`, `20 soldi = 1 lira`; florins post-1252) | 7-day Christian feast calendar + weekly Capitol/Campo market + *Via Francigena* pilgrimage | `House Colonna`, `House Orsini`, `Papal Curia`, `Roman Commune (Popolo)` | `Rione` (`Monti`, `Trastevere`, `Ponte`, `Parione`, `Regola`, `Campitelli`, `Borgo`) | Classical *thermae* baths, strigils, *annona* tokens, classical *salutatio*, Circus factions, pagan altars |

## 2. Variable Seasonal Roman *Horae* & *Mare Clausum*

Ancient Romans divided daylight (sunrise to sunset) into exactly 12 *horae* year-round:
- **Spring (`Ver`):** `dawn = 6.0`, `dusk = 18.0` → `60 min` daytime *hora*, `60 min` night *hora*.
- **Summer (`Aestas`):** `dawn = 4.6`, `dusk = 19.6` → `75 min` daytime *hora*, `45 min` night *hora*.
- **Autumn (`Autumnus`):** `dawn = 6.1`, `dusk = 17.9` → `59 min` daytime *hora*, `61 min` night *hora*.
- **Winter (`Hiems`):** `dawn = 7.4`, `dusk = 16.6` → `46 min` daytime *hora*, `74 min` night *hora*.

Piecewise-linear monotonic hour mapping (`scaleRomanHora`):
- `h ∈ [0, 6]` → `(h / 6) * dawnHour`
- `h ∈ [6, 18]` → `dawnHour + ((h - 6) / 12) * (duskHour - dawnHour)`
- `h ∈ [18, 24]` → `duskHour + ((h - 18) / 6) * (24 - duskHour)`

### *Mare Clausum* (Vegetius, *Epitoma Rei Militaris* IV.39)
- From roughly Nov 11 to Mar 10 (winter season for all post-Iron-Age eras), long-distance Mediterranean sea navigation halts due to winter gales.
- Engine effects:
  1. Maritime/Emporium carrier delivery waves (`grain`, `oil`, `wine`, `luxuries`, `stone`, `cloth`, `fish`) thin to `~52%` (`harborFlowMult = 0.52`).
  2. Initial shop stock for maritime goods starts leaner (`0.72×`).
  3. Shipped staple prices rise (`grainPriceMult ≈ 1.24–1.32`), increasing stockouts and weaving winter scarcity into street gossip and AI context.

## 3. Historical Price, Wage & Crisis Shock Anchors

Base accounting unit = `1 Imperial as` (`= 0.25 HS = 1/16 denarius`), anchored to Duncan-Jones (1982) and Scheidel (2010):
- Bread loaf (`panis quadratus`): `2 asses` (`0.5 HS`)
- Wine (`sextarius`) / hot tavern meal (`puls` + wine): `4 asses` (`1 HS`)
- Olive oil flask: `8 asses` (`2 HS`)
- Public bath admission (`balneaticum`): `1 as` (`0.25 HS`)
- Unskilled daily wage: `~15 asses` (`3.75 HS`); skilled artisan wage: `~26 asses` (`6.5 HS`)
- Classical morning `sportula` handout: `25 asses` (`6.25 HS`, Martial's canonical 100 *quadrantes*)

### Historical Crisis Multipliers (`HISTORICAL_CRISES`)
- `-390..-387` Gallic Sack (`1.85×`, grain `2.4×`, timber `1.9×`)
- `-218..-201` Second Punic War (`1.45×`, grain `1.8×`, metal `1.9×`)
- `64..67` Great Fire of Rome (`1.65×`, timber `2.2×`, stone `2.0×`, rent `1.6×`)
- `165..181` Antonine Plague (`1.40×`, plague labor scarcity raises wages `1.45×`)
- `249..263` Plague of Cyprian (`1.55×`, wages `1.45×`)
- `410..413` Visigothic Sack (`2.15×`, grain `2.6×`, bread `2.5×`)
- `455..458` Vandal Sack (`1.95×`, grain `2.3×`)
- `537..556` Gothic Wars & Aqueduct Cut (`2.25×`, water `3.0×`, grain `2.5×`, ends wet baths & *annona*)
- `1348..1351` Black Death (`1.70×`, wages `1.45×`)

## 4. Social Graph Edge Types, Faction Affinity & Era Population Scaling

- **Era demographic scaling in audits:** `Crowd` scales active population by `sqrt(pop(year) / peakPopInEra)`. Because historical cities undergo real demographic collapses (e.g. Rome dropping from ~1,000,000 in 117 CE to ~30,000–50,000 in the 550 CE Gothic Wars, and small Iron Age hill villages `< -625 BCE`), automated era gates must scale minimum active-citizen and scheduled-room floors to the era's true demographic curve (e.g. `>= 50` active simulated citizens for Iron Age / Gothic / Medieval depopulation vs `>= 100` for Republic & High Empire) instead of asserting a single Imperial crowd floor across all centuries.

All 11 relation types are strictly bidirectional and reference living agents only:
`patron ↔ client`, `kin ↔ kin`, `collegium ↔ collegium`, `coworker ↔ coworker`, `neighbor ↔ neighbor`, `regular ↔ regular`, `friend ↔ friend`, `creditor ↔ debtor`, `rival ↔ rival`.

Opposing historical factions (`Veneta` vs `Prasina`, `Optimates` vs `Populares`, `House Colonna` vs `House Orsini`, `Palatine Clan` vs `Quirinal Clan`) reduce edge affinity by `-14`, spawn authentic `rival` links at shared haunts, and drive tense encounter notes. Shared factions add `+8` affinity.
