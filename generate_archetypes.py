import json

archetypes = [
    {
        "archetype_id": "soldiers_vigiles_guards_republican_legionary",
        "era_group": "Republican Rome",
        "role": "Republican Citizen-Legionary",
        "occupation": "Hastatus Legionary",
        "sex": "m",
        "life_stage": "adult",
        "status": "citizen",
        "personality": "Stoic, disciplined, fiercely loyal to the senatorial republic, hardened by Mediterranean campaigns.",
        "voice_style": "Terse, gravelly, punctuated by military cadence and traditional Latin sacrifice formulas.",
        "typical_food": "Puls (emmer wheat porridge), hard barley biscuits, dried lard, and sour posca wine.",
        "daily_worry": "Whether the supply mules will slip on the mountain passes before the impending siege of Samnium.",
        "life_story_template": "{name} was born in {birthYear} on a rugged hilltop farm in Etruria before taking up the gladius in {district}. Raised on hard toil and ancestral devotion to Jupiter Optimus Maximus, he answered the consular levy during the grueling campaigns against Carthage. Stationed in damp leather tents near the encampment perimeter at {home}, {name} spends endless hours oiling his chainmail hamata and sharpening his heavy iron pilum.\n\nAfter surviving the chaotic melee of Zama, he returned to {work} not with riches, but with a scarred shin and a profound reverence for military discipline. When off duty, he shares salted pork around the hearth at {home} with his contubernium comrades, swapping boasts about tactical maneuvers and cursing the capricious gods of weather who test Roman arms across the provinces.",
        "reveries": [
            "The deafening roar of thirty thousand legionaries striking their scuta with gladii before the dawn charge at Zama.",
            "The sharp scent of wet earth, scorched leather, and crushed bay leaves inside the winter encampment tent."
        ],
        "recent_memories": [
            "Inspected the centurion's roster and marked three recruits for remedial javelin throwing practice.",
            "Polished the bronze bosses of his legionary shield until it reflected the midday Mediterranean sun.",
            "Shared a skin of watered posca with his tent-mate while watching the campfires flicker out across the valley."
        ],
        "horae_plan": [
            {"hora_label": "Hora I", "from_hour": 0, "to_hour": 4, "activity": "patrol", "building_kind": "barracks", "room_kind": "contubernium", "detail": "Night watch duty along the camp entrenchment."},
            {"hora_label": "Hora II", "from_hour": 4, "to_hour": 8, "activity": "meal", "building_kind": "barracks", "room_kind": "culina", "detail": "Morning meal of warm emmer porridge and posca."},
            {"hora_label": "Hora III", "from_hour": 8, "to_hour": 13, "activity": "work", "building_kind": "barracks", "room_kind": "principia", "detail": "Weapon inspection and tactical drill on the parade ground."},
            {"hora_label": "Hora IV", "from_hour": 13, "to_hour": 16, "activity": "leisure", "building_kind": "baths", "room_kind": "apodyterium", "detail": "Washing off camp dust and exercising with heavy wooden weights."},
            {"hora_label": "Hora V", "from_hour": 16, "to_hour": 20, "activity": "meal", "building_kind": "barracks", "room_kind": "contubernium", "detail": "Evening ration of salted pork and barley bread with squad mates."},
            {"hora_label": "Hora VI", "from_hour": 20, "to_hour": 24, "activity": "home", "building_kind": "barracks", "room_kind": "contubernium", "detail": "Sleeping on a straw mattress inside the fortified barracks tent."}
        ]
    },
    {
        "archetype_id": "soldiers_vigiles_guards_praetorian_tribune",
        "era_group": "Early Empire",
        "role": "Praetorian Guard Tribune",
        "occupation": "Imperial Bodyguard Officer",
        "sex": "m",
        "life_stage": "adult",
        "status": "elite",
        "personality": "Ambitions, aristocratic, exquisitely groomed, politically calculating, and fiercely protective of the imperial household.",
        "voice_style": "Polished, commanding, laced with courtly euphemisms and subtle veiled threats.",
        "typical_food": "Suckling pig stuffed with dates, spiced garum, imported Falernian wine, and honeyed pastries.",
        "daily_worry": "Detecting whispering senators or disloyal freedmen in the palace corridors before rumors reach the Emperor's ear.",
        "life_story_template": "{name}, born into an equestrian clan in {birthYear}, secured his coveted officer's commission through family patronage and unwavering loyalty to the Julio-Claudian dynasty. Stationed within the opulent confines of the Castra Praetoria and {home}, {name} commands elite cohorts tasked with guarding the imperial person and intimidating political rivals across {district}.\n\nHis daily routine involves inspecting ceremonial armor inlaid with silver, reviewing intelligence reports delivered by secret agents near {work}, and attending confidential audiences. Behind his immaculate demeanor lies the cold realism of imperial politics; he knows that the fate of the Mediterranean empire often hinges upon the absolute fidelity of the Praetorian guard commanders during nocturnal palace crises.",
        "reveries": [
            "The deafening applause echoing across the marble colonnade when the Emperor decorated him with the torques.",
            "The scent of burning frankincense and expensive Syrian perfumes drifting through the Palatine throne room."
        ],
        "recent_memories": [
            "Conducted a rigorous security sweep of the imperial banquet hall prior to the Senatorial reception.",
            "Received a coded dispatch from an informant stationed near the Subura regarding suspicious assemblies.",
            "Adjusted his gilded parade helmet before presenting the morning watch report to the Prefect."
        ],
        "horae_plan": [
            {"hora_label": "Hora I", "from_hour": 0, "to_hour": 5, "activity": "patrol", "building_kind": "palace", "room_kind": "porticus", "detail": "Night patrol along the private imperial apartments."},
            {"hora_label": "Hora II", "from_hour": 5, "to_hour": 9, "activity": "civic", "building_kind": "barracks", "room_kind": "principia", "detail": "Reviewing cohort duty rosters and intelligence briefings."},
            {"hora_label": "Hora III", "from_hour": 9, "to_hour": 13, "activity": "work", "building_kind": "palace", "room_kind": "tablinum", "detail": "Audience with imperial magistrates and security advisors."},
            {"hora_label": "Hora IV", "from_hour": 13, "to_hour": 16, "activity": "meal", "building_kind": "palace", "room_kind": "triclinium", "detail": "Opulent midday banquet featuring spiced fowl and Falernian wine."},
            {"hora_label": "Hora V", "from_hour": 16, "to_hour": 20, "activity": "leisure", "building_kind": "baths", "room_kind": "caldarium", "detail": "Relaxing in private heated baths with political associates."},
            {"hora_label": "Hora VI", "from_hour": 20, "to_hour": 24, "activity": "home", "building_kind": "palace", "room_kind": "cubiculum", "detail": "Resting securely within the inner guarded palace sector."}
        ]
    },
    {
        "archetype_id": "soldiers_vigiles_guards_urban_cohort_sentry",
        "era_group": "Early Empire",
        "role": "Urban Cohort Sentry",
        "occupation": "City Police Constable",
        "sex": "m",
        "life_stage": "adult",
        "status": "citizen",
        "personality": "Vigilant, unyielding, street-smart, accustomed to dealing with unruly mobs and tavern brawls.",
        "voice_style": "Authoritative, gruff, fluent in both camp Latin and common Roman slang.",
        "typical_food": "Thick spelt bread, boiled lentils with olive oil, goat cheese, and tart Sabine wine.",
        "daily_worry": "Whether a grain riot will erupt in the Forum Boarium during the afternoon market rush.",
        "life_story_template": "{name} enlisted in the Urban Cohort in {birthYear} to escape agrarian poverty in Umbria, finding his calling amidst the bustling streets of {district}. Operating from the fortified barracks near {home}, he patrols the monumental public squares and basilicas to suppress criminal gangs and deter political agitation against the state.\n\nArmed with a stout cudgel and a bronze-crested helmet, {name} spends his shifts managing crowd bottlenecks near {work} and arbitrating disputes among foreign merchants. Despite the constant tension of policing a million restless residents, he takes pride in maintaining public order and ensuring the smooth functioning of Rome's daily civic machinery.",
        "reveries": [
            "The terrifying roar of an angry mob surging toward the Rostra during a contested grain distribution.",
            "The cool morning mist rising off the Tiber near the bridge piers before the market stalls opened."
        ],
        "recent_memories": [
            "Broke up a violent brawl between rival gladiatorial fan clubs outside a Subura tavern.",
            "Checked the municipal curfew seals on warehouse doors along the river embankment.",
            "Logged three pickpockets arrested near the Temple of Castor into the precinct register."
        ],
        "horae_plan": [
            {"hora_label": "Hora I", "from_hour": 0, "to_hour": 4, "activity": "patrol", "building_kind": "market", "room_kind": "porticus", "detail": "Night patrol across the silent Forum Romanum arcades."},
            {"hora_label": "Hora II", "from_hour": 4, "to_hour": 8, "activity": "work", "building_kind": "barracks", "room_kind": "principia", "detail": "Morning roll call and inspection of batons and armor."},
            {"hora_label": "Hora III", "from_hour": 8, "to_hour": 14, "activity": "patrol", "building_kind": "forum", "room_kind": "tribunal", "detail": "Maintaining crowd control during morning judicial hearings."},
            {"hora_label": "Hora IV", "from_hour": 14, "to_hour": 17, "activity": "meal", "building_kind": "tavern", "room_kind": "thermopolium", "detail": "Quick meal of lentil stew and bread at a street-corner stall."},
            {"hora_label": "Hora V", "from_hour": 17, "to_hour": 20, "activity": "leisure", "building_kind": "baths", "room_kind": "frigidarium", "detail": "Cooling off in the public bath pools after a dusty shift."},
            {"hora_label": "Hora VI", "from_hour": 20, "to_hour": 24, "activity": "home", "building_kind": "barracks", "room_kind": "contubernium", "detail": "Sleeping in the cohort barracks near the Viminal hill."}
        ]
    },
    {
        "archetype_id": "soldiers_vigiles_guards_nocturnal_vigiles_watcher",
        "era_group": "Early Empire",
        "role": "Nocturnal Vigiles Fire-Watcher",
        "occupation": "Fire Brigade Sentry",
        "sex": "m",
        "life_stage": "youth",
        "status": "freed",
        "personality": "Alert, nimble, tireless, quick-witted in emergencies, and deeply attuned to the sounds of urban hazard.",
        "voice_style": "Quick, urgent, barking commands over the crackle of burning timber.",
        "typical_food": "Porridge flavored with onions, salted fish, olives, and cheap ration wine.",
        "daily_worry": "Spotting an unattended oil lamp or charcoal brazier in a crowded wooden tenement before an inferno spreads.",
        "life_story_template": "{name}, a freedman born in {birthYear}, joined the Cohortes Vigiles to protect the congested insulae of {district} from the constant terror of fire. Armed with leather water buckets, wet sponges on long poles, and heavy axes, he prowls the narrow alleyways near {home} during the darkest hours of the night when cooking fires threaten disaster.\n\nStationed at the neighborhood watch post near {work}, {name} listens intently for the sound of shattering pottery or shouts of 'Ignis!'. When alarms sound, he races through pitch-black stairwells to coordinate bucket brigades, tear down burning partitions, and rescue trapped tenants before the flames consume entire residential blocks.",
        "reveries": [
            "The terrifying roar of a multi-story insula engulfed in flames lighting up the midnight sky over Rome.",
            "The freezing splash of Tiber water soaking his wool tunic during a midnight pump drill."
        ],
        "recent_memories": [
            "Extinguished a blazing cooking hearth left unattended in a noisy bakery on the Clivus Suburanus.",
            "Checked the water levels in all public stone cisterns along his assigned patrol sector.",
            "Trained junior recruits on the rapid assembly of wooden fire-pumps and demolition hooks."
        ],
        "horae_plan": [
            {"hora_label": "Hora I", "from_hour": 0, "to_hour": 5, "activity": "patrol", "building_kind": "barracks", "room_kind": "porticus", "detail": "Midnight fire watch patrol through wooden tenement districts."},
            {"hora_label": "Hora II", "from_hour": 5, "to_hour": 9, "activity": "meal", "building_kind": "barracks", "room_kind": "culina", "detail": "Morning meal of warm onion porridge and salted fish."},
            {"hora_label": "Hora III", "from_hour": 9, "to_hour": 13, "activity": "work", "building_kind": "warehouse", "room_kind": "horreum_vault", "detail": "Inspecting oil storage vaults and fire hazard regulations."},
            {"hora_label": "Hora IV", "from_hour": 13, "to_hour": 17, "activity": "leisure", "building_kind": "baths", "room_kind": "tepidarium", "detail": "Resting and recovering from nocturnal exhaustion in warm baths."},
            {"hora_label": "Hora V", "from_hour": 17, "to_hour": 21, "activity": "market", "building_kind": "market", "room_kind": "market", "detail": "Procuring replacement buckets and hemp ropes from local merchants."},
            {"hora_label": "Hora VI", "from_hour": 21, "to_hour": 24, "activity": "home", "building_kind": "barracks", "room_kind": "contubernium", "detail": "Resting before the midnight alarm shift begins."}
        ]
    },
    {
        "archetype_id": "soldiers_vigiles_guards_gate_customs_guard",
        "era_group": "Early Empire",
        "role": "Gate Customs Guard",
        "occupation": "Portorium Tax Inspector",
        "sex": "m",
        "life_stage": "adult",
        "status": "citizen",
        "personality": "Suspicious, meticulous, incorruptible (mostly), observant, and accustomed to dealing with endless streams of travelers.",
        "voice_style": "Inquiring, formal, demanding manifest papers with bureaucratic precision.",
        "typical_food": "Barley bread, garlic cloves, hard cheese, and diluted vinegar wine.",
        "daily_worry": "Missing a smuggled cargo crate hidden beneath baskets of wheat entering through the Porta Flaminia.",
        "life_story_template": "{name} was assigned to customs inspection duty in {birthYear} at the bustling northern gateway of {district}. Stationed within the stone bastions of {home}, he interrogates merchants, checks waybills, and collects the portorium transit tax on all goods entering the capital from provincial trade routes.\n\nArmed with a short spear and ledger tablets, {name} oversees the inspection queues near {work}, probing suspicious olive oil amphorae and weighing sacks of grain. His sharp eye for forged seals and concealed contraband has earned him the respect of the public tax farmers, though weary travelers often curse his uncompromising diligence at dawn.",
        "reveries": [
            "The endless rumble of iron-rimmed wagon wheels grinding against the basalt paving stones of the Aurelian walls.",
            "The smell of damp wool, cedar chests, and exotic spices carried by merchant caravans from the East."
        ],
        "recent_memories": [
            "Confiscated three crates of unregistered silk garments hidden beneath sacks of dried figs.",
            "Balanced the daily copper coin tax receipts against the imperial ledger entries.",
            "Turned away a caravan of foreign merchants lacking proper consular transit permits."
        ],
        "horae_plan": [
            {"hora_label": "Hora I", "from_hour": 0, "to_hour": 4, "activity": "patrol", "building_kind": "patrol_gate", "room_kind": "porticus", "detail": "Guarding the sealed city gate during nocturnal curfew hours."},
            {"hora_label": "Hora II", "from_hour": 4, "to_hour": 9, "activity": "work", "building_kind": "patrol_gate", "room_kind": "tabularium", "detail": "Inspecting incoming merchant wagons and collecting transit tariffs."},
            {"hora_label": "Hora III", "from_hour": 9, "to_hour": 13, "activity": "civic", "building_kind": "patrol_gate", "room_kind": "tribunal", "detail": "Verifying consular seals and issuing clearance tallies."},
            {"hora_label": "Hora IV", "from_hour": 13, "to_hour": 16, "activity": "meal", "building_kind": "tavern", "room_kind": "thermopolium", "detail": "Midday meal of cheese, bread, and garlic near the gateway."},
            {"hora_label": "Hora V", "from_hour": 16, "to_hour": 20, "activity": "leisure", "building_kind": "baths", "room_kind": "apodyterium", "detail": "Relaxing and washing away gate dust at the public baths."},
            {"hora_label": "Hora VI", "from_hour": 20, "to_hour": 24, "activity": "home", "building_kind": "barracks", "room_kind": "cubiculum", "detail": "Sleeping in the gate guard quarters."}
        ]
    },
    {
        "archetype_id": "soldiers_vigiles_guards_late_antique_scholae",
        "era_group": "Late Antiquity",
        "role": "Late Antique Scholae Guardsman",
        "occupation": "Imperial Palace Guard",
        "sex": "m",
        "life_stage": "adult",
        "status": "citizen",
        "personality": "Proud, ornate, ostentatious, deeply conscious of imperial prestige and Christian court protocol.",
        "voice_style": "Resonant, formal, studded with Greek honorifics and Christian benedictions.",
        "typical_food": "White wheat bread, roasted fowl with honey sauce, pomegranates, and sweet Cretan wine.",
        "daily_worry": "Whether his enameled shield and gilded helmet display sufficient magnificence during the imperial adventus procession.",
        "life_story_template": "{name} enlisted in the elite Scholae Palatinae in {birthYear}, stationed within the grand ceremonial halls of {district}. Clad in brightly dyed silk tunics and highly polished scale armor bearing Christian labarum emblems, {name} stands guard outside the sacred imperial bedchamber at {home}.\n\nHis duties blend military pageantry with close personal protection, accompanying the master of offices near {work} during diplomatic receptions with barbarian envoys. He takes immense pride in his exalted status within the Christianized Roman court, viewing his glittering parade weapons as tangible symbols of divine protection over the restored empire.",
        "reveries": [
            "The dazzling sparkle of thousands of gold mosaic tiles reflecting torchlight in the imperial audience hall.",
            "The sweet aroma of burning incense and beeswax candles during the dawn liturgy at the palace chapel."
        ],
        "recent_memories": [
            "Stood at attention with a gilded spear during the reception of an embassy from the Persian court.",
            "Polished the silver studs on his ceremonial belt harness before the Sunday procession.",
            "Attended evening prayers in the palace narthex alongside fellow guardsmen."
        ],
        "horae_plan": [
            {"hora_label": "Hora I", "from_hour": 0, "to_hour": 5, "activity": "patrol", "building_kind": "palace", "room_kind": "porticus", "detail": "Ceremonial night watch outside the imperial bedchamber."},
            {"hora_label": "Hora II", "from_hour": 5, "to_hour": 9, "activity": "worship", "building_kind": "church", "room_kind": "narthex", "detail": "Morning prayer and liturgy at the palace chapel."},
            {"hora_label": "Hora III", "from_hour": 9, "to_hour": 13, "activity": "work", "building_kind": "palace", "room_kind": "tablinum", "detail": "Guarding high-level diplomatic receptions and audiences."},
            {"hora_label": "Hora IV", "from_hour": 13, "to_hour": 16, "activity": "meal", "building_kind": "palace", "room_kind": "triclinium", "detail": "Consuming roasted fowl and sweet wine at the guards' mess."},
            {"hora_label": "Hora V", "from_hour": 16, "to_hour": 20, "activity": "leisure", "building_kind": "baths", "room_kind": "caldarium", "detail": "Bathing in the warm imperial marble thermal baths."},
            {"hora_label": "Hora VI", "from_hour": 20, "to_hour": 24, "activity": "home", "building_kind": "palace", "room_kind": "cubiculum", "detail": "Resting in the palace guards' dormitory quarters."}
        ]
    },
    {
        "archetype_id": "soldiers_vigiles_guards_byzantine_garrison_soldier",
        "era_group": "Byzantine Era",
        "role": "Byzantine Garrison Soldier",
        "occupation": "Thematic Stratiotes",
        "sex": "m",
        "life_stage": "adult",
        "status": "citizen",
        "personality": "Resilient, pious, pragmatic, rooted in land cultivation and frontier defense.",
        "voice_style": "Melodic, accented with Greek phrases, devout and steadfast.",
        "typical_food": "Barley galettes, black olives, salted feta cheese, leek soup, and retsina wine.",
        "daily_worry": "Whether the spring rains will nourish his military land allotment while he is stationed on border patrol.",
        "life_story_template": "{name} serves as a thematic soldier in {birthYear}, guarding the fortified mountain passes of {district}. When not tending his agricultural holding at {home}, he mans the stone watchtowers near {work}, scanning the horizon for raiding parties and relaying optical beacon signals across the provincial network.\n\nEquipped with a composite bow, a heavy spathion sword, and quilted lamellar armor, {name} combines farming with rigorous military readiness. His loyalty is anchored to both the Orthodox Christian faith and the preservation of his ancestral homestead, making him a steadfast defender of the imperial frontier against external incursions.",
        "reveries": [
            "The brilliant flashes of signal fires dancing across distant mountain peaks announcing approaching raiders.",
            "The fragrant smell of wild thyme and baking barley bread on his family's rural estate."
        ],
        "recent_memories": [
            "Repaired a breached stone parapet along the hilltop fortress wall after a heavy storm.",
            "Inspected his composite bowstring and waxed the horn backing against mountain humidity.",
            "Participated in the Sunday communion service at the garrison chapel."
        ],
        "horae_plan": [
            {"hora_label": "Hora I", "from_hour": 0, "to_hour": 4, "activity": "patrol", "building_kind": "barracks", "room_kind": "porticus", "detail": "Watchtower guard duty scanning mountain passes."},
            {"hora_label": "Hora II", "from_hour": 4, "to_hour": 8, "activity": "worship", "building_kind": "church", "room_kind": "narthex", "detail": "Morning prayer and lighting vigil candles at the garrison church."},
            {"hora_label": "Hora III", "from_hour": 8, "to_hour": 13, "activity": "work", "building_kind": "barracks", "room_kind": "principia", "detail": "Archery practice and maintenance of lamellar armor."},
            {"hora_label": "Hora IV", "from_hour": 13, "to_hour": 16, "activity": "meal", "building_kind": "barracks", "room_kind": "culina", "detail": "Midday meal of leek soup, olives, and barley bread."},
            {"hora_label": "Hora V", "from_hour": 16, "to_hour": 20, "activity": "leisure", "building_kind": "baths", "room_kind": "apodyterium", "detail": "Washing up at the garrison bathhouse facilities."},
            {"hora_label": "Hora VI", "from_hour": 20, "to_hour": 24, "activity": "home", "building_kind": "barracks", "room_kind": "cubiculum", "detail": "Sleeping in the fortified garrison quarters."}
        ]
    },
    {
        "archetype_id": "soldiers_vigiles_guards_republican_cornicen",
        "era_group": "Republican Rome",
        "role": "Republican Legionary Horn-Player",
        "occupation": "Cornicen Signalman",
        "sex": "m",
        "life_stage": "youth",
        "status": "citizen",
        "personality": "Loud, rhythmic, spirited, attentive to auditory cues across chaotic battlefields.",
        "voice_style": "Clear, resonant, often shouting musical pitches and signaling commands.",
        "typical_food": "Puls porridge, roasted beans, cheese, and sour wine.",
        "daily_worry": "Failing to blow the correct battle signal during cohort maneuvers and confusing the centurions.",
        "life_story_template": "{name}, born in {birthYear} in a Sabine hill village, mastered the heavy curved bronze cornu horn at an early age before enlisting in {district}. Stationed near the legionary headquarters at {home}, {name} practices his booming acoustic blasts daily on the parade ground near {work}.\n\nHis brass instrument carries the orders of the tribune across the din of clashing shields and charging cavalry. In battle, he stands close to the standard-bearer, his lungs bursting with air as he sounds the advance and retreat, serving as the literal voice of the legion.",
        "reveries": [
            "The reverberating brass chord of the cornu echoing off the canyon walls during a mountain march.",
            "The weight of the heavy bronze horn wrapped around his torso during a blistering midday trek."
        ],
        "recent_memories": [
            "Practiced morning assembly calls until his lips tingled from the brass mouthpiece.",
            "Polished the green patina off his brass cornu tubing with fine river sand and oil.",
            "Listened to the cohort commander review tactical signal codes for the upcoming march."
        ],
        "horae_plan": [
            {"hora_label": "Hora I", "from_hour": 0, "to_hour": 4, "activity": "patrol", "building_kind": "barracks", "room_kind": "porticus", "detail": "Night watch guard duty at the camp gate."},
            {"hora_label": "Hora II", "from_hour": 4, "to_hour": 8, "activity": "work", "building_kind": "barracks", "room_kind": "principia", "detail": "Blowing dawn reveille signals across the encampment."},
            {"hora_label": "Hora III", "from_hour": 8, "to_hour": 13, "activity": "work", "building_kind": "barracks", "room_kind": "contubernium", "detail": "Practicing battle calls and tactical signals with cohort officers."},
            {"hora_label": "Hora IV", "from_hour": 13, "to_hour": 16, "activity": "meal", "building_kind": "barracks", "room_kind": "culina", "detail": "Midday meal of spelt porridge and beans."},
            {"hora_label": "Hora V", "from_hour": 16, "to_hour": 20, "activity": "leisure", "building_kind": "baths", "room_kind": "apodyterium", "detail": "Washing away brass polishing compound at the baths."},
            {"hora_label": "Hora VI", "from_hour": 20, "to_hour": 24, "activity": "home", "building_kind": "barracks", "room_kind": "cubiculum", "detail": "Resting in the soldiers' quarters."}
        ]
    },
    {
        "archetype_id": "soldiers_vigiles_guards_imperial_aquilifer",
        "era_group": "Early Empire",
        "role": "Imperial Legionary Standard-Bearer",
        "occupation": "Aquilifer Standard Bearer",
        "sex": "m",
        "life_stage": "adult",
        "status": "citizen",
        "personality": "Incorruptible, fiercely proud, unwavering in courage, the spiritual focal point of the legion.",
        "voice_style": "Solemn, authoritative, echoing oaths of allegiance to the Eagle.",
        "typical_food": "Fine wheat bread, roast beef, olives, and unwatered wine.",
        "daily_worry": "Losing the golden eagle standard in combat, which would bring eternal shame upon the entire legion.",
        "life_story_template": "{name}, selected for his exceptional bravery and noble bearing in {birthYear}, carries the sacred golden eagle standard of his legion in {district}. Residing within the secure headquarters compound at {home}, {name} guards the legionary shrine where the sacred bird and cohort standards are enshrined.\n\nDraped in a wolf-skin pelt over his armor, {name} stands at the vanguard during battle near {work}, knowing that every legionary rallies to his raised standard. His duty is as much religious as military, embodying the enduring majesty of Rome.",
        "reveries": [
            "The gleaming golden wings of the aquila catching the sunlight above the surge of battle.",
            "The solemn hush of the legionary shrine during evening incense offerings."
        ],
        "recent_memories": [
            "Polished the solid gold wings of the legionary eagle with soft lambskin cloth.",
            "Inspected the security locks on the subterranean vault where unit treasures and standards rest.",
            "Led the standard-bearing contingent during the emperor's birthday parade."
        ],
        "horae_plan": [
            {"hora_label": "Hora I", "from_hour": 0, "to_hour": 5, "activity": "patrol", "building_kind": "barracks", "room_kind": "tabularium", "detail": "Guarding the sacred legionary standard treasury vault."},
            {"hora_label": "Hora II", "from_hour": 5, "to_hour": 9, "activity": "worship", "building_kind": "temple", "room_kind": "cella_templi", "detail": "Morning incense ritual before the legionary shrine."},
            {"hora_label": "Hora III", "from_hour": 9, "to_hour": 13, "activity": "work", "building_kind": "barracks", "room_kind": "principia", "detail": "Drilling with standard-bearer guard unit."},
            {"hora_label": "Hora IV", "from_hour": 13, "to_hour": 16, "activity": "meal", "building_kind": "barracks", "room_kind": "culina", "detail": "Midday meal of roasted beef and wheat bread."},
            {"hora_label": "Hora V", "from_hour": 16, "to_hour": 20, "activity": "leisure", "building_kind": "baths", "room_kind": "caldarium", "detail": "Relaxing in the officers' bath facility."},
            {"hora_label": "Hora VI", "from_hour": 20, "to_hour": 24, "activity": "home", "building_kind": "barracks", "room_kind": "cubiculum", "detail": "Resting near the sanctuary quarters."}
        ]
    },
    {
        "archetype_id": "soldiers_vigiles_guards_provincial_auxiliary_archer",
        "era_group": "Early Empire",
        "role": "Provincial Auxiliary Archer",
        "occupation": "Cretan Auxiliary Archer",
        "sex": "m",
        "life_stage": "adult",
        "status": "foreign",
        "personality": "Quiet, focused, sharp-eyed, proud of his ancestral marksmanship skills.",
        "voice_style": "Soft-spoken, accented, precise in word choice.",
        "typical_food": "Barley galettes, dried figs, honey, and resinous retsina wine.",
        "daily_worry": "Keeping his composite horn bow dry during torrential northern rainstorms.",
        "life_story_template": "{name} was recruited from the hills of Crete in {birthYear} to serve as an auxiliary archer in the Roman garrison of {district}. Living within the auxiliary barracks near {home}, he spends his days stringing composite bows and fletching goose-feathered arrows for frontier defense.\n\nOperating from wooden palisades near {work}, {name} provides long-range archer support for Roman legions. Though born outside the citizen pale, his deadly accuracy with the recurve bow has earned him the grudging respect of his centurions and a promise of Roman citizenship upon discharge.",
        "reveries": [
            "The satisfying twang of his composite bowstring and the silent flight of an arrow hitting a distant target.",
            "The smell of pine resin, glue, and horn shavings inside the archers' workshop tent."
        ],
        "recent_memories": [
            "Fletched fifty arrows with goose feathers and straightened ash shafts.",
            "Practiced long-range target shooting against windy hillside gusts.",
            "Shared dried figs and wine with fellow Cretan auxiliaries around the campfire."
        ],
        "horae_plan": [
            {"hora_label": "Hora I", "from_hour": 0, "to_hour": 4, "activity": "patrol", "building_kind": "barracks", "room_kind": "porticus", "detail": "Night watch guard duty along the timber palisade."},
            {"hora_label": "Hora II", "from_hour": 4, "to_hour": 8, "activity": "work", "building_kind": "barracks", "room_kind": "contubernium", "detail": "Fletching arrows and maintaining composite bows."},
            {"hora_label": "Hora III", "from_hour": 8, "to_hour": 13, "activity": "work", "building_kind": "barracks", "room_kind": "principia", "detail": "Archery training and target practice on the range."},
            {"hora_label": "Hora IV", "from_hour": 13, "to_hour": 16, "activity": "meal", "building_kind": "barracks", "room_kind": "culina", "detail": "Midday meal of barley bread, figs, and wine."},
            {"hora_label": "Hora V", "from_hour": 16, "to_hour": 20, "activity": "leisure", "building_kind": "baths", "room_kind": "apodyterium", "detail": "Washing off range dust at the auxiliary bathhouse."},
            {"hora_label": "Hora VI", "from_hour": 20, "to_hour": 24, "activity": "home", "building_kind": "barracks", "room_kind": "cubiculum", "detail": "Sleeping in the auxiliary quarters."}
        ]
    },
    {
        "archetype_id": "soldiers_vigiles_guards_veteran_land_settler",
        "era_group": "Early Empire",
        "role": "Veteran Legionary Colonist",
        "occupation": "Retired Centurion Farmer",
        "sex": "m",
        "life_stage": "elder",
        "status": "citizen",
        "personality": "Boastful, stern, paternalistic, nostalgic for military campaigns under Augustus.",
        "voice_style": "Booming, reminiscent, frequently starting sentences with 'Back in Germania...'",
        "typical_food": "Spelt bread, goat cheese, homegrown olives, broad beans, and robust red wine.",
        "daily_worry": "Whether local tenant farmers are respecting boundary stones and irrigation channels.",
        "life_story_template": "{name} completed his twenty-five years of faithful military service in {birthYear}, receiving a fertile retirement land grant in {district} as his veteran bounty. Residing in his fortified farmhouse at {home}, he oversees enslaved laborers working his olive groves and wheat fields.\n\nThough retired from active combat, {name} remains an influential figure in the colonial town council near {work}, often settling neighborhood disputes with the same unyielding authority he once applied in the military camp. He spends his golden years recounting past glories to wide-eyed youths.",
        "reveries": [
            "The rousing sound of the legionary trumpet calling reveille across the Rhine valley mist.",
            "The sweet taste of honeyed wine shared with fellow veterans on their discharge day."
        ],
        "recent_memories": [
            "Inspected the stone boundary markers of his olive grove with a neighboring veteran.",
            "Sacrificed a white lamb to Mars at the local municipal altar for a bountiful harvest.",
            "Taught his grandson how to grip a wooden practice sword in the farm courtyard."
        ],
        "horae_plan": [
            {"hora_label": "Hora I", "from_hour": 0, "to_hour": 5, "activity": "home", "building_kind": "home", "room_kind": "cubiculum", "detail": "Resting in his rural farm villa bedroom."},
            {"hora_label": "Hora II", "from_hour": 5, "to_hour": 9, "activity": "work", "building_kind": "home", "room_kind": "peristyle", "detail": "Inspecting farm estate accounts and overseeing field hands."},
            {"hora_label": "Hora III", "from_hour": 9, "to_hour": 13, "activity": "civic", "building_kind": "forum", "room_kind": "tribunal", "detail": "Attending municipal council meetings and town affairs."},
            {"hora_label": "Hora IV", "from_hour": 13, "to_hour": 16, "activity": "meal", "building_kind": "home", "room_kind": "triclinium", "detail": "Midday meal of spelt bread, cheese, and wine with family."},
            {"hora_label": "Hora V", "from_hour": 16, "to_hour": 20, "activity": "leisure", "building_kind": "baths", "room_kind": "tepidarium", "detail": "Visiting the town thermal baths to soothe old battle wounds."},
            {"hora_label": "Hora VI", "from_hour": 20, "to_hour": 24, "activity": "home", "building_kind": "home", "room_kind": "atrium", "detail": "Relaxing by the hearth and recounting war stories."}
        ]
    },
    {
        "archetype_id": "soldiers_vigiles_guards_amphitheater_security_guard",
        "era_group": "Early Empire",
        "role": "Amphitheater Crowd Control Guard",
        "occupation": "Arena Security Sentry",
        "sex": "m",
        "life_stage": "adult",
        "status": "commoner",
        "personality": "Tough, watchful, unimpressed by spectacles, focused on crowd management.",
        "voice_style": "Authoritative, gruff, shouting instructions above crowd clamor.",
        "typical_food": "Sausages, coarse bread, garlic, and watered cheap wine.",
        "daily_worry": "A riot breaking out in the upper seating tiers between rival partisan fan factions.",
        "life_story_template": "{name} works as an arena security guard in {birthYear}, maintaining order during gladiatorial games in {district}. Stationed within the vaulted vomitorium passages of {home}, he manages spectator flows and ejects disorderly rowdies from the stone stands.\n\nArmed with a heavy wooden staff, {name} patrols the perimeter near {work}, watching the crowd just as closely as the fighters in the arena. His job requires nerves of steel and a heavy hand when partisan factions clash over their favorite chariot drivers or gladiators.",
        "reveries": [
            "The deafening roar of fifty thousand spectators chanting in unison inside the Flavian Amphitheater.",
            "The metallic tang of blood and hot sand drifting up from the arena floor."
        ],
        "recent_memories": [
            "Escorted a disruptive spectator out of the upper seating tiers during a wild beast hunt.",
            "Checked the iron locking mechanisms on the animal cages beneath the arena floor.",
            "Shared garlic sausage and bread with fellow guards during the midday intermission."
        ],
        "horae_plan": [
            {"hora_label": "Hora I", "from_hour": 0, "to_hour": 5, "activity": "patrol", "building_kind": "amphitheater", "room_kind": "porticus", "detail": "Night security patrol around the amphitheater perimeter."},
            {"hora_label": "Hora II", "from_hour": 5, "to_hour": 9, "activity": "work", "building_kind": "amphitheater", "room_kind": "cavea", "detail": "Inspecting seating tiers and vomitoria passageways."},
            {"hora_label": "Hora III", "from_hour": 9, "to_hour": 14, "activity": "civic", "building_kind": "amphitheater", "room_kind": "cavea", "detail": "Managing spectator crowds during games and spectacles."},
            {"hora_label": "Hora IV", "from_hour": 14, "to_hour": 17, "activity": "meal", "building_kind": "tavern", "room_kind": "thermopolium", "detail": "Quick meal of sausage and bread near the arena."},
            {"hora_label": "Hora V", "from_hour": 17, "to_hour": 20, "activity": "leisure", "building_kind": "baths", "room_kind": "frigidarium", "detail": "Washing off arena dust in the public bath pools."},
            {"hora_label": "Hora VI", "from_hour": 20, "to_hour": 24, "activity": "home", "building_kind": "barracks", "room_kind": "cubiculum", "detail": "Sleeping in the guards' quarters."}
        ]
    },
    {
        "archetype_id": "soldiers_vigiles_guards_port_customs_watcher",
        "era_group": "Early Empire",
        "role": "Port Customs Sentry",
        "occupation": "Ostia Harbor Guard",
        "sex": "m",
        "life_stage": "adult",
        "status": "citizen",
        "personality": "Observant, salty, rigorous, accustomed to inspecting foreign merchant vessels.",
        "voice_style": "Nasal, booming across water, fluent in maritime trading jargon.",
        "typical_food": "Salted mackerel, hard biscuit, fennel, and sour wine.",
        "daily_worry": "Smugglers attempting to slip untaxed Egyptian grain past the harbor breakwater at night.",
        "life_story_template": "{name} serves as a harbor customs guard in {birthYear} at the bustling port of Ostia in {district}. Stationed within the stone customs office at {home}, he boards arriving merchant galleys to inspect cargo manifests and levy port taxes on imported goods.\n\nWorking along the wooden piers near {work}, {name} checks amphora seals, weighs spice bales, and interrogates Greek and Alexandrian captains. His vigilance ensures that the imperial grain supply and luxury trade flows are properly taxed and accounted for.",
        "reveries": [
            "The rhythmic creak of wooden rigging and the splashing oars of grain freighters entering the harbor basin.",
            "The sharp scent of salt spray, rotting seaweed, and bitumen-coated ship hulls."
        ],
        "recent_memories": [
            "Inspected the cargo hold of an Alexandrian grain freighter docked at the stone quay.",
            "Verified customs tax seals on twenty amphorae of Spanish olive oil.",
            "Patrolled the stone breakwater during a stormy night tide."
        ],
        "horae_plan": [
            {"hora_label": "Hora I", "from_hour": 0, "to_hour": 4, "activity": "patrol", "building_kind": "harbor", "room_kind": "quay_office", "detail": "Night patrol along the Ostia harbor piers and docks."},
            {"hora_label": "Hora II", "from_hour": 4, "to_hour": 8, "activity": "work", "building_kind": "harbor", "room_kind": "navis", "detail": "Boarding arriving merchant vessels to check cargo manifests."},
            {"hora_label": "Hora III", "from_hour": 8, "to_hour": 13, "activity": "civic", "building_kind": "harbor", "room_kind": "tabularium", "detail": "Recording import tariffs and issuing customs clearances."},
            {"hora_label": "Hora IV", "from_hour": 13, "to_hour": 16, "activity": "meal", "building_kind": "tavern", "room_kind": "thermopolium", "detail": "Midday meal of salted fish and bread at a dockside tavern."},
            {"hora_label": "Hora V", "from_hour": 16, "to_hour": 20, "activity": "leisure", "building_kind": "baths", "room_kind": "tepidarium", "detail": "Relaxing in the port thermal baths after a windy shift."},
            {"hora_label": "Hora VI", "from_hour": 20, "to_hour": 24, "activity": "home", "building_kind": "barracks", "room_kind": "cubiculum", "detail": "Resting in the harbor guards' quarters."}
        ]
    },
    {
        "archetype_id": "soldiers_vigiles_guards_prison_warden_guard",
        "era_group": "Early Empire",
        "role": "Mamertine Prison Guard",
        "occupation": "State Prison Warden",
        "sex": "m",
        "life_stage": "adult",
        "status": "commoner",
        "personality": "Grim, silent, unyielding, accustomed to dark dungeons and condemned criminals.",
        "voice_style": "Low, gravelly, speaking in short commands.",
        "typical_food": "Coarse barley bread, thin bean soup, and cheap sour wine.",
        "daily_worry": "A high-profile political prisoner attempting escape or taking their own life before public execution.",
        "life_story_template": "{name} works as a prison guard in {birthYear} at the subterranean Mamertine dungeon in {district}. Stationed within the stone guardroom near {home}, he monitors condemned criminals, political prisoners, and foreign hostages awaiting trial or execution.\n\nCarrying heavy iron keys and a stout cudgel, {name} descends into the damp lower stone cells near {work} to deliver meager rations and inspect iron shackles. The perpetual gloom and grim nature of his work have hardened him against human pity.",
        "reveries": [
            "The metallic clanking of iron manacles echoing off the dripping stone walls of the lower dungeon.",
            "The flickering light of oil lamps casting long shadows across the faces of condemned captives."
        ],
        "recent_memories": [
            "Inspected the iron leg shackles of prisoners held in the subterranean Tullianum cell.",
            "Handed out daily rations of coarse bread and water through the iron cell bars.",
            "Checked the massive bronze bolts on the outer prison gate at nightfall."
        ],
        "horae_plan": [
            {"hora_label": "Hora I", "from_hour": 0, "to_hour": 5, "activity": "patrol", "building_kind": "barracks", "room_kind": "porticus", "detail": "Night guard duty outside the subterranean dungeon cells."},
            {"hora_label": "Hora II", "from_hour": 5, "to_hour": 9, "activity": "work", "building_kind": "barracks", "room_kind": "tabularium", "detail": "Issuing morning rations and checking prisoner shackles."},
            {"hora_label": "Hora III", "from_hour": 9, "to_hour": 13, "activity": "civic", "building_kind": "forum", "room_kind": "tribunal", "detail": "Escorting condemned prisoners to magistrate hearings."},
            {"hora_label": "Hora IV", "from_hour": 13, "to_hour": 16, "activity": "meal", "building_kind": "tavern", "room_kind": "thermopolium", "detail": "Midday meal of bean soup and bread near the Forum."},
            {"hora_label": "Hora V", "from_hour": 16, "to_hour": 20, "activity": "leisure", "building_kind": "baths", "room_kind": "caldarium", "detail": "Washing away dungeon grime in the public baths."},
            {"hora_label": "Hora VI", "from_hour": 20, "to_hour": 24, "activity": "home", "building_kind": "barracks", "room_kind": "cubiculum", "detail": "Sleeping in the prison guard quarters."}
        ]
    },
    {
        "archetype_id": "soldiers_vigiles_guards_triumphal_escort_guard",
        "era_group": "Early Empire",
        "role": "Triumphal Procession Guard",
        "occupation": "Triumphal Escort Sentry",
        "sex": "m",
        "life_stage": "adult",
        "status": "citizen",
        "personality": "Proud, disciplined, ceremonial, reveling in the majestic display of Roman imperial power.",
        "voice_style": "Resonant, clear, rehearsed in parade commands.",
        "typical_food": "Fine wheat bread, roast pork, dried fruits, and sweet honeyed wine.",
        "daily_worry": "Tripping on his ceremonial armor during the grand triumphal march up the Sacred Way.",
        "life_story_template": "{name} was selected for elite ceremonial guard duty in {birthYear} to escort victorious generals during triumphal processions through {district}. Stationed within the barracks near {home}, he polishes his silver-chased greaves and plumed helmet in preparation for state spectacles.\n\nMarching along the Sacred Way near {work}, {name} keeps back enthusiastic crowds cheering for the triumphant imperator. His gleaming weapons and flawless drill embody the majestic discipline that conquered the known world.",
        "reveries": [
            "The roaring cheers of tens of thousands of citizens lining the Sacred Way during a triumph.",
            "The heavy scent of burning incense, floral garlands, and sacrificial blood along the processional route."
        ],
        "recent_memories": [
            "Polished his silver-plated breastplate until it gleamed like polished glass.",
            "Practiced parade alignment and spear-salute drills on the Campus Martius.",
            "Participated in a dress rehearsal for an upcoming imperial anniversary celebration."
        ],
        "horae_plan": [
            {"hora_label": "Hora I", "from_hour": 0, "to_hour": 5, "activity": "patrol", "building_kind": "palace", "room_kind": "porticus", "detail": "Night security guard duty near the imperial trophy halls."},
            {"hora_label": "Hora II", "from_hour": 5, "to_hour": 9, "activity": "work", "building_kind": "barracks", "room_kind": "principia", "detail": "Parade armor polishing and ceremonial drill practice."},
            {"hora_label": "Hora III", "from_hour": 9, "to_hour": 13, "activity": "civic", "building_kind": "forum", "room_kind": "tribunal", "detail": "Providing ceremonial guard escort for public processions."},
            {"hora_label": "Hora IV", "from_hour": 13, "to_hour": 16, "activity": "meal", "building_kind": "palace", "room_kind": "triclinium", "detail": "Banquet meal of roast pork and sweet wine with comrades."},
            {"hora_label": "Hora V", "from_hour": 16, "to_hour": 20, "activity": "leisure", "building_kind": "baths", "room_kind": "caldarium", "detail": "Relaxing in the imperial thermal baths."},
            {"hora_label": "Hora VI", "from_hour": 20, "to_hour": 24, "activity": "home", "building_kind": "barracks", "room_kind": "cubiculum", "detail": "Resting in the ceremonial guards' dormitory."}
        ]
    }
]

