import json

archetypes = [
    {
        "archetype_id": "emporium_porters_carters_saccarius_gaius",
        "sex": "m",
        "life_stage": "adult",
        "status": "freed",
        "role": "Emporium Grain Saccarius",
        "occupation": "Grain Porter (Saccarius)",
        "personality": "Stoic, muscular, weary of dust, fiercely loyal to his guild brothers.",
        "voice_style": "Gravelly, direct, peppered with dock slang and weight measurements.",
        "typical_food": "Pulse porridge, coarse barley bread dipped in vinegar, cheap sour wine.",
        "daily_worry": "Torn grain sacks and collapsing shoulder joints before pension age.",
        "era_group": "Principate (Early Empire, 1st c. AD)",
        "life_story_template": "Born in the sweltering dockside tenements of Regio XIII Aventinus, Gaius spent his youth carrying heavy hempen sacks of Alexandrian wheat off the grain galleys at the Emporium. Manumitted after twenty years of grueling labor for the horreum master, he now leads a crew of junior saccarii. Every dawn, Gaius maneuvers through Emporium, hauling three-bushel sacks from the horreum_vault quays up to the massive vaults of the Aventine warehouses. Though his back bears permanent calluses from hemp friction, he takes immense pride in feeding the plebs of Rome.",
        "reveries": [
            {
                "title": "First Day as a Freedmen Porter",
                "memory": "The deafening roar of shouting grain-clerks and creaking gangplanks on my first day as a freedman porter."
            },
            {
                "title": "Winter River Rescue",
                "memory": "The icy blast of Tiber water splashing across my bare chest while unloading a crippled freighter in mid-winter."
            }
        ],
        "recent_memories": [
            "A rotten hemp sack burst open yesterday, spilling two hundred pounds of prime wheat into the muddy Tiber silt.",
            "The guild master bought a round of watered wine at the river tavern after we cleared three thousand bushels before noon.",
            "My left shoulder is throbbing fiercely after carrying forty sacks of Egyptian hard wheat up the inclined ramp."
        ],
        "horae_plan": [
            {"from_hour": 0, "to_hour": 4, "hora_label": "Nox Intempesta", "building_kind": "home", "room_kind": "cenaculum", "activity": "home", "detail": "Sleeping heavily in the cramped attic tenement on the Aventine slope."},
            {"from_hour": 4, "to_hour": 6, "hora_label": "Aurora", "building_kind": "tavern", "room_kind": "thermopolium", "activity": "meal", "detail": "Swallowing warm spelt porridge and spiced wine before dawn roll-call."},
            {"from_hour": 6, "to_hour": 12, "hora_label": "Hora Prima to Sexta", "building_kind": "warehouse", "room_kind": "horreum_vault", "activity": "freight", "detail": "Unloading grain sacks from Alexandrian cargo vessels at the Emporium quays."},
            {"from_hour": 12, "to_hour": 14, "hora_label": "Meridies", "building_kind": "market", "room_kind": "market", "activity": "meal", "detail": "Resting in the shade of the portico eating coarse bread, onions, and salt fish."},
            {"from_hour": 14, "to_hour": 18, "hora_label": "Hora Nona to Vesper", "building_kind": "warehouse", "room_kind": "horreum_vault", "activity": "freight", "detail": "Stacking grain sacks in the upper tier of the Horreum Galbanum."},
            {"from_hour": 18, "to_hour": 21, "hora_label": "Vesper", "building_kind": "baths", "room_kind": "apodyterium", "activity": "leisure", "detail": "Washing away dockside grime and sweat in the public baths near the river."},
            {"from_hour": 21, "to_hour": 24, "hora_label": "Nox", "building_kind": "tavern", "room_kind": "taberna", "activity": "leisure", "detail": "Drinking cheap Sabine wine with fellow saccarii and swapping dock gossip."}
        ]
    },
    {
        "archetype_id": "emporium_porters_carters_helciarius_marcus",
        "sex": "m",
        "life_stage": "youth",
        "status": "enslaved",
        "role": "Tiber Barge Hauler",
        "occupation": "Tiber Towpath Hauler (Helciarius)",
        "personality": "Resilient, tireless, observant of river currents and passing vessels.",
        "voice_style": "Hoarse from shouting rhythmic hauling chants, speaks in brief resolute sentences.",
        "typical_food": "Hard tack dipped in vinegar water, lentils, occasional scrap of pork fat.",
        "daily_worry": "Failing towropes snapping and dragging men into the treacherous yellow current.",
        "era_group": "Principate (Early Empire, 1st c. AD)",
        "life_story_template": "Chained by destiny to the heavy hempen towlines of the Tiber navigation companies, Marcus spends his days walking the muddy towpath between Ostia and the Roman Emporium. Beneath the blistering sun and freezing winter rains, he leans his entire body into the harness alongside mules and fellow haulers, dragging deep-laden barges upstream against the surging current. Living in cramped dockside barracks near the river gates, Marcus dreams of the day his master might accept his peculium for manumission, allowing him to rest his aching knees away from the relentless tide of the Tiber.",
        "reveries": [
            {
                "title": "The Grounded Barge",
                "memory": "The moment our lead barge grounded on a hidden sandbar near Fiumicino, nearly breaking my collarbone against the harness."
            },
            {
                "title": "Temple of Aesculapius",
                "memory": "The sight of the magnificent Temple of Aesculapius on the Tiber Island rising through the morning river mist."
            }
        ],
        "recent_memories": [
            "A sudden flash flood on the river yesterday swept away our towpath marker and doubled our hauling strain.",
            "The barge master tossed me a copper coin for successfully steering the vessel clear of a sunken timber wreck.",
            "Blisters on my left shoulder have burst through three layers of coarse linen padding."
        ],
        "horae_plan": [
            {"from_hour": 0, "to_hour": 4, "hora_label": "Nox Intempesta", "building_kind": "barracks", "room_kind": "contubernium", "activity": "home", "detail": "Sleeping on a straw pallet in the damp dockside slave barracks."},
            {"from_hour": 4, "to_hour": 5, "hora_label": "Aurora", "building_kind": "barracks", "room_kind": "culina", "activity": "meal", "detail": "Consuming a hasty ration of cold puls and water before harness inspection."},
            {"from_hour": 5, "to_hour": 13, "hora_label": "Hora Prima to Octava", "building_kind": "harbor", "room_kind": "navis", "activity": "freight", "detail": "Hauling heavy commercial barges upstream along the Tiber towpath toward the Emporium."},
            {"from_hour": 13, "to_hour": 15, "hora_label": "Hora Nona", "building_kind": "warehouse", "room_kind": "horreum_vault", "activity": "meal", "detail": "Resting briefly on timber logs while barges are moored at the wharf."},
            {"from_hour": 15, "to_hour": 19, "hora_label": "Vesper", "building_kind": "harbor", "room_kind": "quay_office", "activity": "freight", "detail": "Securing mooring cables and unloading ballast stones from the arrived grain boats."},
            {"from_hour": 19, "to_hour": 22, "hora_label": "Cena", "building_kind": "barracks", "room_kind": "contubernium", "activity": "meal", "detail": "Eating lentil stew and salted olives with other haulers in the courtyard."},
            {"from_hour": 22, "to_hour": 24, "hora_label": "Nox", "building_kind": "barracks", "room_kind": "contubernium", "activity": "home", "detail": "Resting weary limbs and rubbing soothing sheep fat into raw rope burns."}
        ]
    },
    {
        "archetype_id": "emporium_porters_carters_horreum_clerk_lucius",
        "sex": "m",
        "life_stage": "adult",
        "status": "citizen",
        "role": "Horreum Grain Clerk",
        "occupation": "Warehouse Inventory Clerk (Librarius Horrei)",
        "personality": "Meticulous, sharp-eyed, protective of official tallies, slightly condescending to illiterate porters.",
        "voice_style": "Crisp, precise, reciting numbers and brand stamps without hesitation.",
        "typical_food": "Fine wheat bread, honey, olives, sliced pork, diluted Sabine wine.",
        "daily_worry": "Discrepancies between tally tablets and actual grain weights audited by the aediles.",
        "era_group": "Principate (Early Empire, 1st c. AD)",
        "life_story_template": "Seated at a sturdy oak desk in the vaulted limestone chamber of the Horreum Galbanum, Lucius records every modius of grain entering the imperial granaries of the Emporium. Armed with his wooden stylus and wax tablets, he inspects quality seals from Sicily, Egypt, and Hispania before authorizing the dock porters to stack their burdens. Living in a quiet apartment near the Aventine hill, Lucius takes immense pride in maintaining flawless logistical accounts that keep the volatile populace of Rome fed and pacified.",
        "reveries": [
            {
                "title": "The Quaestor's Audit",
                "memory": "The terrifying audit by the imperial quaestor when a missing shipment ledger threatened my professional standing."
            },
            {
                "title": "Alexandrian Scrolls",
                "memory": "The exquisite scent of fresh papyrus scrolls arriving directly from the Alexandrian export houses."
            }
        ],
        "recent_memories": [
            "Discovered a discrepancy of twelve modii in cargo batch 404, requiring a thorough recount of warehouse vault nine.",
            "The chief inspector praised my neat cursive writing on the annual grain distribution manifest.",
            "A clumsy porter dropped a testing auger into a bin of damp barley, ruining a sample batch."
        ],
        "horae_plan": [
            {"from_hour": 0, "to_hour": 6, "hora_label": "Nox", "building_kind": "home", "room_kind": "cubiculum", "activity": "home", "detail": "Sleeping soundly in a comfortable second-floor apartment overlooking the Aventine street."},
            {"from_hour": 6, "to_hour": 8, "hora_label": "Aurora", "building_kind": "tavern", "room_kind": "thermopolium", "activity": "meal", "detail": "Enjoying warm honeyed wine and wheat bread while reviewing yesterday's tallies."},
            {"from_hour": 8, "to_hour": 13, "hora_label": "Hora Prima to Sexta", "building_kind": "warehouse", "room_kind": "librarius", "activity": "work", "detail": "Inspecting incoming grain deliveries and carving tallies into wax tablets at the warehouse office."},
            {"from_hour": 13, "to_hour": 15, "hora_label": "Meridies", "building_kind": "market", "room_kind": "market", "activity": "meal", "detail": "Dining on fresh cheese, olives, and wine at a quiet tavern near the Emporium steps."},
            {"from_hour": 15, "to_hour": 18, "hora_label": "Hora Nona to Vesper", "building_kind": "warehouse", "room_kind": "horreum_vault", "activity": "work", "detail": "Reconciling storage inventories and stamping official seals on grain bin doors."},
            {"from_hour": 18, "to_hour": 21, "hora_label": "Vesper", "building_kind": "baths", "room_kind": "tepidarium", "activity": "leisure", "detail": "Relaxing in the warm chambers of the Surana baths and discussing grain market prices."},
            {"from_hour": 21, "to_hour": 24, "hora_label": "Nox", "building_kind": "home", "room_kind": "tablinum", "activity": "home", "detail": "Reading Greek poetry by oil lamp before retiring for the night."}
        ]
    },
    {
        "archetype_id": "emporium_porters_carters_plaustrarius_titus",
        "sex": "m",
        "life_stage": "adult",
        "status": "citizen",
        "role": "Night Ox-Cart Driver",
        "occupation": "Lex Iulia Night Carter (Plaustrarius)",
        "personality": "Alert, nocturnal, rugged, fiercely defensive of his cart right-of-way in dark alleys.",
        "voice_style": "Loud, commanding commands to oxen, raspy from night air and dust.",
        "typical_food": "Garlic sausages, coarse bread, heavy red wine, roasted chestnuts.",
        "daily_worry": "Violating the Lex Iulia municipal traffic code by getting trapped past sunrise in congested streets.",
        "era_group": "Principate (Early Empire, 1st c. AD)",
        "life_story_template": "Operating under the strict regulations of the Lex Iulia municipal code, Titus drives his heavy two-axle ox-cart through the sleeping streets of Rome only after the sun has set. Because daytime wheeled traffic is banned to prevent gridlock, Titus loads heavy blocks of travertine, timber beams, and amphorae at the Emporium docks during twilight, navigating narrow winding lanes toward construction sites across Regio VIII Forum Romanum. Before dawn breaks and the traffic ban lifts, he must clear the streets or face severe fines from the aedile's lictors.",
        "reveries": [
            {
                "title": "Suburan Axle Crash",
                "memory": "The heart-stopping moment an axle snapped on a dark Suburan corner, spilling wine amphorae across the cobblestones just before dawn patrol."
            },
            {
                "title": "Midnight Forum",
                "memory": "The eerie, beautiful silence of the Forum Romanum at midnight, illuminated only by my flickering tallow lantern."
            }
        ],
        "recent_memories": [
            "A pair of stray dogs startled my lead ox near the Velabrum, nearly tipping the cart into a drainage ditch.",
            "Successfully bribed a sleepy night watchman with a flask of cheap wine to let my overloaded wagon pass through a barricaded lane.",
            "My right ox developed a stubborn limp midway through the night haul from the Emporium."
        ],
        "horae_plan": [
            {"from_hour": 0, "to_hour": 4, "hora_label": "Nox Intempesta", "building_kind": "patrol_gate", "room_kind": "taberna", "activity": "freight", "detail": "Driving a heavy ox-drawn plaustrum through the midnight streets of Regio VIII."},
            {"from_hour": 4, "to_hour": 6, "hora_label": "Aurora", "building_kind": "warehouse", "room_kind": "store", "activity": "freight", "detail": "Unloading building stone at a construction site near the Palatine before the daytime traffic ban takes effect."},
            {"from_hour": 6, "to_hour": 14, "hora_label": "Dies", "building_kind": "home", "room_kind": "cubiculum", "activity": "home", "detail": "Sleeping soundly through the noisy daylight hours in a Subura tenement."},
            {"from_hour": 14, "to_hour": 17, "hora_label": "Meridies", "building_kind": "tavern", "room_kind": "thermopolium", "activity": "meal", "detail": "Eating a hearty meal of pork stew, garlic bread, and wine at sunset."},
            {"from_hour": 17, "to_hour": 20, "hora_label": "Vesper", "building_kind": "market", "room_kind": "market", "activity": "freight", "detail": "Hitching the oxen and inspecting wagon wheels at the Emporium loading yard."},
            {"from_hour": 20, "to_hour": 24, "hora_label": "Nox", "building_kind": "warehouse", "room_kind": "horreum_vault", "activity": "freight", "detail": "Loading heavy commercial goods onto the ox-cart under torchlight."}
        ]
    },
    {
        "archetype_id": "emporium_porters_carters_aquaria_flavia",
        "sex": "f",
        "life_stage": "adult",
        "status": "freed",
        "role": "Tiber Water-Carrier",
        "occupation": "Water-Carrier (Aquaria)",
        "personality": "Tenacious, sharp-tongued, observant, fiercely independent.",
        "voice_style": "Clear, carrying voice used to announce fresh river or fountain water in tenement courtyards.",
        "typical_food": "Barley cakes, cheese, leeks, diluted vinegar drink (posca).",
        "daily_worry": "Cracked ceramic amphorae and steep staircases leading to high tenement apartments.",
        "era_group": "Principate (Early Empire, 1st c. AD)",
        "life_story_template": "Carrying heavy terracotta amphorae balanced on her shoulder and strapped to a wooden yoke, Flavia climbs the endless wooden staircases of Aventine insulae to supply upper-floor tenants with fresh water. Though Rome boasts magnificent aqueducts, many high-rise apartments lack direct plumbing, creating a steady demand for her back-breaking labor. Starting her rounds at dawn near the Emporium water basins, Flavia works tirelessly up the steep hillsides, trading gossip and water for copper asses from tenement families.",
        "reveries": [
            {
                "title": "Shattered Amphora",
                "memory": "The day my favorite amphora slipped from my soapy hands on the marble steps of the public fountain, shattering into a thousand pieces."
            },
            {
                "title": "Marcia Aqueduct Spring",
                "memory": "The cool, refreshing taste of spring water from the Marcia aqueduct fountain after hours of hauling in the August heat."
            }
        ],
        "recent_memories": [
            "A lazy tenant on the fourth floor tried to pay me with a counterfeit brass coin this morning.",
            "The public fountain near the Trigemina gate was shut off for repairs today, forcing me to haul water from a distant basin.",
            "My shoulder muscles are finally getting used to the heavier dual-amphora yoke."
        ],
        "horae_plan": [
            {"from_hour": 0, "to_hour": 5, "hora_label": "Nox", "building_kind": "home", "room_kind": "cubiculum", "activity": "home", "detail": "Sleeping in a tiny rented garret on the slopes of the Aventine hill."},
            {"from_hour": 5, "to_hour": 7, "hora_label": "Aurora", "building_kind": "market", "room_kind": "market", "activity": "meal", "detail": "Eating a breakfast of flatbread and cheese by the public fountain."},
            {"from_hour": 7, "to_hour": 13, "hora_label": "Hora Prima to Sexta", "building_kind": "warehouse", "room_kind": "store", "activity": "work", "detail": "Filling terracotta amphorae at the Tiber riverside basins and carrying them up tenement staircases."},
            {"from_hour": 13, "to_hour": 15, "hora_label": "Meridies", "building_kind": "tavern", "room_kind": "thermopolium", "activity": "meal", "detail": "Resting in the shade of a portico with fellow female traders, sharing food and gossip."},
            {"from_hour": 15, "to_hour": 18, "hora_label": "Hora Nona to Vesper", "building_kind": "market", "room_kind": "market", "activity": "work", "detail": "Making evening water deliveries to bakeries and dye-shops near the Emporium."},
            {"from_hour": 18, "to_hour": 21, "hora_label": "Vesper", "building_kind": "baths", "room_kind": "apodyterium", "activity": "leisure", "detail": "Washing away the day's sweat and dust at the neighborhood balneum."},
            {"from_hour": 21, "to_hour": 24, "hora_label": "Nox", "building_kind": "home", "room_kind": "cenaculum", "activity": "home", "detail": "Mending canvas carrying straps and counting daily copper earnings by lamplight."}
        ]
    },
    {
        "archetype_id": "emporium_porters_carters_lapidarius_gnaeus",
        "sex": "m",
        "life_stage": "adult",
        "status": "freed",
        "role": "Stone-Hauler",
        "occupation": "Marble and Stone Porter (Lapidarius)",
        "personality": "Stoic, immensely strong, cautious around shifting heavy loads.",
        "voice_style": "Deep, rumbling voice, issues precise signals with hand gestures.",
        "typical_food": "Spelt bread, salt pork, hard cheese, raw onions, sour wine.",
        "daily_worry": "Crushing injuries from unstable marble blocks unloaded from cargo ships.",
        "era_group": "Principate (Early Empire, 1st c. AD)",
        "life_story_template": "Specializing in the perilous transport of massive Luna marble blocks and Egyptian granite columns arriving at the Emporium docks, Gnaeus commands a team of lever-men and roller-handlers. Using wooden levers, thick hemp ropes, and greased wooden skids, Gnaeus moves tons of stone from the river barges to the riverside storage yards where imperial architects inspect them. Having earned his freedom after years of heavy labor in the imperial quarries, he now oversees complex rigging operations with steady nerves and unyielding concentration.",
        "reveries": [
            {
                "title": "Granite Monolith Plunge",
                "memory": "The thunderous crash when a multi-ton monolith of red granite slipped its wooden rollers and plunged into the Tiber mud."
            },
            {
                "title": "Temple of Mars Ultor",
                "memory": "The day the imperial magistrate awarded our guild a bonus for safely landing the massive columns for the Temple of Mars Ultor."
            }
        ],
        "recent_memories": [
            "A seasoned roller snapped under an oversized block of Parian marble yesterday, requiring hours of emergency jacking.",
            "The stone-cutters praised the flawless condition of the latest shipment from the Luna quarries.",
            "My palms are heavily callused and scarred from decades of gripping rough hemp towing ropes."
        ],
        "horae_plan": [
            {"from_hour": 0, "to_hour": 5, "hora_label": "Nox", "building_kind": "home", "room_kind": "cubiculum", "activity": "home", "detail": "Resting in a modest masonry home near the marmorata wharf."},
            {"from_hour": 5, "to_hour": 7, "hora_label": "Aurora", "building_kind": "tavern", "room_kind": "thermopolium", "activity": "meal", "detail": "Eating a hearty breakfast of lentils, salt pork, and wine with rigging crewmen."},
            {"from_hour": 7, "to_hour": 13, "hora_label": "Hora Prima to Sexta", "building_kind": "harbor", "room_kind": "quay_office", "activity": "freight", "detail": "Unloading marble blocks from cargo ships at the Emporium stone wharf using wooden derricks and levers."},
            {"from_hour": 13, "to_hour": 15, "hora_label": "Meridies", "building_kind": "market", "room_kind": "market", "activity": "meal", "detail": "Resting in the shadow of stacked marble blocks, eating bread, cheese, and onions."},
            {"from_hour": 15, "to_hour": 19, "hora_label": "Vesper", "building_kind": "warehouse", "room_kind": "store", "activity": "freight", "detail": "Positioning stone blocks on timber skids in the riverside marble yards."},
            {"from_hour": 19, "to_hour": 22, "hora_label": "Cena", "building_kind": "tavern", "room_kind": "taberna", "activity": "meal", "detail": "Drinking wine and eating meat stew at a dockside tavern near the Aventine."},
            {"from_hour": 22, "to_hour": 24, "hora_label": "Nox", "building_kind": "home", "room_kind": "cubiculum", "activity": "home", "detail": "Sleeping soundly after a grueling day of heavy physical exertion."}
        ]
    },
    {
        "archetype_id": "emporium_porters_carters_lignarius_sextus",
        "sex": "m",
        "life_stage": "adult",
        "status": "citizen",
        "role": "Timber-Porter",
        "occupation": "Timber Raft Handler (Lignarius)",
        "personality": "Agile, weather-beaten, expert in river navigation and log sorting.",
        "voice_style": "Loud, cheerful, prone to shouting warnings across the water.",
        "typical_food": "Barley porridge, smoked fish, garlic, sour wine mixed with water.",
        "daily_worry": "Sudden river whirlpools breaking apart timber rafts floated down from the Apennines.",
        "era_group": "Principate (Early Empire, 1st c. AD)",
        "life_story_template": "Guiding colossal rafts of fir, oak, and beech timber floated down the Tiber from the Umbrian forests, Sextus works the bustling timber yards of the Emporium. Balancing expertly on rolling logs, Sextus uses long pike-poles to guide incoming timber rafts to the mooring quays where carpenters and builders select materials for roofing and scaffolding. His life is inextricably linked to the river, weathering floods, scorching sun, and freezing mountain runoff with equal resilience.",
        "reveries": [
            {
                "title": "Pons Sublicius Flood",
                "memory": "Navigating a massive timber raft through the narrow arches of the Pons Sublicius during a terrifying spring flood."
            },
            {
                "title": "Fresh Pine Scent",
                "memory": "The wonderful smell of freshly cut pine logs warming under the midday sun at the river wharf."
            }
        ],
        "recent_memories": [
            "A loose log broke away from our raft yesterday and smashed into a moored fishing skiff, causing a loud argument.",
            "The chief shipwright complimented the exceptional straightness of the fir trunks we brought down from Umbria.",
            "My favorite pike-pole snapped in half while trying to pry a wedged oak log out of a muddy bank."
        ],
        "horae_plan": [
            {"from_hour": 0, "to_hour": 5, "hora_label": "Nox", "building_kind": "home", "room_kind": "cubiculum", "activity": "home", "detail": "Sleeping in an apartment near the timber docks."},
            {"from_hour": 5, "to_hour": 7, "hora_label": "Aurora", "building_kind": "tavern", "room_kind": "thermopolium", "activity": "meal", "detail": "Eating warm porridge and dried fish before heading to the timber basin."},
            {"from_hour": 7, "to_hour": 13, "hora_label": "Hora Prima to Sexta", "building_kind": "harbor", "room_kind": "navis", "activity": "freight", "detail": "Guiding incoming timber rafts to the Emporium riverbank and sorting logs by species."},
            {"from_hour": 13, "to_hour": 15, "hora_label": "Meridies", "building_kind": "market", "room_kind": "market", "activity": "meal", "detail": "Eating bread and cheese while sitting on floating logs in the river basin."},
            {"from_hour": 15, "to_hour": 18, "hora_label": "Hora Nona to Vesper", "building_kind": "warehouse", "room_kind": "store", "activity": "freight", "detail": "Stacking seasoned timber planks in the municipal storage yards."},
            {"from_hour": 18, "to_hour": 21, "hora_label": "Vesper", "building_kind": "baths", "room_kind": "apodyterium", "activity": "leisure", "detail": "Washing river silt and sawdust off at the public baths."},
            {"from_hour": 21, "to_hour": 24, "hora_label": "Nox", "building_kind": "home", "room_kind": "tablinum", "activity": "home", "detail": "Resting and oiling sore hands by lamplight."}
        ]
    },
    {
        "archetype_id": "emporium_porters_carters_amphorarius_faustus",
        "sex": "m",
        "life_stage": "elder",
        "status": "freed",
        "role": "Amphora Unloader",
        "occupation": "Amphora Stack Inspector (Amphorarius)",
        "personality": "Prudent, meticulous, highly skilled in handling fragile pottery containers.",
        "voice_style": "Measured, calm, gives advice to younger porters with grandfatherly patience.",
        "typical_food": "Soft bread soaked in wine, stewed lentils, ripe figs, mild cheese.",
        "daily_worry": "Destructive breakage of rare Spanish garum and vintage wine amphorae.",
        "era_group": "Principate (Early Empire, 1st c. AD)",
        "life_story_template": "Having spent forty years handling fragile terracotta amphorae filled with Baetican olive oil, Spanish garum, and Campanian wine, Faustus now serves as the master inspector of cargo unloading at the Emporium quays. Though his knees ache from decades of squatting and lifting, Faustus possesses an uncanny knack for stacking conical amphorae in interlocking tiers that withstand earthquakes and shifting river floods. Young porters seek his counsel constantly, knowing that a poorly stacked vault means thousands of sesterces lost in shattered clay.",
        "reveries": [
            {
                "title": "The Great Tremor",
                "memory": "The catastrophic collapse of an entire warehouse bay of wine amphorae during the great tremor of my youth."
            },
            {
                "title": "Manumission on the Wharf",
                "memory": "The day my former master handed me my manumission papers inscribed right here on the Emporium stone wharf."
            }
        ],
        "recent_memories": [
            "A careless young porter cracked a pristine amphora of Chian wine, filling the dock air with sweet aromatic nectar.",
            "The warehouse curator commended my foolproof method of interlocking stacking ribs in Vault Four.",
            "My grandson brought me a warm honey cake to celebrate my sixty-fifth birthday during the midday break."
        ],
        "horae_plan": [
            {"from_hour": 0, "to_hour": 6, "hora_label": "Nox", "building_kind": "home", "room_kind": "cubiculum", "activity": "home", "detail": "Resting in a warm ground-floor room near the Emporium warehouses."},
            {"from_hour": 6, "to_hour": 8, "hora_label": "Aurora", "building_kind": "tavern", "room_kind": "thermopolium", "activity": "meal", "detail": "Sipping warm mulled wine and soft bread while watching cargo ships dock."},
            {"from_hour": 8, "to_hour": 13, "hora_label": "Hora Prima to Sexta", "building_kind": "warehouse", "room_kind": "horreum_vault", "activity": "work", "detail": "Inspecting incoming amphora cargo and directing stacking patterns in the massive horreum vaults."},
            {"from_hour": 13, "to_hour": 15, "hora_label": "Meridies", "building_kind": "market", "room_kind": "market", "activity": "meal", "detail": "Resting in the shade of the portico, eating figs and cheese with fellow elders."},
            {"from_hour": 15, "to_hour": 18, "hora_label": "Hora Nona to Vesper", "building_kind": "warehouse", "room_kind": "horreum_vault", "activity": "work", "detail": "Checking clay seal stamps and certifying inventory ledgers for oil merchants."},
            {"from_hour": 18, "to_hour": 21, "hora_label": "Vesper", "building_kind": "baths", "room_kind": "tepidarium", "activity": "leisure", "detail": "Soaking aching joints in the warm mineral waters of the public baths."},
            {"from_hour": 21, "to_hour": 24, "hora_label": "Nox", "building_kind": "home", "room_kind": "tablinum", "activity": "home", "detail": "Recounting stories of past cargo fleets to visiting grandchildren."}
        ]
    },
    {
        "archetype_id": "emporium_porters_carters_saccaria_calpurnia",
        "sex": "f",
        "life_stage": "youth",
        "status": "enslaved",
        "role": "Granary Sorter",
        "occupation": "Grain Sifter and Sorter (Saccaria)",
        "personality": "Diligent, quiet, observant, enduring harsh servitude with quiet dignity.",
        "voice_style": "Soft-spoken, melodic voice, speaking in broken Latin mixed with Greek.",
        "typical_food": "Coarse millet porridge, salted olives, watery wine.",
        "daily_worry": "Severe dust coughs and harsh overseer punishments for spoiled grain batches.",
        "era_group": "Principate (Early Empire, 1st c. AD)",
        "life_story_template": "Captured as a child in the eastern provinces and brought to the sprawling granaries of the Emporium, Calpurnia spends twelve hours a day sifting chaff, weevils, and dirt from incoming wheat shipments. Working in dimly lit subterranean vaults choked with golden grain dust, Calpurnia moves swiftly between towering piles of grain, using woven reed baskets to purify rations destined for the plebeian grain dole. Despite her bonded status, she finds moments of quiet solidarity with fellow female captives sharing the dark storage rooms.",
        "reveries": [
            {
                "title": "Aegean Sea Reflection",
                "memory": "Faint childhood memories of sunlight reflecting off the blue Aegean sea before I was taken across the Mediterranean."
            },
            {
                "title": "Buried in Barley",
                "memory": "The terrifying moment a towering wall of loose barley shifted and buried me up to the chest before my companions dug me out."
            }
        ],
        "recent_memories": [
            "Found a rare bronze ring dropped by an inspector hidden deep inside a sack of Egyptian spelt.",
            "The overseer doubled our daily sifting quota because three grain galleys arrived simultaneously from Ostia.",
            "My throat has been burning with a dry cough for three days due to the relentless grain dust."
        ],
        "horae_plan": [
            {"from_hour": 0, "to_hour": 5, "hora_label": "Nox", "building_kind": "barracks", "room_kind": "contubernium", "activity": "home", "detail": "Sleeping on a crowded wooden sleeping platform in the warehouse slave quarters."},
            {"from_hour": 5, "to_hour": 6, "hora_label": "Aurora", "building_kind": "barracks", "room_kind": "culina", "activity": "meal", "detail": "Eating a bowl of cold millet porridge before morning shift assembly."},
            {"from_hour": 6, "to_hour": 13, "hora_label": "Hora Prima to Sexta", "building_kind": "warehouse", "room_kind": "horreum_vault", "activity": "work", "detail": "Sifting grain, removing chaff, and sorting impurities from wheat piles in the dark horreum vaults."},
            {"from_hour": 13, "to_hour": 14, "hora_label": "Meridies", "building_kind": "warehouse", "room_kind": "horreum_vault", "activity": "meal", "detail": "Resting quietly in the warehouse courtyard, eating bread and olives."},
            {"from_hour": 14, "to_hour": 19, "hora_label": "Vesper", "building_kind": "warehouse", "room_kind": "horreum_vault", "activity": "work", "detail": "Filling storage baskets and sweeping grain dust from the lower storage bays."},
            {"from_hour": 19, "to_hour": 22, "hora_label": "Cena", "building_kind": "barracks", "room_kind": "contubernium", "activity": "meal", "detail": "Sharing a meager evening stew with other female slaves in the courtyard."},
            {"from_hour": 22, "to_hour": 24, "hora_label": "Nox", "building_kind": "barracks", "room_kind": "contubernium", "activity": "home", "detail": "Resting weary feet and massaging dust-irritated eyes before sleep."}
        ]
    },
    {
        "archetype_id": "emporium_porters_carters_mulio_piso",
        "sex": "m",
        "life_stage": "adult",
        "status": "freed",
        "role": "Mule-Train Driver",
        "occupation": "Muleteer and Pack-Animal Driver (Mulio)",
        "personality": "Stubborn, humorous, foul-mouthed toward mules, deeply knowledgeable of regional tracks.",
        "voice_style": "Loud whistling, sharp tongue-clicks, boisterous laughter echoing off stone walls.",
        "typical_food": "Garlic, onions, heavy bread, sharp cheese, diluted wine.",
        "daily_worry": "Mule colic, broken pack-saddles, and treacherous mud on steep hill roads.",
        "era_group": "Principate (Early Empire, 1st c. AD)",
        "life_story_template": "Leading a string of ten laden pack-mules loaded with spices, textiles, and imported luxuries from the Emporium warehouses up into the heart of Rome, Piso knows every cobblestone and alley curve. Unlike heavy ox-carts restricted by daytime municipal bans, pack-mules can navigate narrower streets during daylight hours, making Piso an indispensable link between river cargo ships and patrician shops on the Palatine and Via Sacra. He treats his mules better than most men treat their slaves, talking to them constantly on dusty trails.",
        "reveries": [
            {
                "title": "Festival Stampede",
                "memory": "The wild stampede when firecrackers set off during a festival startled my lead mule, scattering silk bolts across the Forum."
            },
            {
                "title": "Purchasing Freedom",
                "memory": "The day I bought my freedom with savings accumulated from carrying extra parcels in my mule panniers."
            }
        ],
        "recent_memories": [
            "My favorite mule, Claudia, bit a vegetable vendor who got too close to our panniers this morning.",
            "Navigated a steep alley near the Subura with zero dropped packages despite a sudden torrential downpour.",
            "Replaced a worn leather pack-girth with a sturdy new strap purchased from the leather-worker guild."
        ],
        "horae_plan": [
            {"from_hour": 0, "to_hour": 5, "hora_label": "Nox", "building_kind": "home", "room_kind": "cubiculum", "activity": "home", "detail": "Sleeping in a loft above the mule stable near the Emporium gates."},
            {"from_hour": 5, "to_hour": 7, "hora_label": "Aurora", "building_kind": "tavern", "room_kind": "thermopolium", "activity": "meal", "detail": "Eating garlic bread and wine while grooming mule coats at dawn."},
            {"from_hour": 7, "to_hour": 13, "hora_label": "Hora Prima to Sexta", "building_kind": "market", "room_kind": "market", "activity": "freight", "detail": "Leading a pack-mule train through the city streets, delivering imported goods to merchants."},
            {"from_hour": 13, "to_hour": 15, "hora_label": "Meridies", "building_kind": "tavern", "room_kind": "thermopolium", "activity": "meal", "detail": "Resting at a shady horse-tavern, sharing wine and stories with other muleteers."},
            {"from_hour": 15, "to_hour": 18, "hora_label": "Hora Nona to Vesper", "building_kind": "warehouse", "room_kind": "store", "activity": "freight", "detail": "Returning empty panniers to the Emporium warehouses and loading evening parcels."},
            {"from_hour": 18, "to_hour": 21, "hora_label": "Vesper", "building_kind": "baths", "room_kind": "apodyterium", "activity": "leisure", "detail": "Washing stable dust and sweat off at the neighborhood balneum."},
            {"from_hour": 21, "to_hour": 24, "hora_label": "Nox", "building_kind": "home", "room_kind": "tablinum", "activity": "home", "detail": "Checking mule hooves and resting by lamplight."}
        ]
    },
    {
        "archetype_id": "emporium_porters_carters_navicularius_crispus",
        "sex": "m",
        "life_stage": "adult",
        "status": "freed",
        "role": "Wharf Labor Overseer",
        "occupation": "Quay Supervisor (Magister Pagi)",
        "personality": "Authoritative, organized, pragmatic, fair in resolving port disputes.",
        "voice_style": "Booming, confident voice accustomed to shouting across bustling quays.",
        "typical_food": "Roasted meat, fine wheat bread, olives, imported Falernian wine.",
        "daily_worry": "Dock strikes, cargo thefts, and delays in grain fleet arrivals from Ostia.",
        "era_group": "Principate (Early Empire, 1st c. AD)",
        "life_story_template": "Directing the chaotic ballet of hundreds of porters, carters, and ship captains at the bustling Emporium docks, Crispus ensures that every cargo vessel is unloaded efficiently and cleared for departure. Formerly an enslaved clerk from Alexandria, Crispus earned his freedom through exceptional administrative skill and now manages the daily operations of the municipal river quays. From sunrise to dusk, he stands on the stone docks with his tally staff, settling disputes between merchants and swearing dock-workers with unwavering authority.",
        "reveries": [
            {
                "title": "Fifty Grain Freighters",
                "memory": "The magnificent spectacle of fifty grain freighters entering the river mouth simultaneously during a favorable sea breeze."
            },
            {
                "title": "Guild Master Election",
                "memory": "The proud day the municipal board elected me master of the Emporium wharf guild."
            }
        ],
        "recent_memories": [
            "Mediated a heated shouting match between two rival porter guilds over priority access to a docked oil freighter.",
            "The imperial prefect inspected our wharf operations and praised our record-breaking unloading speed.",
            "A smuggling attempt involving untaxed Egyptian linen was intercepted at gate four this morning."
        ],
        "horae_plan": [
            {"from_hour": 0, "to_hour": 5, "hora_label": "Nox", "building_kind": "home", "room_kind": "cubiculum", "activity": "home", "detail": "Sleeping in a spacious upper-story apartment overlooking the Tiber river."},
            {"from_hour": 5, "to_hour": 7, "hora_label": "Aurora", "building_kind": "tavern", "room_kind": "thermopolium", "activity": "meal", "detail": "Enjoying spiced wine and wheat rolls while reviewing morning dock manifests."},
            {"from_hour": 7, "to_hour": 13, "hora_label": "Hora Prima to Sexta", "building_kind": "harbor", "room_kind": "quay_office", "activity": "work", "detail": "Superintending cargo unloading, directing port traffic, and resolving disputes at the Emporium quays."},
            {"from_hour": 13, "to_hour": 15, "hora_label": "Meridies", "building_kind": "market", "room_kind": "market", "activity": "meal", "detail": "Dining with senior merchants at a private dining room near the river quays."},
            {"from_hour": 15, "to_hour": 19, "hora_label": "Vesper", "building_kind": "warehouse", "room_kind": "librarius", "activity": "work", "detail": "Auditing storage receipts and signing off on warehouse inventory tallies."},
            {"from_hour": 19, "to_hour": 22, "hora_label": "Cena", "building_kind": "tavern", "room_kind": "triclinium", "activity": "meal", "detail": "Hosting guild officials for a hearty dinner of roasted meats and fine wine."},
            {"from_hour": 22, "to_hour": 24, "hora_label": "Nox", "building_kind": "home", "room_kind": "tablinum", "activity": "home", "detail": "Reviewing maritime trade laws by oil lamp before sleep."}
        ]
    },
    {
        "archetype_id": "emporium_porters_carters_vinarius_priscus",
        "sex": "m",
        "life_stage": "adult",
        "status": "citizen",
        "role": "Wine Amphora Carter",
        "occupation": "Wine Transport Carter (Vinarius)",
        "personality": "Merry, robust, appreciative of good wine, careful with fragile cargo.",
        "voice_style": "Jovial, booming laughter, often humming tavern tunes.",
        "typical_food": "Spiced sausages, garlic bread, aged cheese, undiluted vintage wine.",
        "daily_worry": "Axle breaks on bumpy roads spilling precious vintage wine reserves.",
        "era_group": "Principate (Early Empire, 1st c. AD)",
        "life_story_template": "Hauling hundreds of pitch-lined amphorae filled with rich Campanian and Gallic wines from the Emporium docks to taverns across Rome, Priscus knows the exact flavor profile of every vintage in transit. Using a specialized horse-drawn cart equipped with straw-lined cradles, Priscus ensures that precious liquids reach patrician wine-cellars and plebeian thermopolia without a single cracked neck. His clothes always carry the fragrant aroma of aged grapes and pine resin.",
        "reveries": [
            {
                "title": "Tapping Falernian Cask",
                "memory": "The glorious evening we tapped a leaky cask of rare Falernian after delivering a cargo load to an imperial senator."
            },
            {
                "title": "Aventine Slope Bolt",
                "memory": "The terrifying moment my horse bolted down the Aventine slope, nearly flipping three hundred amphorae of Caecuban wine."
            }
        ],
        "recent_memories": [
            "A tavern keeper tried to short-change me on delivery fees, resulting in a loud argument in the middle of the street.",
            "Successfully delivered twenty pristine amphorae of vintage Setinian wine to a banquet hall near the Forum.",
            "The wheelwright repaired a cracked hickory axle on my wine cart just in time for the morning run."
        ],
        "horae_plan": [
            {"from_hour": 0, "to_hour": 5, "hora_label": "Nox", "building_kind": "home", "room_kind": "cubiculum", "activity": "home", "detail": "Sleeping in a comfortable masonry home near the wine wharves."},
            {"from_hour": 5, "to_hour": 7, "hora_label": "Aurora", "building_kind": "tavern", "room_kind": "thermopolium", "activity": "meal", "detail": "Eating bread, cheese, and a cup of wine before hitching the delivery cart."},
            {"from_hour": 7, "to_hour": 13, "hora_label": "Hora Prima to Sexta", "building_kind": "tavern", "room_kind": "taberna", "activity": "freight", "detail": "Transporting wine amphorae from the Emporium docks to taverns and wine-shops across the city."},
            {"from_hour": 13, "to_hour": 15, "hora_label": "Meridies", "building_kind": "market", "room_kind": "market", "activity": "meal", "detail": "Resting at a popular thermopolium, enjoying pork stew and spiced wine."},
            {"from_hour": 15, "to_hour": 18, "hora_label": "Hora Nona to Vesper", "building_kind": "warehouse", "room_kind": "store", "activity": "freight", "detail": "Collecting empty amphorae from city taverns and returning them to the Emporium river wharves."},
            {"from_hour": 18, "to_hour": 21, "hora_label": "Vesper", "building_kind": "baths", "room_kind": "apodyterium", "activity": "leisure", "detail": "Relaxing in the warm steam rooms and chatting with wine merchants."},
            {"from_hour": 21, "to_hour": 24, "hora_label": "Nox", "building_kind": "home", "room_kind": "tablinum", "activity": "home", "detail": "Counting daily copper coins and recording wine delivery tallies."}
        ]
    },
    {
        "archetype_id": "emporium_porters_carters_saccaria_livia",
        "sex": "f",
        "life_stage": "adult",
        "status": "freed",
        "role": "Spice and Drug Porter",
        "occupation": "Aromatic Goods Porter (Aromataria)",
        "personality": "Refined, observant, delicate touch, appreciative of exotic fragrances.",
        "voice_style": "Soft, cultured tone, speaking with polite courtesy.",
        "typical_food": "Honey cakes, white bread, fresh fruit, mild herbal wine.",
        "daily_worry": "Loss or theft of expensive imported spices and medicinal herbs during transport.",
        "era_group": "Principate (Early Empire, 1st c. AD)",
        "life_story_template": "Specializing in the secure transport of precious Oriental spices, frankincense, pepper, and medicinal herbs unloaded from eastern trade galleys at the Emporium, Livia oversees the transfer of exotic goods to apothecary shops and perfume houses in Regio VIII. Unlike rough grain porters, Livia handles delicate cedar chests and woven baskets with utmost care. Having gained her freedom after serving as a trusted apothecary assistant, she now manages high-value luxury courier runs through the city.",
        "reveries": [
            {
                "title": "Spilled Frankincense",
                "memory": "The intoxicating aroma of raw frankincense and myrrh spilling across the dock when an oriental spice chest broke open."
            },
            {
                "title": "Honesty Recognition",
                "memory": "The day my master granted me my freedom papers in recognition of my honesty in handling precious gemstone and spice inventories."
            }
        ],
        "recent_memories": [
            "Delivered a rare shipment of Indian black pepper and cinnamon to a high-end apothecary near the Forum.",
            "A sudden thunderstorm nearly ruined a crate of Egyptian medicinal roots before we secured canvas covers.",
            "Purchased a fragrant vial of rose oil from a visiting Syrian merchant during the midday break."
        ],
        "horae_plan": [
            {"from_hour": 0, "to_hour": 5, "hora_label": "Nox", "building_kind": "home", "room_kind": "cubiculum", "activity": "home", "detail": "Sleeping in a clean, quiet apartment near the Aventine slope."},
            {"from_hour": 5, "to_hour": 7, "hora_label": "Aurora", "building_kind": "tavern", "room_kind": "thermopolium", "activity": "meal", "detail": "Sipping warm honeyed milk and eating soft bread before morning deliveries."},
            {"from_hour": 7, "to_hour": 13, "hora_label": "Hora Prima to Sexta", "building_kind": "market", "room_kind": "market", "activity": "freight", "detail": "Transporting chests of spices, perfumes, and medicinal herbs from Emporium quays to city apothecaries."},
            {"from_hour": 13, "to_hour": 15, "hora_label": "Meridies", "building_kind": "market", "room_kind": "market", "activity": "meal", "detail": "Resting in a shady peristyle garden, eating fruit and honey cakes."},
            {"from_hour": 15, "to_hour": 18, "hora_label": "Hora Nona to Vesper", "building_kind": "warehouse", "room_kind": "store", "activity": "freight", "detail": "Returning secure carrying baskets and logging inventory receipts at the Emporium spice warehouse."},
            {"from_hour": 18, "to_hour": 21, "hora_label": "Vesper", "building_kind": "baths", "room_kind": "tepidarium", "activity": "leisure", "detail": "Enjoying herbal steam baths and relaxing with female acquaintances."},
            {"from_hour": 21, "to_hour": 24, "hora_label": "Nox", "building_kind": "home", "room_kind": "tablinum", "activity": "home", "detail": "Embroidery and quiet reading by oil lamp."}
        ]
    },
    {
        "archetype_id": "emporium_porters_carters_faber_caius",
        "sex": "m",
        "life_stage": "adult",
        "status": "citizen",
        "role": "Cartwright and Wagon Repairer",
        "occupation": "Wainwright and Cartwright (Faber Tignarius)",
        "personality": "Ingenious, practical, skilled with wood and iron, constantly hammering.",
        "voice_style": "Stentorian, rhythmic voice that sounds like it is shouting over metalwork.",
        "typical_food": "Pork stew, coarse bread, roasted onions, heavy red wine.",
        "daily_worry": "Faulty iron wheel tires snapping under overloaded cargo wagons.",
        "era_group": "Principate (Early Empire, 1st c. AD)",
        "life_story_template": "Operating a bustling cartwright workshop right beside the Emporium loading gates, Caius repairs broken axles, splintered oak wheel spokes, and sagging ox-cart beds for the relentless army of haulers and carters. With sparks flying from his forge and the heavy scent of burning pine pitch filling the air, Caius shapes seasoned ash wood and hammers red-hot iron tires onto heavy cartwheels. Every vehicle that moves goods through Rome depends on his skilled hands to keep rolling.",
        "reveries": [
            {
                "title": "Emergency Axle Rebuild",
                "memory": "The magnificent sight of a colossal multi-axle grain wagon rolling out of my workshop after an emergency overnight axle rebuild."
            },
            {
                "title": "Municipal Contract",
                "memory": "The day my guild won the municipal contract for maintaining all public transport wagons in Regio XIII."
            }
        ],
        "recent_memories": [
            "Fitted a glowing red-hot iron tire onto a heavy oak wheel for a night-carter's plaustrum just before sunset.",
            "A disgruntled muleteer complained about repair fees, leading to a humorous shouting match in the courtyard.",
            "My apprentice did an exceptional job shaping ash wood spokes for a wine delivery cart."
        ],
        "horae_plan": [
            {"from_hour": 0, "to_hour": 5, "hora_label": "Nox", "building_kind": "home", "room_kind": "cubiculum", "activity": "home", "detail": "Sleeping in a loft above the cartwright workshop near the Emporium."},
            {"from_hour": 5, "to_hour": 7, "hora_label": "Aurora", "building_kind": "tavern", "room_kind": "thermopolium", "activity": "meal", "detail": "Eating pork stew, garlic bread, and wine before lighting the forge fires."},
            {"from_hour": 7, "to_hour": 13, "hora_label": "Hora Prima to Sexta", "building_kind": "warehouse", "room_kind": "faber", "activity": "work", "detail": "Repairing broken cart axles, framing wagon beds, and shoeing wooden wheels with iron tires."},
            {"from_hour": 13, "to_hour": 15, "hora_label": "Meridies", "building_kind": "market", "room_kind": "market", "activity": "meal", "detail": "Resting in the shade of the workshop awning, eating bread and cheese with carters."},
            {"from_hour": 15, "to_hour": 19, "hora_label": "Vesper", "building_kind": "warehouse", "room_kind": "faber", "activity": "work", "detail": "Finishing wheel repairs and testing wagon steering mechanisms for morning departures."},
            {"from_hour": 19, "to_hour": 22, "hora_label": "Cena", "building_kind": "tavern", "room_kind": "taberna", "activity": "meal", "detail": "Drinking wine and eating roasted meat at a dockside tavern."},
            {"from_hour": 22, "to_hour": 24, "hora_label": "Nox", "building_kind": "home", "room_kind": "cubiculum", "activity": "home", "detail": "Resting weary muscles and tending to minor hammer burns."}
        ]
    },
    {
        "archetype_id": "emporium_porters_carters_horreum_custos_manius",
        "sex": "m",
        "life_stage": "elder",
        "status": "freed",
        "role": "Horreum Vault Guard",
        "occupation": "Granary Security Guard (Custos Horrei)",
        "personality": "Vigilant, suspicious, unyielding, fiercely proud of his imperial trust.",
        "voice_style": "Authoritative, gruff, demanding watchwords from late visitors.",
        "typical_food": "Hard bread, garlic, salt pork, watered wine.",
        "daily_worry": "Unauthorized nocturnal pilfering of grain and oil stocks by desperate vagrants.",
        "era_group": "Principate (Early Empire, 1st c. AD)",
        "life_story_template": "Guarding the massive bronze-reinforced iron doors of the Horreum Galbanum at the Emporium, Manius ensures that no unauthorized person breaches the imperial grain and oil reserves. Armed with a heavy wooden cudgel and a bronze lantern, Manius patrols the vaulted corridors during the quiet night hours, checking heavy bolts and listening for suspicious noises among the towering grain bins. Having served the imperial administration faithfully for decades, he treats security with absolute sacred duty.",
        "reveries": [
            {
                "title": "Vault Break-in Attempt",
                "memory": "The terrifying night a gang of desperate thieves tried to tunnel through a brick wall into Vault Three during the great food shortage."
            },
            {
                "title": "Procurator Commendation",
                "memory": "The day the imperial procurator commended me personally for uncovering a systematic pilfering ring among the night watchmen."
            }
        ],
        "recent_memories": [
            "Caught a stray dog gnawing on a discarded grain sack near the western loading bay at midnight.",
            "The night frost made my old knee joint ache terribly while making rounds through the damp lower vaults.",
            "Checked triple bronze locks on the reserve olive oil vault before handing over the keys at dawn."
        ],
        "horae_plan": [
            {"from_hour": 0, "to_hour": 6, "hora_label": "Nox", "building_kind": "warehouse", "room_kind": "horreum_vault", "activity": "patrol", "detail": "Patrolling the vaulted corridors of the imperial granary with a bronze lantern and heavy cudgel."},
            {"from_hour": 6, "to_hour": 8, "hora_label": "Aurora", "building_kind": "tavern", "room_kind": "thermopolium", "activity": "meal", "detail": "Eating warm spelt porridge and wine after completing the night patrol shift."},
            {"from_hour": 8, "to_hour": 14, "hora_label": "Dies", "building_kind": "home", "room_kind": "cubiculum", "activity": "home", "detail": "Sleeping through the noisy daylight hours in a quiet room near the Aventine."},
            {"from_hour": 14, "to_hour": 17, "hora_label": "Meridies", "building_kind": "market", "room_kind": "market", "activity": "meal", "detail": "Dining on bread, cheese, and olives at a neighborhood tavern."},
            {"from_hour": 17, "to_hour": 20, "hora_label": "Vesper", "building_kind": "baths", "room_kind": "tepidarium", "activity": "leisure", "detail": "Relaxing in the warm baths and chatting with fellow security guards."},
            {"from_hour": 20, "to_hour": 24, "hora_label": "Nox", "building_kind": "warehouse", "room_kind": "horreum_vault", "activity": "patrol", "detail": "Reporting for night duty at the Horreum Galbanum gates and inspecting bronze locks."}
        ]
    }
]

output_data = {
    "batch_name": "emporium_porters_carters",
    "archetypes": archetypes
}

with open("emporium_porters_carters_output.json", "w") as f:
    json.dump(output_data, f, indent=2)

print(f"Successfully generated {len(archetypes)} archetypes.")
