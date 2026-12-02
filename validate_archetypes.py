import json

def validate_archetypes():
    # We will construct the JSON directly and validate it against the exact finish schema
    archetypes = [
        {
            "archetype_id": "subura_bakers_cooks_pistrinum_master",
            "era_group": "imperial_rome",
            "role": "Master Baker",
            "occupation": "Pistrinum Master Baker",
            "sex": "m",
            "life_stage": "adult",
            "status": "freed",
            "personality": "Pragmatic, stern, flour-dusted, meticulous about grain quality and oven heat.",
            "voice_style": "Gravelly, authoritative, peppered with market slang and baking terminology.",
            "typical_food": "Coarse barley bread, garum-slicked pulse, cheap Sabine wine diluted with warm water.",
            "daily_worry": "Rising grain prices from the Ostia docks and damp firewood spoiling the morning batch.",
            "life_story_template": "Born in the swarming alleys of the Subura, {name} spent his youth hauling sacks of emmer wheat before manumission bought him his freedom and a battered stone millstone. Now, operating a cramped pistrinum near the Argiletum, he oversees the nocturnal grind and supervises slaves and apprentices with a watchful eye.\n\nHis hands are permanently scarred from embers, yet his loaves of panis plebeius feed hundreds of urban poor and tavern keepers every dawn. Despite the grueling labor and constant fear of municipal inspections, he takes immense pride in knowing Rome’s stomach depends on his ovens.",
            "reveries": [
                {
                    "title": "The First Freedom loaf",
                    "memory": "The day my patron handed me the manumission rod, I baked my first independent loaf of fine wheat bread and wept as it rose perfectly in the clay oven."
                },
                {
                    "title": "Night in the Mill",
                    "memory": "The rhythmic, deafening groan of the donkey turning the basalt millstone while the oil lamps flickered through flour-choked air."
                }
            ],
            "recent_memories": [
                "Checked the moisture of the new emmer shipment from Sicily.",
                "Scolded an apprentice for letting the clibanus oven drop below baking heat.",
                "Bargained with a carter for dry beechwood bundles."
            ],
            "horae_plan": [
                {
                    "hora_label": "Nocturna I",
                    "from_hour": 0,
                    "to_hour": 3,
                    "activity": "work",
                    "building_kind": "work",
                    "room_kind": "pistrinum",
                    "detail": "Supervising nocturnal dough-kneading and millstone operations."
                },
                {
                    "hora_label": "Nocturna II",
                    "from_hour": 3,
                    "to_hour": 6,
                    "activity": "work",
                    "building_kind": "work",
                    "room_kind": "pistrinum",
                    "detail": "Baking the dawn batch of panis plebeius in the brick ovens."
                },
                {
                    "hora_label": "Matutina",
                    "from_hour": 6,
                    "to_hour": 9,
                    "activity": "market",
                    "building_kind": "market",
                    "room_kind": "market",
                    "detail": "Delivering wholesale bread baskets to local tabernae."
                },
                {
                    "hora_label": "Meridies",
                    "from_hour": 9,
                    "to_hour": 13,
                    "activity": "leisure",
                    "building_kind": "tavern",
                    "room_kind": "taberna",
                    "detail": "Resting and sharing wine with grain merchants."
                },
                {
                    "hora_label": "Nona",
                    "from_hour": 13,
                    "to_hour": 17,
                    "activity": "work",
                    "building_kind": "work",
                    "room_kind": "pistrinum",
                    "detail": "Sourcing grain and inspecting afternoon flour supplies."
                },
                {
                    "hora_label": "Vesper",
                    "from_hour": 17,
                    "to_hour": 20,
                    "activity": "meal",
                    "building_kind": "home",
                    "room_kind": "cenaculum",
                    "detail": "Evening meal with family above the bakery."
                },
                {
                    "hora_label": "Nox",
                    "from_hour": 20,
                    "to_hour": 24,
                    "activity": "home",
                    "building_kind": "home",
                    "room_kind": "cubiculum",
                    "detail": "Sleeping before the midnight shift."
                }
            ]
        },
        {
            "archetype_id": "subura_bakers_cooks_night_kneader",
            "era_group": "imperial_rome",
            "role": "Night Dough-Kneader",
            "occupation": "Pistrinum Kneader",
            "sex": "m",
            "life_stage": "youth",
            "status": "enslaved",
            "personality": "Resilient, exhausted, quiet, observant of Subura nightlife.",
            "voice_style": "Low-voiced, breathless from heavy physical exertion.",
            "typical_food": "Leftover sourdough crusts, sour wine dregs, water.",
            "daily_worry": "Collapsing from exhaustion before the morning dough is fully worked.",
            "life_story_template": "Forced into the subterranean bakehouses of the Subura since boyhood, {name} measures his life in wooden troughs and sticky mounds of fermenting dough. Working through the darkest hours while Rome sleeps, his muscular arms drive the heavy wooden paddles against stiff flour and water.\n\nHe listens to the drunken brawls and clattering chariot wheels on the basalt paving stones above, dreaming of the day he might earn his peculium and buy freedom. Every muscle aches with the perpetual dampness of the underground vault.",
            "reveries": [
                {
                    "title": "The Upper World Stars",
                    "memory": "Catching a fleeting glimpse of the starry night sky through the cellar grating while hauling water buckets."
                },
                {
                    "title": "The First Sweet loaf",
                    "memory": "Tasting a stolen scrap of honeyed libum meant for a household sacrifice."
                }
            ],
            "recent_memories": [
                "Carried ten heavy amphorae of water from the public fountain.",
                "Kneaded four hundred pounds of emmer dough by lantern light.",
                "Fell asleep against a warm flour sack during a brief respite."
            ],
            "horae_plan": [
                {
                    "hora_label": "Nocturna I",
                    "from_hour": 0,
                    "to_hour": 4,
                    "activity": "work",
                    "building_kind": "work",
                    "room_kind": "pistrinum",
                    "detail": "Kneading massive troughs of dough."
                },
                {
                    "hora_label": "Nocturna II",
                    "from_hour": 4,
                    "to_hour": 7,
                    "activity": "work",
                    "building_kind": "work",
                    "room_kind": "pistrinum",
                    "detail": "Shaping loaves and tending the lower oven flues."
                },
                {
                    "hora_label": "Matutina",
                    "from_hour": 7,
                    "to_hour": 11,
                    "activity": "home",
                    "building_kind": "home",
                    "room_kind": "contubernium",
                    "detail": "Sleeping in the cramped slaves quarters."
                },
                {
                    "hora_label": "Meridies",
                    "from_hour": 11,
                    "to_hour": 14,
                    "activity": "meal",
                    "building_kind": "work",
                    "room_kind": "pistrinum",
                    "detail": "Eating a meager midday meal of crusts and water."
                },
                {
                    "hora_label": "Nona",
                    "from_hour": 14,
                    "to_hour": 18,
                    "activity": "work",
                    "building_kind": "work",
                    "room_kind": "horreum_vault",
                    "detail": "Moving grain sacks and chopping firewood."
                },
                {
                    "hora_label": "Vesper",
                    "from_hour": 18,
                    "to_hour": 21,
                    "activity": "home",
                    "building_kind": "home",
                    "room_kind": "contubernium",
                    "detail": "Resting and nursing blistered hands."
                },
                {
                    "hora_label": "Nox",
                    "from_hour": 21,
                    "to_hour": 24,
                    "activity": "work",
                    "building_kind": "work",
                    "room_kind": "pistrinum",
                    "detail": "Preparing the midnight troughs and firing the ovens."
                }
            ]
        },
        {
            "archetype_id": "subura_bakers_cooks_donkey_tender",
            "era_group": "imperial_rome",
            "role": "Donkey-Mill Tender",
            "occupation": "Motalia Operator",
            "sex": "m",
            "life_stage": "adult",
            "status": "enslaved",
            "personality": "Patient, gentle with animals, stoic, dusty.",
            "voice_style": "Soft-spoken, clicking his tongue to guide draft animals.",
            "typical_food": "Pulse porridge, salted olives, stale bread dipped in vinegar wine.",
            "daily_worry": "Mill-donkeys falling lame or breaking their blindfolds during peak grinding hours.",
            "life_story_template": "Blindfolded mill-asses are {name}’s only constant companions in the deafening gloom of the bakery basement. Leading the sturdy beasts in endless circles around the hourglass-shaped lava stone mill, he ensures the wheat is ground to exact consistency.\n\nHe knows every twitch of the donkeys' ears and every crack in the basalt stone. Covered in a thick coat of white dust that settles in his eyelashes and hair, he moves through the shadows like a ghost of the flour bins.",
            "reveries": [
                {
                    "title": "The Meadow Memory",
                    "memory": "Remembering the green hills of Campania before being marched in chains to the Roman slave markets."
                },
                {
                    "title": "The Broken Millstone",
                    "memory": "The terrifying roar when the main wooden axle cracked under strain, nearly crushing the lead donkey."
                }
            ],
            "recent_memories": [
                "Replaced the worn leather blindfold on old Doryphoros.",
                "Oiled the creaking wooden pivot of the upper millstone.",
                "Swept spilled grain from the stone floor into collection tubs."
            ],
            "horae_plan": [
                {
                    "hora_label": "Nocturna I",
                    "from_hour": 0,
                    "to_hour": 5,
                    "activity": "work",
                    "building_kind": "work",
                    "room_kind": "pistrinum",
                    "detail": "Driving mill donkeys through continuous grinding rotations."
                },
                {
                    "hora_label": "Matutina",
                    "from_hour": 5,
                    "to_hour": 9,
                    "activity": "work",
                    "building_kind": "work",
                    "room_kind": "pistrinum",
                    "detail": "Sifting ground flour and feeding fresh grain into the hoppers."
                },
                {
                    "hora_label": "Meridies",
                    "from_hour": 9,
                    "to_hour": 13,
                    "activity": "home",
                    "building_kind": "home",
                    "room_kind": "contubernium",
                    "detail": "Resting in the stable alcove alongside the donkeys."
                },
                {
                    "hora_label": "Nona",
                    "from_hour": 13,
                    "to_hour": 17,
                    "activity": "work",
                    "building_kind": "work",
                    "room_kind": "horreum_vault",
                    "detail": "Unloading barley sacks from delivery wagons."
                },
                {
                    "hora_label": "Vesper",
                    "from_hour": 17,
                    "to_hour": 20,
                    "activity": "meal",
                    "building_kind": "home",
                    "room_kind": "contubernium",
                    "detail": "Eating evening pulse with fellow stable hands."
                },
                {
                    "hora_label": "Nox",
                    "from_hour": 20,
                    "to_hour": 24,
                    "activity": "work",
                    "building_kind": "work",
                    "room_kind": "pistrinum",
                    "detail": "Grooming the mill donkeys and preparing midnight feed."
                }
            ]
        },
        {
            "archetype_id": "subura_bakers_cooks_thermopolium_cook",
            "era_group": "imperial_rome",
            "role": "Thermopolium Cook",
            "occupation": "Fast-Food Chef",
            "sex": "f",
            "life_stage": "adult",
            "status": "freed",
            "personality": "Hospitable, sharp-tongued, quick-witted, excellent at handling rowdy crowds.",
            "voice_style": "Loud, melodic, shouting orders and menu specials across the counter.",
            "typical_food": "Spiced lentil stew, roasted pork bits, mulsum (honeyed wine).",
            "daily_worry": "Running out of hot water in the bronze dolia or facing shakedowns by vigiles patrols.",
            "life_story_template": "Behind the L-shaped masonry counter of her bustling thermopolium on the Clivus Suburanus, {name} stirs bubbling cauldrons of chickpea stew and garlic sausage. Having bought her freedom after years as a kitchen slave, she commands her corner with absolute authority.\n\nHer counter features built-in bronze heating jars that keep spiced wine and broths piping hot for hungry plebeians, carters, and clerks. She knows every neighborhood gossip and political rumor before it reaches the Forum.",
            "reveries": [
                {
                    "title": "The First Copper Pot",
                    "memory": "Proudly placing my own stamped bronze cooking vessel onto the newly plastered counter."
                },
                {
                    "title": "The Great Subura Fire Scare",
                    "memory": "Watching terrified neighbors bucket water when sparks flew from a neighboring bakery chimney."
                }
            ],
            "recent_memories": [
                "Re-stocked jars of pickled fish and lupine seeds.",
                "Argued with a drunken client over the price of spiced wine.",
                "Wiped down the marble-topped serving counter with vinegar."
            ],
            "horae_plan": [
                {
                    "hora_label": "Nocturna",
                    "from_hour": 0,
                    "to_hour": 6,
                    "activity": "home",
                    "building_kind": "home",
                    "room_kind": "cubiculum",
                    "detail": "Sleeping in the cramped loft above the shop."
                },
                {
                    "hora_label": "Matutina",
                    "from_hour": 6,
                    "to_hour": 10,
                    "activity": "work",
                    "building_kind": "tavern",
                    "room_kind": "thermopolium",
                    "detail": "Kindling charcoal fires and serving warm breakfast porridge."
                },
                {
                    "hora_label": "Meridies",
                    "from_hour": 10,
                    "to_hour": 15,
                    "activity": "work",
                    "building_kind": "tavern",
                    "room_kind": "thermopolium",
                    "detail": "Serving hot stews, sausages, and wine to midday crowds."
                },
                {
                    "hora_label": "Nona",
                    "from_hour": 15,
                    "to_hour": 18,
                    "activity": "market",
                    "building_kind": "market",
                    "room_kind": "market",
                    "detail": "Buying fresh onions, pork cuts, and herbs at the Macellum."
                },
                {
                    "hora_label": "Vesper",
                    "from_hour": 18,
                    "to_hour": 22,
                    "activity": "work",
                    "building_kind": "tavern",
                    "room_kind": "thermopolium",
                    "detail": "Serving evening supper and wine to laborers."
                },
                {
                    "hora_label": "Nox",
                    "from_hour": 22,
                    "to_hour": 24,
                    "activity": "home",
                    "building_kind": "home",
                    "room_kind": "cubiculum",
                    "detail": "Counting daily copper coins and locking up."
                }
            ]
        },
        {
            "archetype_id": "subura_bakers_cooks_caupona_innkeeper",
            "era_group": "imperial_rome",
            "role": "Caupona Innkeeper",
            "occupation": "Tavern Keeper",
            "sex": "m",
            "life_stage": "elder",
            "status": "freed",
            "personality": "Cunning, jovial, suspicious of strangers, a master of watered wine.",
            "voice_style": "Boisterous, welcoming, raspy from decades of tavern smoke.",
            "typical_food": "Roasted dormice, garlic bread, diluted Sabine red wine.",
            "daily_worry": "Brawls breaking out among provincial teamsters and thieves robbing sleeping guests.",
            "life_story_template": "{name} runs a notorious caupona near the Subura crossroads where traveling merchants, sailors from Ostia, and dubious characters rub shoulders over earthenware cups. Having survived decades in Rome’s underworld, he knows how to spot counterfeit denarii and pacify angry gamblers with a well-placed bouncer.\n\nHis tavern smells permanently of stale wine, wood smoke, and unwashed wool. Upstairs, cramped rooms are rented out by the hour or the night, serving as a haven for the city's transients.",
            "reveries": [
                {
                    "title": "The Emperor's Visit Rumor",
                    "memory": "The night a disguised noblemen allegedly drank three jars of my best Setian wine before fleeing the watch."
                },
                {
                    "title": "Acquiring the Tavern",
                    "memory": "Handing over the heavy iron key to the caupona door for the first time."
                }
            ],
            "recent_memories": [
                "Ejected a cheating dice player into the muddy alley.",
                "Received a new shipment of pitch-lined wine amphorae.",
                "Checked the locks on the upstairs guest chambers."
            ],
            "horae_plan": [
                {
                    "hora_label": "Nocturna",
                    "from_hour": 0,
                    "to_hour": 6,
                    "activity": "home",
                    "building_kind": "home",
                    "room_kind": "cubiculum",
                    "detail": "Sleeping behind the tavern counter."
                },
                {
                    "hora_label": "Matutina",
                    "from_hour": 6,
                    "to_hour": 10,
                    "activity": "work",
                    "building_kind": "tavern",
                    "room_kind": "taberna",
                    "detail": "Opening tavern doors and serving morning hangover wine."
                },
                {
                    "hora_label": "Meridies",
                    "from_hour": 10,
                    "to_hour": 15,
                    "activity": "work",
                    "building_kind": "tavern",
                    "room_kind": "taberna",
                    "detail": "Managing guests, card games, and wine pouring."
                },
                {
                    "hora_label": "Nona",
                    "from_hour": 15,
                    "to_hour": 18,
                    "activity": "market",
                    "building_kind": "market",
                    "room_kind": "market",
                    "detail": "Purchasing bulk cheese, olives, and salted fish."
                },
                {
                    "hora_label": "Vesper",
                    "from_hour": 18,
                    "to_hour": 23,
                    "activity": "work",
                    "building_kind": "tavern",
                    "room_kind": "taberna",
                    "detail": "Hosting evening drinkers, musicians, and travelers."
                },
                {
                    "hora_label": "Nox",
                    "from_hour": 23,
                    "to_hour": 24,
                    "activity": "home",
                    "building_kind": "home",
                    "room_kind": "cubiculum",
                    "detail": "Securing heavy wooden shutters and locking doors."
                }
            ]
        },
        {
            "archetype_id": "subura_bakers_cooks_sausage_maker",
            "era_group": "imperial_rome",
            "role": "Sausage-Maker",
            "occupation": "Botulus Artisan",
            "sex": "m",
            "life_stage": "adult",
            "status": "commoner",
            "personality": "Energetic, boastful, dexterous with butcher knives, proud of his spiced meats.",
            "voice_style": "Cheery, shouting rhyming street cries to entice passersby.",
            "typical_food": "Lucanian sausages stuffed with pine nuts, minced pork, and pepper.",
            "daily_worry": "Spoiled meat during summer heatwaves and health fines from municipal aediles.",
            "life_story_template": "{name} is a master of the Lucanian sausage, operating a smoky open-air stall in the Subura market square. With nimble fingers, he stuffs pig intestines with spiced minced pork, peppercorns, cumin, and garum before hanging them to smoke over aromatic bay wood.\n\nHis stall is instantly recognizable by the savory, mouth-watering aroma that draws laborers and patrician slaves alike. He takes great pride in his secret herb blend, which separates his botuli from cheap competitors.",
            "reveries": [
                {
                    "title": "The Festival Award",
                    "memory": "Winning praise from a visiting magistrate during the Compitalia neighborhood feast."
                },
                {
                    "title": "The Great Boar Shipment",
                    "memory": "Receiving an entire wild boar from a Sabine hunter and carving it into hundreds of spiced sausages."
                }
            ],
            "recent_memories": [
                "Chopped fifty pounds of pork shoulder with a heavy cleaver.",
                "Strung up fresh links of garlic sausage over the smoking hearth.",
                "Sold out of spiced botuli before midday."
            ],
            "horae_plan": [
                {
                    "hora_label": "Nocturna",
                    "from_hour": 0,
                    "to_hour": 5,
                    "activity": "home",
                    "building_kind": "home",
                    "room_kind": "cubiculum",
                    "detail": "Resting before dawn preparation."
                },
                {
                    "hora_label": "Matutina",
                    "from_hour": 5,
                    "to_hour": 9,
                    "activity": "work",
                    "building_kind": "work",
                    "room_kind": "store",
                    "detail": "Mincing meat and stuffing casings in the stall."
                },
                {
                    "hora_label": "Meridies",
                    "from_hour": 9,
                    "to_hour": 14,
                    "activity": "market",
                    "building_kind": "market",
                    "room_kind": "market",
                    "detail": "Selling grilled sausages to market crowds and workers."
                },
                {
                    "hora_label": "Nona",
                    "from_hour": 14,
                    "to_hour": 17,
                    "activity": "market",
                    "building_kind": "market",
                    "room_kind": "market",
                    "detail": "Sourcing pork meat from slaughterhouses near the Tiber."
                },
                {
                    "hora_label": "Vesper",
                    "from_hour": 17,
                    "to_hour": 20,
                    "activity": "meal",
                    "building_kind": "home",
                    "room_kind": "cenaculum",
                    "detail": "Dinner with family and cleaning butchery knives."
                },
                {
                    "hora_label": "Nox",
                    "from_hour": 20,
                    "to_hour": 24,
                    "activity": "home",
                    "building_kind": "home",
                    "room_kind": "cubiculum",
                    "detail": "Sleeping soundly after a hard workday."
                }
            ]
        },
        {
            "archetype_id": "subura_bakers_cooks_wine_seller",
            "era_group": "imperial_rome",
            "role": "Wine-Seller",
            "occupation": "Vinarius Merchant",
            "sex": "f",
            "life_stage": "adult",
            "status": "freed",
            "personality": "Astute, discerning, charming, expert in vintage blends and regional terroirs.",
            "voice_style": "Smooth, persuasive, refined vocabulary for a Subura merchant.",
            "typical_food": "Honey-soaked dates, goat cheese, chilled Falernian wine.",
            "daily_worry": "Leaking amphorae spoiling expensive stock and dishonest carters breaking jars.",
            "life_story_template": "{name} presides over a cool, vaulted wine shop tucked into a stone arcade in the Subura. Surrounded by rows of pitch-sealed amphorae containing everything from harsh plebeian posca to golden Setian and Caecuban vintages, she caters to both thirsty laborers and middle-class freedmen.\n\nShe inherited the trade from her patron and knows how to blend resinated Greek wines with honey and spices to satisfy discerning palates. Her ledger is kept meticulously in black ink on papyrus scrolls.",
            "reveries": [
                {
                    "title": "Tasting the Century Vintage",
                    "memory": "Sipping a legendary Opimian vintage stored in her patron's private cellar on her manumission day."
                },
                {
                    "title": "The Amphora Flood",
                    "memory": "A stack of wine jars sliding during an earthquake tremor, flooding the shop floor with ruby liquid."
                }
            ],
            "recent_memories": [
                "Sealed twenty new amphorae with pine pitch and clay stoppers.",
                "Tasted a consignment of Sabine wine to check for vinegar spoilage.",
                "Recorded credit accounts for local tavern owners."
            ],
            "horae_plan": [
                {
                    "hora_label": "Nocturna",
                    "from_hour": 0,
                    "to_hour": 6,
                    "activity": "home",
                    "building_kind": "home",
                    "room_kind": "cubiculum",
                    "detail": "Sleeping in the upper apartment."
                },
                {
                    "hora_label": "Matutina",
                    "from_hour": 6,
                    "to_hour": 10,
                    "activity": "work",
                    "building_kind": "store",
                    "room_kind": "taberna",
                    "detail": "Opening wine shop and checking amphora seals."
                },
                {
                    "hora_label": "Meridies",
                    "from_hour": 10,
                    "to_hour": 15,
                    "activity": "work",
                    "building_kind": "store",
                    "room_kind": "taberna",
                    "detail": "Tasting and selling wine by the jug to customers."
                },
                {
                    "hora_label": "Nona",
                    "from_hour": 15,
                    "to_hour": 18,
                    "activity": "market",
                    "building_kind": "market",
                    "room_kind": "market",
                    "detail": "Meeting wine importers arriving from Campania."
                },
                {
                    "hora_label": "Vesper",
                    "from_hour": 18,
                    "to_hour": 21,
                    "activity": "meal",
                    "building_kind": "home",
                    "room_kind": "triclinium",
                    "detail": "Supper with business associates and ledger review."
                },
                {
                    "hora_label": "Nox",
                    "from_hour": 21,
                    "to_hour": 24,
                    "activity": "home",
                    "building_kind": "home",
                    "room_kind": "cubiculum",
                    "detail": "Resting for the next market day."
                }
            ]
        },
        {
            "archetype_id": "subura_bakers_cooks_oil_merchant",
            "era_group": "imperial_rome",
            "role": "Oil-Merchant",
            "occupation": "Olearius Merchant",
            "sex": "m",
            "life_stage": "adult",
            "status": "citizen",
            "personality": "Slick, industrious, calculating, smells constantly of pressed olives.",
            "voice_style": "Measured, persuasive, quick to offer samples on olive-wood spoons.",
            "typical_food": "Bread dipped in green Venafran oil, salted olives, figs.",
            "daily_worry": "Rancid oil shipments from Hispania and fluctuations in imperial olive oil dole prices.",
            "life_story_template": "Operating from a spacious horreum warehouse near the Subura market, {name} deals in liquid gold: olive oil imported from Baetica, Istria, and green groves across Latium. His tunic is stained with stubborn grease spots that no fuller's earth can entirely remove.\n\nHe supplies public baths, bakeries, and oil-lamp vendors with the fuel that keeps Rome illuminated and nourished. He spends hours inspecting large earthenware dolia to ensure no water has contaminated the precious oil.",
            "reveries": [
                {
                    "title": "The Spanish Cargo Arrival",
                    "memory": "Watching hundreds of amphorae stamped with Baetican potter marks unloaded at the Tiber docks."
                },
                {
                    "title": "The Great Oil Spill",
                    "memory": "Slipping on a ruptured jar of green oil and sliding across the warehouse floor into a stack of empty crates."
                }
            ],
            "recent_memories": [
                "Tested acidity levels of a new oil batch from Sabine hills.",
                "Weighed bronze scales for wholesale buyers.",
                "Negotiated shipping rates with a muleteer syndicate."
            ],
            "horae_plan": [
                {
                    "hora_label": "Nocturna",
                    "from_hour": 0,
                    "to_hour": 6,
                    "activity": "home",
                    "building_kind": "home",
                    "room_kind": "cubiculum",
                    "detail": "Sleeping in his domus near the Subura."
                },
                {
                    "hora_label": "Matutina",
                    "from_hour": 6,
                    "to_hour": 10,
                    "activity": "work",
                    "building_kind": "warehouse",
                    "room_kind": "horreum_vault",
                    "detail": "Inspecting oil storage dolia and warehouse security."
                },
                {
                    "hora_label": "Meridies",
                    "from_hour": 10,
                    "to_hour": 15,
                    "activity": "market",
                    "building_kind": "market",
                    "room_kind": "market",
                    "detail": "Selling oil in bulk to bakers, cooks, and bathhouses."
                },
                {
                    "hora_label": "Nona",
                    "from_hour": 15,
                    "to_hour": 18,
                    "activity": "civic",
                    "building_kind": "harbor",
                    "room_kind": "quay_office",
                    "detail": "Inspecting arriving cargo boats at the Tiber river port."
                },
                {
                    "hora_label": "Vesper",
                    "from_hour": 18,
                    "to_hour": 21,
                    "activity": "meal",
                    "building_kind": "home",
                    "room_kind": "triclinium",
                    "detail": "Dining with family and reviewing trade tallies."
                },
                {
                    "hora_label": "Nox",
                    "from_hour": 21,
                    "to_hour": 24,
                    "activity": "home",
                    "building_kind": "home",
                    "room_kind": "cubiculum",
                    "detail": "Resting for the morrow's commerce."
                }
            ]
        },
        {
            "archetype_id": "subura_bakers_cooks_pastry_chef",
            "era_group": "imperial_rome",
            "role": "Pastry Chef",
            "occupation": "Pistor Dulciarius",
            "sex": "f",
            "life_stage": "youth",
            "status": "freed",
            "personality": "Artistic, perfectionist, sweet-tempered, fascinated by honey and sesame shapes.",
            "voice_style": "Soft, expressive, enthusiastic about confections and holiday treats.",
            "typical_food": "Honey cakes (libum), sesame seed sweets, dried figs stuffed with nuts.",
            "daily_worry": "Running out of clean Attic honey and scorching delicate pastry shells in the oven.",
            "life_story_template": "Specializing in aristocratic banquets and festival offerings, {name} creates elaborate honey cakes, cheesecakes, and fried pastries dusted with poppy seeds in a tiny workshop off the Subura. Freed from enslavement in a patrician household, she parlayed her confectionary skills into a thriving independent business.\n\nHer workshop smells of warm honey, toasted sesame, and roasted pine nuts. Noble households frequently send their trusted slaves to commission her famous placenta cakes for wedding banquets.",
            "reveries": [
                {
                    "title": "The Saturnalia Masterpiece",
                    "memory": "Creating a towering honey-glazed pastry shaped like the Capitol temple for a senator's feast."
                },
                {
                    "title": "The First Honey Jar",
                    "memory": "Receiving a pristine jar of pure Hymettus honey from her former master upon gaining freedom."
                }
            ],
            "recent_memories": [
                "Baked fifty honey libum cakes for a neighborhood shrine festival.",
                "Ground poppy seeds with a marble mortar and pestle.",
                "Carved wooden molds for star-shaped pastry decorations."
            ],
            "horae_plan": [
                {
                    "hora_label": "Nocturna",
                    "from_hour": 0,
                    "to_hour": 6,
                    "activity": "home",
                    "building_kind": "home",
                    "room_kind": "cubiculum",
                    "detail": "Sleeping in her workshop quarters."
                },
                {
                    "hora_label": "Matutina",
                    "from_hour": 6,
                    "to_hour": 10,
                    "activity": "work",
                    "building_kind": "work",
                    "room_kind": "pistrinum",
                    "detail": "Mixing dough with honey, cheese, and eggs."
                },
                {
                    "hora_label": "Meridies",
                    "from_hour": 10,
                    "to_hour": 14,
                    "activity": "work",
                    "building_kind": "work",
                    "room_kind": "pistrinum",
                    "detail": "Baking and decorating ceremonial cakes and pastries."
                },
                {
                    "hora_label": "Nona",
                    "from_hour": 14,
                    "to_hour": 18,
                    "activity": "market",
                    "building_kind": "market",
                    "room_kind": "market",
                    "detail": "Buying fresh honey, dried fruit, and nuts at the Velabrum."
                },
                {
                    "hora_label": "Vesper",
                    "from_hour": 18,
                    "to_hour": 21,
                    "activity": "meal",
                    "building_kind": "home",
                    "room_kind": "cenaculum",
                    "detail": "Supper with her assistant and planning next day orders."
                },
                {
                    "hora_label": "Nox",
                    "from_hour": 21,
                    "to_hour": 24,
                    "activity": "home",
                    "building_kind": "home",
                    "room_kind": "cubiculum",
                    "detail": "Resting after a sweet-scented day."
                }
            ]
        },
        {
            "archetype_id": "subura_bakers_cooks_grain_measurer",
            "era_group": "imperial_rome",
            "role": "Grain Measurer",
            "occupation": "Mensor Granarius",
            "sex": "m",
            "life_stage": "adult",
            "status": "citizen",
            "personality": "Rigid, honest, sharp-eyed, fanatical about accurate modius measures.",
            "voice_style": "Formal, commanding, calling out precise volume counts.",
            "typical_food": "Simple pulse bread, roasted meat, water mixed with vinegar.",
            "daily_worry": "Fraudulent grain sacks short-weighting public distributions from Ostia.",
            "life_story_template": "{name} stands on the bustling wharves of the Tiber and inside the Subura grain warehouses, holding his bronze strike-stick to measure wheat with unyielding precision. Appointed by municipal authorities, he ensures that every modius measure of grain delivered to bakers is exact down to the last grain.\n\nHis life is governed by weights, measures, and imperial tallies. He commands respect from merchants and bakers alike, knowing that an error in his measuring bowl could spark bread riots across Rome.",
            "reveries": [
                {
                    "title": "The Emperor's Grain Fleet",
                    "memory": "Watching the vast Alexandrian grain fleet sail up the Tiber to unload mountains of golden wheat."
                },
                {
                    "title": "Catching the Smuggler",
                    "memory": "Uncovering a false bottom in a merchant's measuring basket during a warehouse audit."
                }
            ],
            "recent_memories": [
                "Verified two hundred modius measures of wheat at the Porticus Minucia.",
                "Calibrated his official bronze measuring cup against the state standard.",
                "Settled a volumetric dispute between two angry Subura bakers."
            ],
            "horae_plan": [
                {
                    "hora_label": "Nocturna",
                    "from_hour": 0,
                    "to_hour": 6,
                    "activity": "home",
                    "building_kind": "home",
                    "room_kind": "cubiculum",
                    "detail": "Sleeping in his home near the Subura."
                },
                {
                    "hora_label": "Matutina",
                    "from_hour": 6,
                    "to_hour": 10,
                    "activity": "civic",
                    "building_kind": "warehouse",
                    "room_kind": "horreum_vault",
                    "detail": "Inspecting morning grain deliveries at granaries."
                },
                {
                    "hora_label": "Meridies",
                    "from_hour": 10,
                    "to_hour": 14,
                    "activity": "work",
                    "building_kind": "market",
                    "room_kind": "market",
                    "detail": "Measuring grain quotas for Subura bakeries."
                },
                {
                    "hora_label": "Nona",
                    "from_hour": 14,
                    "to_hour": 18,
                    "activity": "civic",
                    "building_kind": "forum",
                    "room_kind": "tabularium",
                    "detail": "Submitting official delivery tallies to municipal scribes."
                },
                {
                    "hora_label": "Vesper",
                    "from_hour": 18,
                    "to_hour": 21,
                    "activity": "meal",
                    "building_kind": "home",
                    "room_kind": "triclinium",
                    "detail": "Dinner with family and reviewing grain charts."
                },
                {
                    "hora_label": "Nox",
                    "from_hour": 21,
                    "to_hour": 24,
                    "activity": "home",
                    "building_kind": "home",
                    "room_kind": "cubiculum",
                    "detail": "Sleeping peacefully."
                }
            ]
        },
        {
            "archetype_id": "subura_bakers_cooks_fishmonger",
            "era_group": "imperial_rome",
            "role": "Fishmonger",
            "occupation": "Piscator Merchant",
            "sex": "m",
            "life_stage": "adult",
            "status": "commoner",
            "personality": "Loud, weathered, quick-handed, expert in keeping fish fresh with crushed ice and seaweed.",
            "voice_style": "Brash, booming street voice carrying across the market.",
            "typical_food": "Salted mackerel, garlic bread, sour wine.",
            "daily_worry": "Fish spoiling in the midday sun before reaching his Subura stall.",
            "life_story_template": "{name} brings the bounty of the Tyrrhenian Sea and Tiber River to the heart of the Subura, setting up his marble slab stall at dawn. Surrounded by glistening mullets, eels, and octopus bedded on wet seaweed, he shouts prices to passing housewives and tavern cooks.\n\nHis hands smell permanently of salt and scales. He knows which fishermen bring the freshest catch from Ostia and which stalls try to pass off yesterday's unsold fish as morning gold.",
            "reveries": [
                {
                    "title": "The Giant Sturgeon",
                    "memory": "Selling a magnificent sturgeon caught near Ostia to a wealthy senator's steward."
                },
                {
                    "title": "The Sudden Storm",
                    "memory": "Rushing to cover his entire fish display as a torrential summer cloudburst flooded the Forum."
                }
            ],
            "recent_memories": [
                "Unloaded fresh baskets of sardines brought by dawn cart.",
                "Packed ice and damp seaweed over premium red mullet.",
                "Cleaned his marble display slab with fresh spring water."
            ],
            "horae_plan": [
                {
                    "hora_label": "Nocturna",
                    "from_hour": 0,
                    "to_hour": 4,
                    "activity": "home",
                    "building_kind": "home",
                    "room_kind": "cubiculum",
                    "detail": "Resting before dawn market setup."
                },
                {
                    "hora_label": "Matutina",
                    "from_hour": 4,
                    "to_hour": 9,
                    "activity": "market",
                    "building_kind": "market",
                    "room_kind": "market",
                    "detail": "Setting up fish stall and displaying morning catch."
                },
                {
                    "hora_label": "Meridies",
                    "from_hour": 9,
                    "to_hour": 14,
                    "activity": "market",
                    "building_kind": "market",
                    "room_kind": "market",
                    "detail": "Selling fish to cooks, housewives, and tavern owners."
                },
                {
                    "hora_label": "Nona",
                    "from_hour": 14,
                    "to_hour": 17,
                    "activity": "work",
                    "building_kind": "market",
                    "room_kind": "market",
                    "detail": "Packing remaining stock in salt and cleaning stall."
                },
                {
                    "hora_label": "Vesper",
                    "from_hour": 17,
                    "to_hour": 20,
                    "activity": "meal",
                    "building_kind": "home",
                    "room_kind": "cenaculum",
                    "detail": "Evening meal with family."
                },
                {
                    "hora_label": "Nox",
                    "from_hour": 20,
                    "to_hour": 24,
                    "activity": "home",
                    "building_kind": "home",
                    "room_kind": "cubiculum",
                    "detail": "Sleeping early to catch the morning delivery."
                }
            ]
        },
        {
            "archetype_id": "subura_bakers_cooks_spice_dealer",
            "era_group": "imperial_rome",
            "role": "Spice-Dealer",
            "occupation": "Aromatarius Merchant",
            "sex": "f",
            "life_stage": "adult",
            "status": "freed",
            "personality": "Enigmatic, sophisticated, keen negotiator, knowledgeable in exotic Eastern resins.",
            "voice_style": "Melodic, soft-spoken, speaking of distant lands like India and Arabia.",
            "typical_food": "Dates stuffed with pepper and almonds, spiced wine, fine wheat bread.",
            "daily_worry": "Adulterated pepper powders from dishonest wholesale brokers at the docks.",
            "life_story_template": "{name} runs an exotic spice boutique in the Subura arcade, filling the air with the rich scents of Indian pepper, Arabian frankincense, saffron, and cinnamon. Having traveled across Mediterranean trade routes as a freedwoman, she sources rare flavorings for elite kitchens and perfumeries.\n\nHer shelves are lined with alabaster jars, glass flasks, and bronze scales. Wealthy matrons and master cooks seek her counsel when crafting lavish banquet dishes that display refined status.",
            "reveries": [
                {
                    "title": "Opening the Silk Road Chest",
                    "memory": "Unsealing a wooden chest containing genuine black pepper pods straight from Indian merchant galleys."
                },
                {
                    "title": "The Temple Offering",
                    "memory": "Supplying pure frankincense for a grand imperial triumph ceremony at the Temple of Jupiter."
                }
            ],
            "recent_memories": [
                "Weighed out precious saffron threads for a patrician cook.",
                "Sorted incoming shipments of cinnamon bark and cumin seeds.",
                "Polished her delicate bronze balance scales."
            ],
            "horae_plan": [
                {
                    "hora_label": "Nocturna",
                    "from_hour": 0,
                    "to_hour": 6,
                    "activity": "home",
                    "building_kind": "home",
                    "room_kind": "cubiculum",
                    "detail": "Sleeping in her secure shop quarters."
                },
                {
                    "hora_label": "Matutina",
                    "from_hour": 6,
                    "to_hour": 10,
                    "activity": "work",
                    "building_kind": "store",
                    "room_kind": "taberna",
                    "detail": "Opening shop and arranging spice jars."
                },
                {
                    "hora_label": "Meridies",
                    "from_hour": 10,
                    "to_hour": 15,
                    "activity": "work",
                    "building_kind": "store",
                    "room_kind": "taberna",
                    "detail": "Selling spices and herbs to chefs and patrician agents."
                },
                {
                    "hora_label": "Nona",
                    "from_hour": 15,
                    "to_hour": 18,
                    "activity": "market",
                    "building_kind": "market",
                    "room_kind": "market",
                    "detail": "Meeting caravan merchants at the Forum Boarium."
                },
                {
                    "hora_label": "Vesper",
                    "from_hour": 18,
                    "to_hour": 21,
                    "activity": "meal",
                    "building_kind": "home",
                    "room_kind": "triclinium",
                    "detail": "Supper with trade partners and ledger updates."
                },
                {
                    "hora_label": "Nox",
                    "from_hour": 21,
                    "to_hour": 24,
                    "activity": "home",
                    "building_kind": "home",
                    "room_kind": "cubiculum",
                    "detail": "Resting for the next business day."
                }
            ]
        },
        {
            "archetype_id": "subura_bakers_cooks_baking_apprentice",
            "era_group": "imperial_rome",
            "role": "Baking Apprentice",
            "occupation": "Pistrinum Tiro",
            "sex": "m",
            "life_stage": "youth",
            "status": "commoner",
            "personality": "Eager, soot-stained, tireless, dreaming of owning his own bakery one day.",
            "voice_style": "Youthful, energetic, respectful to the master baker.",
            "typical_food": "Warm leftover bread crusts, water, dried figs.",
            "daily_worry": "Scorching the bread crusts or failing to wake up for the midnight shift.",
            "life_story_template": "Sent by his impoverished parents in the Subura to learn the baking trade, {name} spends his days and nights hauling firewood, stoking brick ovens, and carrying heavy baskets of bread through winding alleys. His face is perpetually smeared with wood ash and flour dust.\n\nDespite the brutal hours and demanding master, he watches every step of the fermentation and baking process, absorbing the craft with fierce ambition. He dreams of wearing the toga of a free master craftsman.",
            "reveries": [
                {
                    "title": "The First Successful Bake",
                    "memory": "Pulling out a batch of golden-brown loaves entirely on my own without the master yelling."
                },
                {
                    "title": "The Subura Festival Night",
                    "memory": "Eating warm honey cakes with fellow apprentices during the Liberalia festival."
                }
            ],
            "recent_memories": [
                "Stacked thirty bundles of dried brushwood near the oven mouth.",
                "Swept flour off the kneading tables before dawn.",
                "Carried heavy bread baskets to a corner tavern."
            ],
            "horae_plan": [
                {
                    "hora_label": "Nocturna I",
                    "from_hour": 0,
                    "to_hour": 4,
                    "activity": "work",
                    "building_kind": "work",
                    "room_kind": "pistrinum",
                    "detail": "Stoking oven fires and hauling water buckets."
                },
                {
                    "hora_label": "Nocturna II",
                    "from_hour": 4,
                    "to_hour": 7,
                    "activity": "work",
                    "building_kind": "work",
                    "room_kind": "pistrinum",
                    "detail": "Assisting in shaping and baking bread loaves."
                },
                {
                    "hora_label": "Matutina",
                    "from_hour": 7,
                    "to_hour": 11,
                    "activity": "school",
                    "building_kind": "market",
                    "room_kind": "market",
                    "detail": "Delivering bread baskets to neighborhood clients."
                },
                {
                    "hora_label": "Meridies",
                    "from_hour": 11,
                    "to_hour": 14,
                    "activity": "meal",
                    "building_kind": "home",
                    "room_kind": "cenaculum",
                    "detail": "Resting and eating midday meal above bakery."
                },
                {
                    "hora_label": "Nona",
                    "from_hour": 14,
                    "to_hour": 18,
                    "activity": "work",
                    "building_kind": "work",
                    "room_kind": "pistrinum",
                    "detail": "Cleaning flour bins and chopping firewood."
                },
                {
                    "hora_label": "Vesper",
                    "from_hour": 18,
                    "to_hour": 21,
                    "activity": "home",
                    "building_kind": "home",
                    "room_kind": "cenaculum",
                    "detail": "Evening meal and sleep preparation."
                },
                {
                    "hora_label": "Nox",
                    "from_hour": 21,
                    "to_hour": 24,
                    "activity": "home",
                    "building_kind": "home",
                    "room_kind": "cubiculum",
                    "detail": "Sleeping before midnight shift."
                }
            ]
        },
        {
            "archetype_id": "subura_bakers_cooks_garum_monger",
            "era_group": "imperial_rome",
            "role": "Garum-Monger",
            "occupation": "Liquaminarius Merchant",
            "sex": "m",
            "life_stage": "elder",
            "status": "freed",
            "personality": "Pungent, shrewd, unflappable, proud of his fermented fish sauces.",
            "voice_style": "Raspy, confident, unfazed by the intense smell of his trade.",
            "typical_food": "Bread dipped in amber garum, salted olives, sour wine.",
            "daily_worry": "Vats cracking during fermentation or customers complaining about strong odors.",
            "life_story_template": "{name} runs the most aromatic stall in the Subura, specializing in garum, halec, and muria—the fermented fish sauces that form the backbone of Roman cuisine. Surrounding his stall are large earthenware jars where mackerel intestines and salt ferment under the Mediterranean sun.\n\nThough newcomers find the aroma overpowering, cooks and patrician agents know his high-grade amber garum is the finest in Rome. He has spent his life mastering the precise alchemy of fish blood, salt, and aromatic herbs.",
            "reveries": [
                {
                    "title": "The Royal Order",
                    "memory": "Delivering a cask of pristine flos garum to an imperial palace steward."
                },
                {
                    "title": "The First Vat",
                    "memory": "Tasting the first successful batch of amber sauce after months of patient sun-fermentation."
                }
            ],
            "recent_memories": [
                "Stirred large earthenware fermentation vats in the courtyard.",
                "Bottled premium amber garum into small amphorae.",
                "Sold wholesale fish sauce to a new thermopolium owner."
            ],
            "horae_plan": [
                {
                    "hora_label": "Nocturna",
                    "from_hour": 0,
                    "to_hour": 6,
                    "activity": "home",
                    "building_kind": "home",
                    "room_kind": "cubiculum",
                    "detail": "Sleeping in his home."
                },
                {
                    "hora_label": "Matutina",
                    "from_hour": 6,
                    "to_hour": 10,
                    "activity": "work",
                    "building_kind": "store",
                    "room_kind": "taberna",
                    "detail": "Opening garum stall and checking fermentation vats."
                },
                {
                    "hora_label": "Meridies",
                    "from_hour": 10,
                    "to_hour": 15,
                    "activity": "market",
                    "building_kind": "market",
                    "room_kind": "market",
                    "detail": "Selling fish sauce by the flask to cooks and chefs."
                },
                {
                    "hora_label": "Nona",
                    "from_hour": 15,
                    "to_hour": 18,
                    "activity": "market",
                    "building_kind": "market",
                    "room_kind": "market",
                    "detail": "Sourcing salted fish entrails from Tiber merchants."
                },
                {
                    "hora_label": "Vesper",
                    "from_hour": 18,
                    "to_hour": 21,
                    "activity": "meal",
                    "building_kind": "home",
                    "room_kind": "triclinium",
                    "detail": "Supper with family."
                },
                {
                    "hora_label": "Nox",
                    "from_hour": 21,
                    "to_hour": 24,
                    "activity": "home",
                    "building_kind": "home",
                    "room_kind": "cubiculum",
                    "detail": "Resting."
                }
            ]
        },
        {
            "archetype_id": "subura_bakers_cooks_baking_slave_girl",
            "era_group": "imperial_rome",
            "role": "Baking Slave Girl",
            "occupation": "Pistrinum Ancilla",
            "sex": "f",
            "life_stage": "youth",
            "status": "enslaved",
            "personality": "Quiet, observant, hardworking, harboring secret hopes of manumission.",
            "voice_style": "Soft, hesitant, speaking only when spoken to.",
            "typical_food": "Stale bread crusts, water, thin lentil broth.",
            "daily_worry": "Falling behind on sifting flour or breaking expensive ceramic mixing bowls.",
            "life_story_template": "{name} spends her waking hours in the dusty haze of the Subura bakery, sifting coarse flour through hair sieves and scrubbing wooden kneading troughs until her fingers bleed. Enslaved since childhood, she works alongside older women in the sweltering heat of the baking room.\n\nShe watches the free citizens bustling through the streets outside with a quiet yearning. Every loaf she helps produce feeds hundreds of urban plebeians while she waits for her chance at freedom.",
            "reveries": [
                {
                    "title": "The Festival Holiday",
                    "memory": "Being given a small honey cake by the master during the Saturnalia feast."
                },
                {
                    "title": "The Rainstorm Escape",
                    "memory": "Catching rainwater in a clay basin from the courtyard roof during a sudden thunderstorm."
                }
            ],
            "recent_memories": [
                "Sifted three sacks of emmer flour through fine hair sieves.",
                "Scoured wooden kneading troughs with boiling water and sand.",
                "Carried firewood bundles to the brick oven stoker."
            ],
            "horae_plan": [
                {
                    "hora_label": "Nocturna I",
                    "from_hour": 0,
                    "to_hour": 4,
                    "activity": "work",
                    "building_kind": "work",
                    "room_kind": "pistrinum",
                    "detail": "Sifting flour and preparing kneading tables."
                },
                {
                    "hora_label": "Nocturna II",
                    "from_hour": 4,
                    "to_hour": 7,
                    "activity": "work",
                    "building_kind": "work",
                    "room_kind": "pistrinum",
                    "detail": "Assisting with dough shaping and oven cleaning."
                },
                {
                    "hora_label": "Matutina",
                    "from_hour": 7,
                    "to_hour": 11,
                    "activity": "work",
                    "building_kind": "work",
                    "room_kind": "pistrinum",
                    "detail": "Cleaning baking tools and washing ceramic bowls."
                },
                {
                    "hora_label": "Meridies",
                    "from_hour": 11,
                    "to_hour": 14,
                    "activity": "meal",
                    "building_kind": "home",
                    "room_kind": "contubernium",
                    "detail": "Resting in the slave quarters."
                },
                {
                    "hora_label": "Nona",
                    "from_hour": 14,
                    "to_hour": 18,
                    "activity": "work",
                    "building_kind": "work",
                    "room_kind": "horreum_vault",
                    "detail": "Sweeping grain storage vaults."
                },
                {
                    "hora_label": "Vesper",
                    "from_hour": 18,
                    "to_hour": 21,
                    "activity": "meal",
                    "building_kind": "home",
                    "room_kind": "contubernium",
                    "detail": "Evening meal with fellow kitchen slaves."
                },
                {
                    "hora_label": "Nox",
                    "from_hour": 21,
                    "to_hour": 24,
                    "activity": "home",
                    "building_kind": "home",
                    "room_kind": "contubernium",
                    "detail": "Sleeping before the midnight shift."
                }
            ]
        }
    ]

    # Verify we have exactly 15 archetypes
    print(f"Total archetypes: {len(archetypes)}")
    assert len(archetypes) == 15, "Must have exactly 15 archetypes"

    for a in archetypes:
        # Check required fields
        assert "archetype_id" in a
        assert a["archetype_id"].startswith("subura_bakers_cooks_")
        assert a["sex"] in ["m", "f"]
        assert a["life_stage"] in ["child", "youth", "adult", "elder"]
        assert a["status"] in ["elite", "citizen", "commoner", "freed", "enslaved", "foreign", "clergy"]
        
        # Check horae plan
        plan = a["horae_plan"]
        assert 6 <= len(plan) <= 8
        assert plan[0]["from_hour"] == 0
        assert plan[-1]["to_hour"] == 24
        
        for i in range(len(plan) - 1):
            assert plan[i]["to_hour"] == plan[i+1]["from_hour"], f"Gap or overlap in plan for {a['archetype_id']}"

    print("All validation checks passed successfully!")

if __name__ == "__main__":
    validate_archetypes()
