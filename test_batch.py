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
        "life_story_template": "Marcus attends a crowded ludus litterarius near the Forum Boarium in {district}, where {home} is a modest cenaculum above a noisy ironmonger's shop. His father is a junior scribe in the tabularium, working diligently at {work} to pay his school fees. Born in {birthYear}, Marcus spends his mornings chanting Greek verbs and calculating fractions with smooth glass pebbles on a wooden abacus.",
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
    }
]

print("Test passed structure")