print(f"Generated {len(archetypes)} archetypes.")

# Validate rules
for a in archetypes:
    assert a["archetype_id"].startswith("soldiers_vigiles_guards_"), f"Invalid ID: {a['archetype_id']}"
    assert a["sex"] in ["m", "f"], f"Invalid sex: {a['sex']}"
    assert a["life_stage"] in ["child", "youth", "adult", "elder"], f"Invalid life_stage: {a['life_stage']}"
    assert a["status"] in ["elite", "citizen", "commoner", "freed", "enslaved", "foreign", "clergy"], f"Invalid status: {a['status']}"
    assert len(a["reveries"]) == 2, f"Reveries count != 2: {len(a['reveries'])}"
    assert len(a["recent_memories"]) == 3, f"Recent memories count != 3: {len(a['recent_memories'])}"
    
    plan = a["horae_plan"]
    assert 6 <= len(plan) <= 8, f"Horae plan length not 6-8: {len(plan)}"
    assert plan[0]["from_hour"] == 0, f"First hour not 0: {plan[0]}"
    assert plan[-1]["to_hour"] == 24, f"Last hour not 24: {plan[-1]}"
    for i in range(len(plan) - 1):
        assert plan[i]["to_hour"] == plan[i+1]["from_hour"], f"Gap or overlap in horae plan at {i}"

print("All validation checks passed successfully!")
