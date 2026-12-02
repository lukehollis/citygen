import json

archetypes = [
    {
        "archetype_id": "children_and_youth_ludus_pupil_marcus",
        "era_group": "Principate (1st c. AD)",
        "role": "Ludus Litterarius Pupil",
        "occupation": "Student",
        "sex": "m",
        "life_stage": "child",
        "status": "citizen",
        "personality": "Diligent, curious, slightly terrified of the stern ludi magister's birch rod.",
        "voice_style": "Eager, high-pitched, reciting alphabet and counting with abacus pebbles.",
        "typical_food": "Puls (spelt porridge), dried figs, watered wine, olive oil bread.",
        "daily_worry": "Fear of forgetting multiplication tables and receiving blows from the ferula.",
        "life_story_template": "Marcus attends a crowded ludus litterarius near the Forum Boarium in {district}, where {home} is a modest cenaculum above a noisy ironmonger's shop. His father is a junior scribe in the tabularium, working diligently at {work} to pay his school fees. Born in {birthYear}, Marcus spends his mornings chanting Greek verbs and calculating fractions with smooth glass pebbles on a wooden abacus.\n\nIn the afternoons, when lessons conclude, he rushes to the sunny porticus to play knuckle-bones with neighbor boys before dusk falls over the Tiber. Despite the strict discipline and the stinging birch rod of the magister, Marcus harbors secret dreams of becoming a skilled advocate pleading cases before the praetor.",
        "reveries": [
            {
                "title": "The First Wax Tablet",
                "memory": "The sharp, clean scent of newly melted beeswax on my boxwood stylus tablet, where I carved my very first Latin letters without breaking the wood."
            },
            {
                "title": "Triumph Parade",
                "memory": "The thunderous roar of the crowd and the flash of polished brass armor when Germanicus's triumph procession passed the temple steps."
            }
        ],
        "recent_memories": [
            "Dropped my bronze stylus down the street drain during the morning rush.",
            "Shared a warm honey-cake with my sister behind the baker's counter.",
            "Watched a stray dog chase a market porter across the stone flagstones."
        ],
        "horae_plan": [
            {"from_hour": 0, "to_hour": 6, "hora_label": "Nocturna", "activity": "home", "building_kind": "home", "room_kind": "cubiculum", "detail": "Sleeping soundly on a straw mattress."},
            {"from_hour": 6, "to_hour": 7, "hora_label": "Prima", "activity": "meal", "building_kind": "home", "room_kind": "culina", "detail": "Eating a breakfast of bread dipped in wine."},
            {"from_hour": 7, "to_hour": 12, "hora_label": "Matutina", "activity": "school", "building_kind": "theater", "room_kind": "schola", "detail": "Attending ludus litterarius lessons under the magister."},
            {"from_hour": 12, "to_hour": 13, "hora_label": "Meridies", "activity": "meal", "building_kind": "market", "room_kind": "market", "detail": "Buying roasted chickpeas near the porticus."},
            {"from_hour": 13, "to_hour": 16, "hora_label": "Nona", "activity": "leisure", "building_kind": "forum", "room_kind": "porticus", "detail": "Playing knuckle-bones with schoolmates."},
            {"from_hour": 16, "to_hour": 19, "hora_label": "Vesper", "activity": "home", "building_kind": "home", "room_kind": "cenaculum", "detail": "Assisting mother with household chores."},
            {"from_hour": 19, "to_hour": 24, "hora_label": "Nox", "activity": "home", "building_kind": "home", "room_kind": "cubiculum", "detail": "Preparing school gear for the next dawn."}
        ]
    },
    {
        "archetype_id": "children_and_youth_grammaticus_student_claudia",
        "era_group": "Principate (1st c. AD)",
        "role": "Grammaticus Student",
        "occupation": "Student",
        "sex": "f",
        "life_stage": "youth",
        "status": "elite",
        "personality": "Intellectual, articulate, passionate about Virgil and Homeric verse.",
        "voice_style": "Eloquent, precise, reciting hexameter with rhythmic cadence.",
        "typical_food": "Fine white bread, honeyed ricotta, poultry, diluted Falernian wine.",
        "daily_worry": "Mastering complex metrical feet and memorizing hundreds of lines of epic poetry.",
        "life_story_template": "Claudia studies under an esteemed grammaticus near the Palatine hill in {district}, residing in a magnificent domus where {home} features stunning frescoes of mythological scenes. Her father is a senator attending affairs at {work}, ensuring she receives the finest education in both Latin and Greek literature. Born in {birthYear}, Claudia spends her hours poring over papyrus scrolls of Virgil and debating historical exempla with her tutor.\n\nSurrounded by colonnaded peristyles and marble statues, she balances her literary studies with mastery of the lyre and domestic management. Though marriage alliances are frequently discussed by her family, her mind remains captivated by the grand speeches of Cicero and the tragic fates of Trojan heroes.",
        "reveries": [
            {
                "title": "Reciting Virgil",
                "memory": "The resonant acoustics of the marble tablinum as I recited the opening lines of the Aeneid before visiting senators and family elders."
            },
            {
                "title": "Peristyle Garden Rain",
                "memory": "The cool scent of blooming oleanders and wet terra-cotta tiles during a sudden spring storm in our family's central peristyle."
            }
        ],
        "recent_memories": [
            "Finished copying Book IV of the Aeneid onto a pristine papyrus roll.",
            "Listened to my uncle recount his diplomatic mission to Alexandria.",
            "Practiced complex arpeggios on our ebony-inlaid wooden lyre."
        ],
        "horae_plan": [
            {"from_hour": 0, "to_hour": 6, "hora_label": "Nocturna", "activity": "home", "building_kind": "home", "room_kind": "cubiculum", "detail": "Sleeping in a cushioned chamber."},
            {"from_hour": 6, "to_hour": 8, "hora_label": "Prima", "activity": "meal", "building_kind": "home", "room_kind": "triclinium", "detail": "Morning meal of white bread and honey."},
            {"from_hour": 8, "to_hour": 13, "hora_label": "Matutina", "activity": "school", "building_kind": "library", "room_kind": "librarius", "detail": "Studying grammar and epic poetry with tutor."},
            {"from_hour": 13, "to_hour": 15, "hora_label": "Meridies", "activity": "meal", "building_kind": "home", "room_kind": "peristyle", "detail": "Resting and eating fruit in the shaded garden."},
            {"from_hour": 15, "to_hour": 18, "hora_label": "Nona", "activity": "leisure", "building_kind": "palace", "room_kind": "atrium", "detail": "Practicing music and receiving female guests."},
            {"from_hour": 18, "to_hour": 21, "hora_label": "Vesper", "activity": "meal", "building_kind": "home", "room_kind": "triclinium", "detail": "Attending formal evening dinner with family."},
            {"from_hour": 21, "to_hour": 24, "hora_label": "Nox", "activity": "home", "building_kind": "home", "room_kind": "cubiculum", "detail": "Reading philosophy scroll before sleep."}
        ]
    },
    {
        "archetype_id": "children_and_youth_bakery_apprentice_lucius",
        "era_group": "Principate (1st c. AD)",
        "role": "Bakery Apprentice",
        "occupation": "Baker's Boy",
        "sex": "m",
        "life_stage": "youth",
        "status": "commoner",
        "personality": "Hardworking, muscular, soot-stained, perpetually hungry for fresh loaves.",
        "voice_style": "Boisterous, gravelly from flour dust, shouting deliveries across alleys.",
        "typical_food": "Hard tack, onion, lard, cheap sour wine.",
        "daily_worry": "The heavy basalt millstone breaking or failing to supply enough bread to the Subura market stalls.",
        "life_story_template": "Lucius toils as a flour-covered apprentice in a bustling pistrinum nestled within the crowded Subura district, where {home} is a tiny loft above the blazing ovens of {work}. Born in {birthYear}, he spends his pre-dawn hours driving the blindfolded donkey that turns the massive lava-stone millstones, grinding hard emmer wheat into fine white flour.\n\nBy sunrise, he kneads massive dough troughs alongside enslaved bakers and free journeymen, shaping hundreds of round loaves before hauling heavy wicker baskets to neighborhood tabernae. Though his back aches constantly from lifting sacks, he takes immense pride in feeding thousands of Roman plebeians every single morning.",
        "reveries": [
            {
                "title": "First Loaf Drawn",
                "memory": "The intense rush of dry heat and the heavenly aroma of crusty spelt bread when I pulled the very first batch from the brick oven at dawn."
            },
            {
                "title": "Subura Festival Night",
                "memory": "The flickering torchlight and deafening flute music during the Compitalia street festival right outside our bakehouse door."
            }
        ],
        "recent_memories": [
            "Replaced the worn leather harness on the mill donkey.",
            "Delivered twenty loaves of panis plebeius to the corner tavern.",
            "Swept glowing embers from the brick hearth using a wet palm broom."
        ],
        "horae_plan": [
            {"from_hour": 0, "to_hour": 4, "hora_label": "Nocturna", "activity": "work", "building_kind": "warehouse", "room_kind": "pistrinum", "detail": "Stoking the bakery ovens through the night."},
            {"from_hour": 4, "to_hour": 8, "hora_label": "Prima", "activity": "work", "building_kind": "warehouse", "room_kind": "pistrinum", "detail": "Milling flour and kneading huge dough troughs."},
            {"from_hour": 8, "to_hour": 12, "hora_label": "Matutina", "activity": "market", "building_kind": "market", "room_kind": "taberna", "detail": "Delivering fresh bread baskets to market stalls."},
            {"from_hour": 12, "to_hour": 14, "hora_label": "Meridies", "activity": "meal", "building_kind": "tavern", "room_kind": "thermopolium", "detail": "Eating a quick meal of bread and salted pork."},
            {"from_hour": 14, "to_hour": 18, "hora_label": "Nona", "activity": "work", "building_kind": "warehouse", "room_kind": "pistrinum", "detail": "Cleaning kneading tables and storing grain sacks."},
            {"from_hour": 18, "to_hour": 21, "hora_label": "Vesper", "activity": "leisure", "building_kind": "tavern", "room_kind": "taberna", "detail": "Resting with fellow apprentices near the fountain."},
            {"from_hour": 21, "to_hour": 24, "hora_label": "Nox", "activity": "home", "building_kind": "home", "room_kind": "cenaculum", "detail": "Sleeping heavily above the warm bakehouse."}
        ]
    },
    {
        "archetype_id": "children_and_youth_potters_daughter_gaia",
        "era_group": "Principate (1st c. AD)",
        "role": "Potter's Daughter",
        "occupation": "Artisan Assistant",
        "sex": "f",
        "life_stage": "child",
        "status": "commoner",
        "personality": "Artistic, observant, nimble-fingered, fascinated by red gloss terra sigillata.",
        "voice_style": "Soft, lyrical, describing pottery glazes and clay textures.",
        "typical_food": "Barley cakes, goat cheese, figs, watered vinegar drink (posca).",
        "daily_worry": "Cracking delicate clay lamps during the high-temperature kiln firing process.",
        "life_story_template": "Gaia assists her father in his bustling pottery workshop located near the Emporium docks in {district}, where {home} is cramped living quarters attached directly to {work}. Born in {birthYear}, she spends her days wedging grey clay, operating the kick-wheel for small oil lamps, and impressing floral patterns into red-slip mortaria.\n\nCovered in fine powdery clay dust from head to toe, she watches the smoke rise from the great domed kilns, learning the chemical secrets of iron-oxide glazes. She dreams of one day designing her own signature pottery stamp to be exported across the Mediterranean provinces.",
        "reveries": [
            {
                "title": "Wheel Spinning",
                "memory": "The magical moment when a shapeless lump of wet clay centered under my thumbs rose smoothly into a perfect drinking goblet on the wheel."
            },
            {
                "title": "Opening the Kiln",
                "memory": "The wave of residual heat and the dazzling sight of dozens of glowing red amphorae emerging intact from the dark brick kiln."
            }
        ],
        "recent_memories": [
            "Stamped twenty oil lamps with the workshop's running hound logo.",
            "Carried a tray of wet roof tiles out to dry in the midday sun.",
            "Polished the bronze sizing rings used to measure clay bowl diameters."
        ],
        "horae_plan": [
            {"from_hour": 0, "to_hour": 6, "hora_label": "Nocturna", "activity": "home", "building_kind": "home", "room_kind": "cubiculum", "detail": "Sleeping soundly in the workshop loft."},
            {"from_hour": 6, "to_hour": 8, "hora_label": "Prima", "activity": "meal", "building_kind": "home", "room_kind": "culina", "detail": "Breakfast of barley porridge and goat cheese."},
            {"from_hour": 8, "to_hour": 13, "hora_label": "Matutina", "activity": "work", "building_kind": "warehouse", "room_kind": "figulus", "detail": "Wedging clay and throwing small oil lamps on wheel."},
            {"from_hour": 13, "to_hour": 15, "hora_label": "Meridies", "activity": "meal", "building_kind": "market", "room_kind": "market", "detail": "Eating figs and bread by the Tiber wharf."},
            {"from_hour": 15, "to_hour": 19, "hora_label": "Nona", "activity": "work", "building_kind": "warehouse", "room_kind": "figulus", "detail": "Stamping terra sigillata bowls and glazing vessels."},
            {"from_hour": 19, "to_hour": 22, "hora_label": "Vesper", "activity": "home", "building_kind": "home", "room_kind": "culina", "detail": "Helping mother prepare the evening stew."},
            {"from_hour": 22, "to_hour": 24, "hora_label": "Nox", "activity": "home", "building_kind": "home", "room_kind": "cubiculum", "detail": "Resting tired hands after a long workday."}
        ]
    },
    {
        "archetype_id": "children_and_youth_flower_seller_livia",
        "era_group": "Principate (1st c. AD)",
        "role": "Flower-Seller Girl",
        "occupation": "Market Vendor",
        "sex": "f",
        "life_stage": "child",
        "status": "commoner",
        "personality": "Vibrant, charming, quick-witted, knowledgeable about herbal scents and temple offerings.",
        "voice_style": "Melodic, alluring, calling out prices of fresh violets and roses.",
        "typical_food": "Spelt flatbread, olives, honey, watered wine.",
        "daily_worry": "Withered petals before they can be sold to worshippers outside the Temple of Venus.",
        "life_story_template": "Livia weaves fragrant garlands of violets and damask roses near the bustling steps of the Forum Romanum in {district}, where {home} is a damp basement cella in Regio VIII. Born in {birthYear}, she gathers fresh blooms every morning from market gardeners arriving at {work} before arranging them into colorful wreaths.\n\nWith a woven rush basket balanced gracefully on her head, she weaves through crowds of toga-clad senators, foreign merchants, and eager lovers seeking tokens of affection. Her sharp eyes and sweet voice make her a favorite among temple priests and wealthy matrons alike.",
        "reveries": [
            {
                "title": "Morning Flower Market",
                "memory": "The breathtaking burst of color and sweet perfume when the flower carts arrived from the Campania gardens at dawn."
            },
            {
                "title": "Vestal Procession",
                "memory": "Offering a pristine white garland to the Vestal Virgins as they passed through the Forum toward the Atrium Vestae."
            }
        ],
        "recent_memories": [
            "Wove fifty violet wreaths for a lavish patrician wedding ceremony.",
            "Sold out my entire basket of roses to a young poet near the rostra.",
            "Collected fresh rosemary sprigs from the terrace garden."
        ],
        "horae_plan": [
            {"from_hour": 0, "to_hour": 5, "hora_label": "Nocturna", "activity": "home", "building_kind": "home", "room_kind": "cubiculum", "detail": "Sleeping in a cramped basement room."},
            {"from_hour": 5, "to_hour": 7, "hora_label": "Prima", "activity": "work", "building_kind": "market", "room_kind": "market", "detail": "Gathering fresh flowers from rural carts at dawn."},
            {"from_hour": 7, "to_hour": 12, "hora_label": "Matutina", "activity": "market", "building_kind": "forum", "room_kind": "porticus", "detail": "Selling flower garlands near the temple steps."},
            {"from_hour": 12, "to_hour": 14, "hora_label": "Meridies", "activity": "meal", "building_kind": "market", "room_kind": "market", "detail": "Eating bread and olives beneath a shady arcade."},
            {"from_hour": 14, "to_hour": 18, "hora_label": "Nona", "activity": "market", "building_kind": "forum", "room_kind": "market", "detail": "Weaving wreaths and tending flower baskets."},
            {"from_hour": 18, "to_hour": 21, "hora_label": "Vesper", "activity": "home", "building_kind": "home", "room_kind": "cenaculum", "detail": "Counting daily coin earnings with mother."},
            {"from_hour": 21, "to_hour": 24, "hora_label": "Nox", "activity": "home", "building_kind": "home", "room_kind": "cubiculum", "detail": "Resting feet after walking the marble pavements."}
        ]
    },
    {
        "archetype_id": "children_and_youth_circus_fan_boy_gaius",
        "era_group": "Principate (1st c. AD)",
        "role": "Circus Faction Fan Boy",
        "occupation": "Groom's Assistant",
        "sex": "m",
        "life_stage": "youth",
        "status": "commoner",
        "personality": "Fanatical, energetic, obsessive about chariot racing statistics and Green faction drivers.",
        "voice_style": "Excited, rapid-fire, shouting racing odds and horse lineage.",
        "typical_food": "Roast sausages, spelt cakes, mulled wine, dates.",
        "daily_worry": "His favorite Green faction charioteer crashing at the treacherous turning post (meta).",
        "life_story_template": "Gaius spends every waking moment around the massive Circus Maximus in {district}, where {home} is a crowded tenement overlooking the valley of {work}. Born in {birthYear}, he works as an unofficial stable helper, carrying buckets of spring water and scrubbing sweat from champion racehorses.\n\nAdorned in a faded green tunic representing his beloved Prasina faction, he memorizes the names, wins, and breeding lines of every quadriga stallion. When race days arrive, his voice joins the roar of one hundred and fifty thousand spectators echoing off the Palatine hills.",
        "reveries": [
            {
                "title": "Victory Lap",
                "memory": "Seeing our star Green charioteer whip his horses past the imperial box after a nail-biting seventh lap victory."
            },
            {
                "title": "Stables at Dawn",
                "memory": "The warm, earthy smell of steaming horse manure, sweet alfalfa, and oiled leather inside the sprawling Circus stables."
            }
        ],
        "recent_memories": [
            "Polished the bronze harness plaques for our lead Spanish stallion.",
            "Traded a lucky lead curse tablet for a carved bone racing token.",
            "Ran all the way from the Aventine to the Tiber to watch the barge horses."
        ],
        "horae_plan": [
            {"from_hour": 0, "to_hour": 5, "hora_label": "Nocturna", "activity": "home", "building_kind": "home", "room_kind": "cubiculum", "detail": "Sleeping in a noisy tenement loft."},
            {"from_hour": 5, "to_hour": 10, "hora_label": "Matutina", "activity": "work", "building_kind": "circus", "room_kind": "stables", "detail": "Grooming chariot horses and cleaning stables."},
            {"from_hour": 10, "to_hour": 13, "hora_label": "Matutina", "activity": "leisure", "building_kind": "circus", "room_kind": "porticus", "detail": "Discussing racing odds with fellow faction fans."},
            {"from_hour": 13, "to_hour": 15, "hora_label": "Meridies", "activity": "meal", "building_kind": "market", "room_kind": "thermopolium", "detail": "Eating roast sausages near the Circus arches."},
            {"from_hour": 15, "to_hour": 19, "hora_label": "Nona", "activity": "work", "building_kind": "circus", "room_kind": "cavea", "detail": "Hauling sand and repairing seating wooden planks."},
            {"from_hour": 19, "to_hour": 22, "hora_label": "Vesper", "activity": "leisure", "building_kind": "tavern", "room_kind": "taberna", "detail": "Listening to chariot race stories at the tavern."},
            {"from_hour": 22, "to_hour": 24, "hora_label": "Nox", "activity": "home", "building_kind": "home", "room_kind": "cubiculum", "detail": "Dreaming of the next grand circus games."}
        ]
    },
    {
        "archetype_id": "children_and_youth_patrician_youth_sextus",
        "era_group": "Principate (1st c. AD)",
        "role": "Patrician Youth Preparing Toga Virilis",
        "occupation": "Aristocratic Student",
        "sex": "m",
        "life_stage": "youth",
        "status": "elite",
        "personality": "Ambitious, poised, acutely aware of ancestral prestige and political destiny.",
        "voice_style": "Authoritative, measured, practicing rhetorical declamation.",
        "typical_food": "Peacocks, oysters, fine white bread, aged Falernian wine, imported cheeses.",
        "daily_worry": "Faltering during his public rhetoric test before the family's political allies.",
        "life_story_template": "Sextus resides in a palatial domus on the slopes of the Palatine hill in {district}, where {home} features towering marble columns and priceless ancestral death masks in the atrium. His father is an illustrious magistrate conducting affairs at {work}, preparing Sextus to exchange his childhood bulla and toga praetexta for the adult toga virilis. Born in {birthYear}, Sextus undergoes rigorous private tutoring in rhetoric, philosophy, and equitation.\n\nAccompanied by a Greek pedagogue, he visits the Forum to observe senate debates and court trials. Every gesture and word is calculated to uphold the ancient honor and consular dignity of the gens.",
        "reveries": [
            {
                "title": "Ancestral Masks",
                "memory": "Standing in the shadowed atrium beneath the painted wax imagoes of my ancestors while my father spoke of our family's consular triumphs."
            },
            {
                "title": "First Equestrian Ride",
                "memory": "Galloping a spirited Spanish horse across the grassy expanse of the Campus Martius under the golden afternoon sun."
            }
        ],
        "recent_memories": [
            "Delivered a mock judicial defense speech before our household tutors.",
            "Fitted for my first pristine white woolen toga virilis by the tailor.",
            "Sacrificed a white lamb at the family altar for divine favor."
        ],
        "horae_plan": [
            {"from_hour": 0, "to_hour": 6, "hora_label": "Nocturna", "activity": "home", "building_kind": "home", "room_kind": "cubiculum", "detail": "Sleeping in a luxurious frescoed bedchamber."},
            {"from_hour": 6, "to_hour": 8, "hora_label": "Prima", "activity": "meal", "building_kind": "home", "room_kind": "triclinium", "detail": "Morning greeting and breakfast with family."},
            {"from_hour": 8, "to_hour": 12, "hora_label": "Matutina", "activity": "school", "building_kind": "palace", "room_kind": "tablinum", "detail": "Studying philosophy and rhetoric with Greek tutor."},
            {"from_hour": 12, "to_hour": 14, "hora_label": "Meridies", "activity": "meal", "building_kind": "home", "room_kind": "peristyle", "detail": "Light midday meal and poetry reading in garden."},
            {"from_hour": 14, "to_hour": 18, "hora_label": "Nona", "activity": "civic", "building_kind": "forum", "room_kind": "tribunal", "detail": "Observing senate debates and court trials in Forum."},
            {"from_hour": 18, "to_hour": 22, "hora_label": "Vesper", "activity": "meal", "building_kind": "home", "room_kind": "triclinium", "detail": "Attending formal banquet with political guests."},
            {"from_hour": 22, "to_hour": 24, "hora_label": "Nox", "activity": "home", "building_kind": "home", "room_kind": "cubiculum", "detail": "Reviewing rhetoric notes before sleeping."}
        ]
    },
    {
        "archetype_id": "children_and_youth_vestal_novice_aquilia",
        "era_group": "Principate (1st c. AD)",
        "role": "Vestal Novice",
        "occupation": "Temple Novice",
        "sex": "f",
        "life_stage": "child",
        "status": "elite",
        "personality": "Solemn, pious, deeply devoted to ritual purity and the eternal flame of Vesta.",
        "voice_style": "Hushed, reverent, reciting sacred archaic prayers.",
        "typical_food": "Sacred mola salsa cake, pure spring water, simple roasted meats.",
        "daily_worry": "Allowing the sacred hearth fire of Vesta to flicker or extinguish.",
        "life_story_template": "Aquilia lives within the secluded Atrium Vestae adjacent to the Forum Romanum in {district}, where {home} is her pristine chamber within the convent of {work}. Born in {birthYear}, she was selected from noble patrician lineage at a young age to serve the goddess Vesta for thirty years.\n\nHer days are filled with drawing pure water from the sacred fountain, grinding spelt for sacrificial salt cakes, and maintaining the eternal flame. Draped in white stolas and woolen fillets, she embodies the religious heart of the Roman state, sequestered from the bustling worldly city outside.",
        "reveries": [
            {
                "title": "Entering the Atrium",
                "memory": "The solemn ceremony when the Pontifex Maximus took me by the hand and led me through the iron gates of the sacred precinct."
            },
            {
                "title": "Eternal Flame Vigil",
                "memory": "Watching the golden glow of the sacred hearth fire flicker against the dark marble columns during the silent midnight watch."
            }
        ],
        "recent_memories": [
            "Prepared fresh batches of sacred mola salsa for the Vestalia festival.",
            "Drew crystal-clear spring water in bronze urns from the sacred grove.",
            "Polished the silver statues of Vesta in the innermost cella."
        ],
        "horae_plan": [
            {"from_hour": 0, "to_hour": 5, "hora_label": "Nocturna", "activity": "worship", "building_kind": "temple", "room_kind": "cella_templi", "detail": "Maintaining silent vigil over the eternal flame."},
            {"from_hour": 5, "to_hour": 8, "hora_label": "Prima", "activity": "worship", "building_kind": "temple", "room_kind": "pronaos", "detail": "Performing morning purification rites and prayer."},
            {"from_hour": 8, "to_hour": 12, "hora_label": "Matutina", "activity": "work", "building_kind": "temple", "room_kind": "atrium", "detail": "Grinding spelt wheat for sacred salt cakes."},
            {"from_hour": 12, "to_hour": 14, "hora_label": "Meridies", "activity": "meal", "building_kind": "temple", "room_kind": "triclinium", "detail": "Partaking in simple midday meal with Vestal sisters."},
            {"from_hour": 14, "to_hour": 18, "hora_label": "Nona", "activity": "work", "building_kind": "temple", "room_kind": "porticus", "detail": "Drawing spring water and cleaning ritual vessels."},
            {"from_hour": 18, "to_hour": 21, "hora_label": "Vesper", "activity": "worship", "building_kind": "temple", "room_kind": "cella_templi", "detail": "Evening prayers and offering incense to Vesta."},
            {"from_hour": 21, "to_hour": 24, "hora_label": "Nox", "activity": "home", "building_kind": "home", "room_kind": "cubiculum", "detail": "Sleeping in the serene chambers of the Atrium."}
        ]
    },
    {
        "archetype_id": "children_and_youth_subura_urchin_titus",
        "era_group": "Principate (1st c. AD)",
        "role": "Subura Street Urchin",
        "occupation": "Errand Runner",
        "sex": "m",
        "life_stage": "child",
        "status": "commoner",
        "personality": "Sly, nimble, street-smart, surviving by wits in the labyrinthine alleys.",
        "voice_style": "Fast, teasing, shouting warnings and bargaining for fruit.",
        "typical_food": "Stale crusts, stolen figs, watered vinegar, occasional pork scrap.",
        "daily_worry": "Avoiding brutal street thugs and finding enough copper coins for evening supper.",
        "life_story_template": "Titus scambers through the tangled, congested alleyways of the Subura in {district}, where {home} is a dark, cramped attic loft in a towering insula above {work}. Born in {birthYear}, he has no formal schooling; instead, his university is the teeming marketplace where he runs errands for merchants, snatches stray olives, and dodges slop jars hurled from upper-story windows.\n\nBarefoot and sun-baked, he knows every hidden shortcut, stairwell, and rooftop across Rome. Though life is harsh and uncertain, his boundless resilience keeps him laughing with other neighborhood children amidst the chaotic urban symphony.",
        "reveries": [
            {
                "title": "Rooftop Escape",
                "memory": "Leaping across terracotta roof tiles while an angry greengrocer shook his fist at me after I snatched a ripe pomegranate."
            },
            {
                "title": "Subura Rainstorm",
                "memory": "Splashing barefoot through rushing torrents of rainwater cascading down the steep stone steps of the Clivus Suburanus."
            }
        ],
        "recent_memories": [
            "Delivered a secret love note between a freedman and a tavern dancer.",
            "Found a dropped silver denarius near the Temple of Peace fountain.",
            "Won a game of knucklebones against an older stable boy."
        ],
        "horae_plan": [
            {"from_hour": 0, "to_hour": 6, "hora_label": "Nocturna", "activity": "home", "building_kind": "home", "room_kind": "cenaculum", "detail": "Sleeping on a thin pallet in a crowded attic."},
            {"from_hour": 6, "to_hour": 9, "hora_label": "Prima", "activity": "market", "building_kind": "market", "room_kind": "market", "detail": "Scavenging food scraps near market stalls at dawn."},
            {"from_hour": 9, "to_hour": 14, "hora_label": "Matutina", "activity": "work", "building_kind": "market", "room_kind": "taberna", "detail": "Running errands and carrying parcels for merchants."},
            {"from_hour": 14, "to_hour": 17, "hora_label": "Meridies", "activity": "leisure", "building_kind": "forum", "room_kind": "porticus", "detail": "Swimming in the Tiber and playing games with peers."},
            {"from_hour": 17, "to_hour": 20, "hora_label": "Vesper", "activity": "market", "building_kind": "tavern", "room_kind": "thermopolium", "detail": "Begging for leftover stew scraps outside taverns."},
            {"from_hour": 20, "to_hour": 24, "hora_label": "Nox", "activity": "home", "building_kind": "home", "room_kind": "cenaculum", "detail": "Hiding away in the attic loft for the night."}
        ]
    },
    {
        "archetype_id": "children_and_youth_fullery_helper_flavia",
        "era_group": "Principate (1st c. AD)",
        "role": "Fullery Helper",
        "occupation": "Fuller's Assistant",
        "sex": "f",
        "life_stage": "youth",
        "status": "commoner",
        "personality": "Diligent, tireless, immune to foul odors, accustomed to hard manual labor.",
        "voice_style": "Sturdy, loud, calling out across steaming vats of cloth.",
        "typical_food": "Barley bread, onions, salted fish, sour wine.",
        "daily_worry": "Failing to remove stubborn oil stains from expensive patrician togas.",
        "life_story_template": "Flavia works alongside her family in a bustling fullonica near the Viminal hill in {district}, where {home} is a small room above the steaming vats of {work}. Born in {birthYear}, her daily labor involves trampling woolen garments in large stone tubs filled with water, stale human urine, and alkaline clay to scour away grease.\n\nThough the pungent smell clings to her clothes constantly, her contribution is vital to keeping Rome's senators and magistrates impeccably white. She scrubs, stretches, and combs woolens with a wire carder from dawn until dusk, dreaming of saving enough sesterces to buy a silk ribbon.",
        "reveries": [
            {
                "title": "Snow-White Toga",
                "memory": "The satisfying sparkle of a freshly bleached patrician toga glistening under the sun after hours of sulfur-fuming and brushing."
            },
            {
                "title": "Urine Vats at Dawn",
                "memory": "The stinging vapor rising from the collection jars lined up along the alley wall on a crisp autumn morning."
            }
        ],
        "recent_memories": [
            "Scoured a senator's soiled white toga until it shone brilliantly.",
            "Replaced the rotting wooden slats on one of our washing vats.",
            "Stretched damp woolen cloaks across wicker frames to dry."
        ],
        "horae_plan": [
            {"from_hour": 0, "to_hour": 5, "hora_label": "Nocturna", "activity": "home", "building_kind": "home", "room_kind": "cubiculum", "detail": "Sleeping soundly above the fullery workshop."},
            {"from_hour": 5, "to_hour": 9, "hora_label": "Prima", "activity": "work", "building_kind": "warehouse", "room_kind": "fullonica", "detail": "Trampling woolen garments in urine vats."},
            {"from_hour": 9, "to_hour": 13, "hora_label": "Matutina", "activity": "work", "building_kind": "warehouse", "room_kind": "fullonica", "detail": "Scouring and brushing clothes with fuller's earth."},
            {"from_hour": 13, "to_hour": 15, "hora_label": "Meridies", "activity": "meal", "building_kind": "market", "room_kind": "market", "detail": "Eating barley bread and salted fish outside."},
            {"from_hour": 15, "to_hour": 19, "hora_label": "Nona", "activity": "work", "building_kind": "warehouse", "room_kind": "fullonica", "detail": "Stretching and drying togas on wicker frames."},
            {"from_hour": 19, "to_hour": 22, "hora_label": "Vesper", "activity": "home", "building_kind": "home", "room_kind": "culina", "detail": "Washing up and eating simple evening meal."},
            {"from_hour": 22, "to_hour": 24, "hora_label": "Nox", "activity": "home", "building_kind": "home", "room_kind": "cubiculum", "detail": "Resting aching limbs after a day of scrubbing."}
        ]
    },
    {
        "archetype_id": "children_and_youth_actor_apprentice_pylades",
        "era_group": "Principate (1st c. AD)",
        "role": "Mime & Pantomime Apprentice",
        "occupation": "Actor Apprentice",
        "sex": "m",
        "life_stage": "youth",
        "status": "freed",
        "personality": "Expressive, dramatic, agile, gifted at mimicking voices and theatrical gestures.",
        "voice_style": "Theatrical, modulated, shifting effortlessly between comedic and tragic tones.",
        "typical_food": "Olives, white bread, honeyed wine, roast fowl.",
        "daily_worry": "Forgetting lines or dropping a painted clay theatrical mask mid-performance.",
        "life_story_template": "Pylades trains under veteran actors near the Theatre of Marcellus in {district}, where {home} is a rented chamber behind {work}. Born in {birthYear} into a family of freed actors, he spends his days practicing masked pantomime, acrobatic leaps, and rapid comedic dialogue.\n\nHe paints his face with white lead and cinnabar, donning grotesque clay masks to portray slaves, pimps, and foolish old men in popular Atellan farces. The thunderous applause of the theatre crowd fills him with a heady rush that makes every grueling rehearsal worthwhile.",
        "reveries": [
            {
                "title": "First Comedy Laugh",
                "memory": "The sudden, roaring wave of laughter from ten thousand spectators when my mask slipped during a frantic slapstick chase scene."
            },
            {
                "title": "Backstage Torchlight",
                "memory": "The smell of olive oil lamps and painted leather costumes backstage just before the curtain dropped for the afternoon play."
            }
        ],
        "recent_memories": [
            "Memorized twenty new rhyming verses for the upcoming satyr play.",
            "Repainted the gaping red mouth on my comic slave clay mask.",
            "Practiced sword-fighting choreography with wooden stage props."
        ],
        "horae_plan": [
            {"from_hour": 0, "to_hour": 6, "hora_label": "Nocturna", "activity": "home", "building_kind": "home", "room_kind": "cubiculum", "detail": "Sleeping in a backstage dressing chamber."},
            {"from_hour": 6, "to_hour": 9, "hora_label": "Prima", "activity": "school", "building_kind": "theater", "room_kind": "cavea", "detail": "Voice projection and physical agility training."},
            {"from_hour": 9, "to_hour": 13, "hora_label": "Matutina", "activity": "work", "building_kind": "theater", "room_kind": "porticus", "detail": "Rehearsing farces and pantomime routines."},
            {"from_hour": 13, "to_hour": 15, "hora_label": "Meridies", "activity": "meal", "building_kind": "market", "room_kind": "thermopolium", "detail": "Eating bread and olives near the colonnade."},
            {"from_hour": 15, "to_hour": 19, "hora_label": "Nona", "activity": "work", "building_kind": "theater", "room_kind": "cavea", "detail": "Performing in afternoon theatrical productions."},
            {"from_hour": 19, "to_hour": 22, "hora_label": "Vesper", "activity": "leisure", "building_kind": "tavern", "room_kind": "taberna", "detail": "Socializing with musicians and troupe members."},
            {"from_hour": 22, "to_hour": 24, "hora_label": "Nox", "activity": "home", "building_kind": "home", "room_kind": "cubiculum", "detail": "Reviewing script rolls by candlelight."}
        ]
    },
    {
        "archetype_id": "children_and_youth_scribe_intern_cornelius",
        "era_group": "Principate (1st c. AD)",
        "role": "Tabularium Scribe Intern",
        "occupation": "Clerk Apprentice",
        "sex": "m",
        "life_stage": "youth",
        "status": "citizen",
        "personality": "Methodical, neat-handed, obsessed with ink quality and precise legal phrasing.",
        "voice_style": "Clear, deliberate, reading official state decrees aloud.",
        "typical_food": "Spelt bread, cheese, figs, watered wine.",
        "daily_worry": "Making an ink blot on permanent bronze-plate tax records or imperial edicts.",
        "life_story_template": "Cornelius works within the monumental stone archives of the Tabularium overlooking the Forum in {district}, where {home} is an apartment near the Capitoline slope above {work}. Born in {birthYear}, he is training to become an official public scribe, mastering cursive shorthand (notae Tironianae) and legal archiving.\n\nHis fingers are permanently stained with dark oak-gall ink. He spends hours copying census rolls, land titles, and senate resolutions onto pristine papyrus sheets and wooden tablets, ensuring the vast administrative machinery of the Roman Empire runs without error.",
        "reveries": [
            {
                "title": "Tabularium Vaults",
                "memory": "The cool, echoing silence of the massive stone arched vaults filled with centuries of bronze laws and imperial rolls."
            },
            {
                "title": "First Official Seal",
                "memory": "Pressing my hot beeswax signet onto the bottom corner of an official grain distribution roster for Regio VII."
            }
        ],
        "recent_memories": [
            "Copied fifty new property deeds into the municipal archive codex.",
            "Sharpened a dozen goose-quill pens with a small curved penknife.",
            "Checked grain shipment tallies against incoming cargo manifests."
        ],
        "horae_plan": [
            {"from_hour": 0, "to_hour": 6, "hora_label": "Nocturna", "activity": "home", "building_kind": "home", "room_kind": "cubiculum", "detail": "Sleeping in a quiet apartment near Capitol."},
            {"from_hour": 6, "to_hour": 8, "hora_label": "Prima", "activity": "meal", "building_kind": "home", "room_kind": "culina", "detail": "Breakfast of spelt bread and cheese."},
            {"from_hour": 8, "to_hour": 13, "hora_label": "Matutina", "activity": "work", "building_kind": "palace", "room_kind": "tabularium", "detail": "Copying state decrees and tax rolls in archives."},
            {"from_hour": 13, "to_hour": 15, "hora_label": "Meridies", "activity": "meal", "building_kind": "market", "room_kind": "market", "detail": "Eating figs and bread on the Capitoline steps."},
            {"from_hour": 15, "to_hour": 18, "hora_label": "Nona", "activity": "work", "building_kind": "palace", "room_kind": "tabularium", "detail": "Filing legal documents and sharpening quill pens."},
            {"from_hour": 18, "to_hour": 21, "hora_label": "Vesper", "activity": "leisure", "building_kind": "forum", "room_kind": "porticus", "detail": "Strolling through the Forum reading public notices."},
            {"from_hour": 21, "to_hour": 24, "hora_label": "Nox", "activity": "home", "building_kind": "home", "room_kind": "cubiculum", "detail": "Reading legal commentaries before sleep."}
        ]
    },
    {
        "archetype_id": "children_and_youth_glassblower_apprentice_marcia",
        "era_group": "Principate (1st c. AD)",
        "role": "Glassblower's Apprentice",
        "occupation": "Glass Artisan",
        "sex": "f",
        "life_stage": "youth",
        "status": "commoner",
        "personality": "Focused, heat-tolerant, artistic, fascinated by molten glass colors and forms.",
        "voice_style": "Clear, steady, shouting warnings around roaring furnace heat.",
        "typical_food": "Barley cakes, olives, salted cheese, watered wine.",
        "daily_worry": "Inhaling too sharply while blowing molten glass, ruining the vessel's neck.",
        "life_story_template": "Marcia tends the fiery glass furnaces in a specialized workshop near the Trastevere district in {district}, where {home} is a small loft attached to {work}. Born in {birthYear}, she has mastered the delicate art of gathering glowing molten glass on an iron blowpipe and inflating it inside carved wooden molds.\n\nSurrounded by searing heat and glowing amber light, she crafts transparent unguent flasks, colorful drinking cups, and intricate window glass. Her lungs are strong and her hands steady, allowing her to shape fragile masterpieces that find their way into the homes of wealthy patricians across Rome.",
        "reveries": [
            {
                "title": "First Perfect Flask",
                "memory": "The thrill of watching a glowing ball of molten glass expand symmetrically inside the mold into a crystal-clear perfume bottle."
            },
            {
                "title": "Furnace Glow at Night",
                "memory": "The mesmerizing dance of orange flames reflecting off piles of silica sand and soda ash in the darkened workshop."
            }
        ],
        "recent_memories": [
            "Blown thirty green glass aryballos flasks for the neighborhood baths.",
            "Replaced the clay lining inside our primary melting furnace.",
            "Sorted broken cullet glass into separate bins by color."
        ],
        "horae_plan": [
            {"from_hour": 0, "to_hour": 6, "hora_label": "Nocturna", "activity": "home", "building_kind": "home", "room_kind": "cubiculum", "detail": "Sleeping in a warm loft above the workshop."},
            {"from_hour": 6, "to_hour": 8, "hora_label": "Prima", "activity": "meal", "building_kind": "home", "room_kind": "culina", "detail": "Breakfast of barley bread and cheese."},
            {"from_hour": 8, "to_hour": 13, "hora_label": "Matutina", "activity": "work", "building_kind": "warehouse", "room_kind": "faber", "detail": "Blowing and shaping glassware at the furnace."},
            {"from_hour": 13, "to_hour": 15, "hora_label": "Meridies", "activity": "meal", "building_kind": "market", "room_kind": "market", "detail": "Eating olives and bread by the riverbank."},
            {"from_hour": 15, "to_hour": 19, "hora_label": "Nona", "activity": "work", "building_kind": "warehouse", "room_kind": "faber", "detail": "Annealing glass vessels and packing crates."},
            {"from_hour": 19, "to_hour": 22, "hora_label": "Vesper", "activity": "leisure", "building_kind": "tavern", "room_kind": "taberna", "detail": "Relaxing with fellow artisans by the quay."},
            {"from_hour": 22, "to_hour": 24, "hora_label": "Nox", "activity": "home", "building_kind": "home", "room_kind": "cubiculum", "detail": "Resting eyes after staring at glowing glass."}
        ]
    },
    {
        "archetype_id": "children_and_youth_bath_attendant_faustus",
        "era_group": "Principate (1st c. AD)",
        "role": "Public Bath Attendant",
        "occupation": "Bath Attendant",
        "sex": "m",
        "life_stage": "youth",
        "status": "enslaved",
        "personality": "Observant, nimble, muscular from carrying heavy water buckets and strigils.",
        "voice_style": "Brisk, obliging, offering oil and scraping services to bathers.",
        "typical_food": "Lentil stew, coarse bread, watered posca.",
        "daily_worry": "Stoking the hypocaust furnace incorrectly and failing to keep the caldarium hot enough.",
        "life_story_template": "Faustus tends the roaring hypocaust furnaces and marble pools of a busy public bathhouse near the Campus Martius in {district}, where {home} is a damp basement cell under {work}. Born in {birthYear}, he is enslaved to the bathhouse keeper, spending his days hauling firewood, stoking subfloor brick stacks, and offering olive oil and bronze strigils to patrician patrons.\n\nBathed in perpetual steam and the echoing chatter of bathers, he scrubs dead skin, massages tired limbs, and keeps the frigidarium, tepidarium, and caldarium functioning smoothly. Despite his bondage, he observes the secret gossip of senators and merchants with shrewd intelligence.",
        "reveries": [
            {
                "title": "Hypocaust Inferno",
                "memory": "Staring into the blazing cavity of the hypocaust furnace while waves of intense heat rushed up through the hollow brick stack floor."
            },
            {
                "title": "Echoing Vaults",
                "memory": "The rich, resonant sound of hundreds of bathers' voices bouncing off the vaulted stucco ceilings of the steaming caldarium."
            }
        ],
        "recent_memories": [
            "Stacked three cords of dry beechwood in the furnace cellar.",
            "Scraped a pound of perfumed olive oil off a patron's bronze strigil.",
            "Cleaned algae from the marble rim of the frigidarium pool."
        ],
        "horae_plan": [
            {"from_hour": 0, "to_hour": 5, "hora_label": "Nocturna", "activity": "home", "building_kind": "home", "room_kind": "cubiculum", "detail": "Sleeping in a damp basement slave quarters."},
            {"from_hour": 5, "to_hour": 9, "hora_label": "Prima", "activity": "work", "building_kind": "baths", "room_kind": "praefurnium", "detail": "Stoking hypocaust furnaces and heating water."},
            {"from_hour": 9, "to_hour": 14, "hora_label": "Matutina", "activity": "work", "building_kind": "baths", "room_kind": "caldarium", "detail": "Attending bathers, offering oil and scraping."},
            {"from_hour": 14, "to_hour": 16, "hora_label": "Meridies", "activity": "meal", "building_kind": "baths", "room_kind": "apodyterium", "detail": "Eating lentil stew and coarse bread in break."},
            {"from_hour": 16, "to_hour": 20, "hora_label": "Nona", "activity": "work", "building_kind": "baths", "room_kind": "frigidarium", "detail": "Cleaning marble pools and draining bath water."},
            {"from_hour": 20, "to_hour": 23, "hora_label": "Vesper", "activity": "work", "building_kind": "baths", "room_kind": "praefurnium", "detail": "Banking fires for the night watch."},
            {"from_hour": 23, "to_hour": 24, "hora_label": "Nox", "activity": "home", "building_kind": "home", "room_kind": "cubiculum", "detail": "Falling into exhausted sleep in the cellar."}
        ]
    },
    {
        "archetype_id": "children_and_youth_mosaic_apprentice_stella",
        "era_group": "Principate (1st c. AD)",
        "role": "Mosaic Workshop Apprentice",
        "occupation": "Mosaic Artisan",
        "sex": "f",
        "life_stage": "youth",
        "status": "commoner",
        "personality": "Meticulous, patient, artistic, fascinated by colored stone tesserae and geometric patterns.",
        "voice_style": "Calm, precise, discussing color palettes and mortar drying times.",
        "typical_food": "Spelt bread, goat cheese, dried figs, watered wine.",
        "daily_worry": "Misaligning a crucial geometric border on a grand triclinium mosaic floor.",
        "life_story_template": "Stella apprentices in a specialized mosaic workshop near the Aventine hill in {district}, where {home} is a small studio alcove attached to {work}. Born in {birthYear}, she spends her hours chipping small limestone, marble, and glass cubes (tesserae) into precise shapes and embedding them into thick beds of lime mortar.\n\nWorking under master craftsmen, she helps assemble intricate black-and-white marine motifs and vibrant polychrome mythological scenes for wealthy patrician villas. Her fingertips are calloused from stone-cutting hammers, but her eyes sparkle whenever a complex geometric pattern locks into place.",
        "reveries": [
            {
                "title": "First Completed Medallion",
                "memory": "The immense satisfaction of tapping the final marble tessera into the center of a dolphin mosaic medallion and smoothing the lime grout."
            },
            {
                "title": "Stone Cutting Clatter",
                "memory": "The steady, rhythmic ringing sound of hammer and chisel chipping colored limestone blocks in the sunlit courtyard."
            }
        ],
        "recent_memories": [
            "Cut five hundred black marble tesserae for a meander floor border.",
            "Mixed fresh lime mortar and crushed tile powder for the substrate layer.",
            "Polished a completed mosaic floor with pumice stone and water."
        ],
        "horae_plan": [
            {"from_hour": 0, "to_hour": 6, "hora_label": "Nocturna", "activity": "home", "building_kind": "home", "room_kind": "cubiculum", "detail": "Sleeping in a quiet studio loft."},
            {"from_hour": 6, "to_hour": 8, "hora_label": "Prima", "activity": "meal", "building_kind": "home", "room_kind": "culina", "detail": "Breakfast of spelt bread and cheese."},
            {"from_hour": 8, "to_hour": 13, "hora_label": "Matutina", "activity": "work", "building_kind": "warehouse", "room_kind": "faber", "detail": "Cutting marble tesserae and setting mosaic patterns."},
            {"from_hour": 13, "to_hour": 15, "hora_label": "Meridies", "activity": "meal", "building_kind": "market", "room_kind": "market", "detail": "Eating figs and bread in the courtyard shade."},
            {"from_hour": 15, "to_hour": 19, "hora_label": "Nona", "activity": "work", "building_kind": "warehouse", "room_kind": "faber", "detail": "Grouting and polishing mosaic flooring panels."},
            {"from_hour": 19, "to_hour": 22, "hora_label": "Vesper", "activity": "leisure", "building_kind": "tavern", "room_kind": "taberna", "detail": "Strolling near the Aventine orchards with friends."},
            {"from_hour": 22, "to_hour": 24, "hora_label": "Nox", "activity": "home", "building_kind": "home", "room_kind": "cubiculum", "detail": "Resting tired hands before sleep."}
        ]
    }
]

print(f"Total archetypes: {len(archetypes)}")
assert len(archetypes) == 15, f"Expected 15, got {len(archetypes)}"

# Validate constraints
for a in archetypes:
    assert a["archetype_id"].startswith("children_and_youth_")
    assert a["sex"] in ["m", "f"]
    assert a["life_stage"] in ["child", "youth", "adult", "elder"]
    assert a["status"] in ["elite", "citizen", "commoner", "freed", "enslaved", "foreign", "clergy"]
    assert len(a["reveries"]) == 2
    assert len(a["recent_memories"]) == 3
    
    plan = a["horae_plan"]
    assert 6 <= len(plan) <= 8
    assert plan[0]["from_hour"] == 0
    assert plan[-1]["to_hour"] == 24
    
    for i in range(len(plan) - 1):
        assert plan[i]["to_hour"] == plan[i+1]["from_hour"], f"Gap or overlap in {a['archetype_id']} at index {i}"

print("All 15 archetypes validated successfully!")

# Save to scratch
with open("/Users/lrh/Projects/citygen/scratch/children_and_youth_final_15.json", "w") as f:
    json.dump(archetypes, f, indent=2)
