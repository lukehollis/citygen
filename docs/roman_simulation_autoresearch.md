# Ancient Rome Living-City Simulation — Historical & Demographic Autoresearch Dossier

This dossier grounds the multi-generational Roman population, lifespan/mortality curves, family structures, onomastics, *horae* daily plans, and building/room evolution mechanics in peer-reviewed historical scholarship and live museum/encyclopedic sources.

## Verified Primary & Scholarly Sources (Retrieved via OpenAlex, Met Museum Open Access, Wikipedia & Wikidata)

> Note: OpenAlex scholarly metadata was queried via `literature-search-openalex` (terms at https://help.openalex.org/). Always check individual paper licenses for reuse restrictions.

1. **Jeremy Hartnett (2017)**, *The Roman Street: Urban Life and Society in Pompeii, Herculaneum, and Rome*, Cambridge University Press — https://doi.org/10.1017/9781316226438 (178 citations)
2. **Cameron Hawkins (2016)**, *Roman Artisans and the Urban Economy*, Cambridge University Press — https://doi.org/10.1017/cbo9781316335888 (177 citations)
3. **Andrew Wallace-Hadrill (1990)**, *The social spread of Roman luxury: sampling Pompeii and Herculaneum*, Papers of the British School at Rome — https://doi.org/10.1017/s0068246200011636 (105 citations)
4. **Ine Jacobs (2012)**, *The creation of the Late Antique city*, Byzantion — https://doi.org/10.2143/byz.82.0.2174087 (99 citations)
5. **Hélène Dessales (2008)**, *Des usages de l'eau aux évaluations démographiques: L'exemple de Pompéi*, Histoire urbaine — https://doi.org/10.3917/rhu.022.0027 (73 citations)
6. **J. Theodore Peña & Myles McCallum (2009)**, *The Production and Distribution of Pottery at Pompeii*, American Journal of Archaeology — https://doi.org/10.3764/aja.113.2.165 (62 citations)
7. **Myles Lavan (2019)**, *The Army and the Spread of Roman Citizenship*, Journal of Roman Studies — https://doi.org/10.1017/s0075435819000662 (61 citations)
8. **Ulrike Roth (2010)**, *Peculium, Freedom, Citizenship*, Bulletin of the Institute of Classical Studies — https://doi.org/10.1111/j.2041-5370.2010.tb00103.x (51 citations)
9. **Hendrik W. Dey (2019)**, *Politics, Patronage and the Transmission of Construction Techniques in Early Medieval Rome, c. 650–750*, Papers of the British School at Rome — https://doi.org/10.1017/s0068246218000363 (47 citations)
10. **Laura Nissin (2016)**, *Sleeping Culture in Roman Literary Sources*, Arctos — https://doi.org/10.71390/arctos.85016 (36 citations)
11. **Edmund Thomas (2017)**, *The Cult Statues of the Pantheon*, Journal of Roman Studies — https://doi.org/10.1017/s0075435817000314 (34 citations)
12. **Willem M. Jongman (2002)**, *The Roman Economy: From Cities to Empire* — https://doi.org/10.1163/9789004401624_006 (34 citations)
13. **Kristof Vermote (2016)**, *The macula servitutis of Roman freedmen* — https://doi.org/10.3406/rbph.2016.8877 (19 citations)
14. **Lindsay Rae Penner (2013)**, *The Epigraphic Habits of the Slaves and Freed Slaves of the Julio-Claudian Households* — https://doi.org/10.11575/prism/28131 (19 citations)
15. **Richard Gamauf (2023)**, *Dispensator: The Social Profile of a Servile Profession* — https://doi.org/10.1515/9783110987195-005 (9 citations)
16. **Tuomo Nuorluoto (2023)**, *Latin Female Cognomina. A Study on the Personal Names of Roman Women* — https://doi.org/10.54572/ssc.657 (8 citations)
17. **Gaia Gianni (2024)**, *All in the Family: Childhood and Fictive Kinship in Roman Society* — https://doi.org/10.3998/mpub.12705608 (4 citations)
18. **Live Museum & Encyclopedic Dossiers** (`scratch/roman-simulation-research/`):
    - Wikipedia & Wikidata Q272851 (*Roman naming conventions*), *Demography of the Roman Empire*, *Family in ancient Rome*, *Roman timekeeping*, *Insula (building)*.
    - Met Museum Open Access Roman family funerary reliefs (`MET #01–#03`) and Wikimedia Commons architectural plans (`Domus of Livia`, `Terme di Nettuno` at Ostia, Onesimos family funerary relief).

---

## Core Historical Simulation Rules

### 1. Roman Mortality, Lifespans & Event Shocks
- **Life expectancy at birth ($e_0$):** 22–30 years in urban Rome (Coale-Demeny Model West Level 3–4; ~25–30% mortality in year 1, ~38–44% before age 5).
- **Conditional adult survival:** Once surviving to age 5, citizens commonly lived to **45–68**; elite patricians/equestrians with clean aqueduct water and suburban *villae* frequently reached **58–82**.
- **Historical mortality waves (synced to `rome.json` `timeline.events`):**
  - `-390 BCE`: Gallic sack of Rome
  - `-218 to -201 BCE`: Second Punic War casualty shock (young adult males)
  - `64 CE`: Great Fire of Rome (Subura, Palatine, Circus Maximus)
  - `165–180 CE`: Antonine Plague (~15–25% urban mortality shock)
  - `249–262 CE`: Plague of Cyprian
  - `410 CE` & `455 CE`: Visigothic & Vandal sacks of Rome
  - `537–554 CE`: Gothic Wars, aqueduct cutting & Plague of Justinian
  - `1348 CE`: Black Death; `1527 CE`: Sack of Rome

### 2. Roman Family, Marriage, Kinship & Freedmen (*Familia*, *Domus*, *Gens*)
- **Marriage ages:** Women 15–22 (elite 15–18, non-elite 17–22); men 24–32 (elite 24–28, non-elite 26–32). High remarriage rate upon widowhood; elite *adoptio* to preserve agnatic *gentes*.
- **Women's nomenclature:** Married Roman women **kept their father's feminine *nomen*** (e.g., *Cornelia Secunda* married to *Lucius Valerius Rufus*); legitimate children inherited the father's *nomen*.
- **Onomastic evolution across Rome's timeline:**
  - `-1000 to -625 BCE` (Iron Age): Single personal Latin/Sabine/Etruscan names + emerging patronymic *nomina*.
  - `-625 to -133 BCE` (Archaic–Middle Republic): *Praenomen* + *nomen* (*cognomen* mainly patrician/nobility); women by feminine *nomen* + *Maior/Minor/Prima/Secunda/Tertia*.
  - `-133 BCE to 212 CE` (Late Republic–High Empire): Classic *tria nomina* (*praenomen + nomen + cognomen*), filiation (`M. f.`), freedmen taking patron's *praenomen + nomen* + personal/Greek *cognomen* (`L. Cornelius Alexander`), enslaved persons bearing single names tied to household (`Eros, servus Corneliorum`).
  - `212 to 476 CE` (Post-*Constitutio Antoniniana* & Late Antiquity): Decline of *praenomen*; massive spread of *Aurelius/Aurelia* and (4th c.) *Flavius/Flavia* status marker; rise of single personal/Christian *signa* (*Petrus, Paulus, Agape, Laurentius, Constantia*).
  - `476 to 1420 CE` (Ostrogothic/Byzantine & Medieval): Transition to Italian single baptismal names + patronymic (`di Pietro`) or baronial clan (*Frangipane, Colonna, Orsini, Conti, Pierleoni*).

### 3. Roman *Horae* Daily Schedule & Mandatory Real Interiors
- Every resident follows a deterministic, age-, sex-, class-, occupation-, and era-appropriate 24-hour itinerary (`[0..24)`, zero gaps/overlaps) where **every stop resolves to a real building (`lot:<idx>` or `site:<id>`), floor, and labeled room**:
  - **02:00–05:30 (*Gallicinium–Diluculum*)**: Bakers (*pistores*) mill & bake in the *pistrinum*; *Lex Iulia Municipalis* (post-45 BCE) nocturnal wagon freight between *Emporium*/gates and *horrea*/*tabernae*; *vigiles* (post-6 CE) patrol.
  - **05:30–08:00 (*Hora I–II*)**: Wake in *cubiculum*/*cenaculum*, *lararium* offering (or morning prayer post-313 CE), *salutatio* in patron's *atrium*/*tablinum*, school departure (*ludus litterarius*), unshuttering *tabernae*.
  - **08:00–11:30 (*Hora III–V*)**: *Negotium* — *Curia*, judicial *basilicae*, *macellum*, *horrea*, workshops, domestic *atrium* weaving & market errands, temple *cella*/*pronaos* rites.
  - **11:30–13:30 (*Hora VI–VII*)**: *Prandium* at *thermopolium* or home, brief *meridiatio* rest.
  - **13:30–16:30 (*Hora VIII–IX*)**: *Thermae* bathing circuit (*palaestra → apodyterium → tepidarium → caldarium → frigidarium*), games (*Circus Maximus*, *Colosseum*, theaters), *porticus* strolls, afternoon craft work.
  - **16:30–20:30 (*Hora X–XII*)**: *Cena* in *triclinium*, *cenaculum*, or *caupona*, evening domestic life, Christian *vesperae*.
  - **20:30–05:30 (*Nox*)**: Sleep in home bedroom (*cubiculum*/*cenaculum*), except night watch (*vigiles*) and nocturnal cartage.

### 4. Building & Room Purpose Evolution Over Time
- **Every room in every lot and landmark is individually labeled (Latin + English) and tracks its functional transformation over time**:
  - Republican single-family *domus* subdivide into Imperial *cenacula* apartments during peak population (50–250 CE), add Christian *oratoria* (313–476 CE), and contract into ground-floor dwellings + abandoned upper store lofts (*cella deserta*) during Late Antique depopulation (410–600 CE).
  - Ground-floor *tabernae* rotate trades across centuries (*taberna lanaria → unguentaria → thermopolium → pistrinum → medieval forno/bottega*).
  - Pagan temples operate for cult sacrifice until 391 CE (*Edict of Theodosius*), become shuttered *templa clausa* (391–520 CE), and select sanctuaries convert into Christian churches (*narthex, navis, presbyterium*) from the 6th century onward.
  - Baths (*thermae*) thrive while aqueducts run, then contract into stone quarries/workshops after the 537 CE Gothic siege cuts the aqueducts.
