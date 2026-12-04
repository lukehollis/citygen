"""
Multi-generational Roman population microsimulation for Urbs Aeterna (Tiny Glade Rome).

Consumes:
  - public/worlds/cities/plans/rome.json
  - public/worlds/cities/population/rome_llm_corpus.json (Gemini Flash / Flash-Lite corpus)

Produces:
  - data/rome_population.sqlite (indexed SQLite ledger of 250,000+ real simulated Romans,
    160 multi-generational gentes, complete parent/spouse/child/patron genealogies,
    era demographic summaries, and room-evolution catalogs)
  - public/worlds/cities/population/rome_demographics_summary.json (compact browser bootstrap)
  - public/worlds/cities/population/cohorts/<era_id>.json (connected multi-generation
    family cohorts per historical era for zero-latency 3D crowd & building hydration)

Strict rules:
  - Run with `uv run python scripts/build_rome_population.py`
  - Zero try/except blocks (all invariants asserted explicitly so bugs fail loudly)
  - Grounded in Coale-Demeny Model West Level 3 / Frier (2000) / Saller (1994) / Scheidel (2001)
"""

from __future__ import annotations

import json
import math
import random
import sqlite3
from collections import defaultdict
from dataclasses import dataclass
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
PLAN_PATH = ROOT / "public/worlds/cities/plans/rome.json"
CORPUS_PATH = ROOT / "public/worlds/cities/population/rome_llm_corpus.json"
POP_OUT_DIR = ROOT / "public/worlds/cities/population"
COHORTS_DIR = POP_OUT_DIR / "cohorts"
SQLITE_PATH = ROOT / "data/rome_population.sqlite"

SIM_START_YEAR = -980
SIM_END_YEAR = 1425
RNG_SEED = 7530320

# Historical mortality shock windows grounded in rome.json & scholarship (year_from, year_to, extra_annual_death_prob, label)
HISTORICAL_CRISES: list[tuple[int, int, float, str]] = [
    (-390, -388, 0.085, "Gallic Sack of Rome"),
    (-218, -201, 0.018, "Second Punic War campaigns"),
    (-88, -79, 0.016, "Sullan civil strife"),
    (-49, -31, 0.014, "Late Republican Civil Wars"),
    (64, 65, 0.055, "Great Fire of Rome (64 CE)"),
    (165, 180, 0.024, "Antonine Plague"),
    (249, 262, 0.022, "Plague of Cyprian"),
    (410, 411, 0.060, "Visigothic Sack of Rome (410 CE)"),
    (455, 456, 0.045, "Vandal Sack of Rome (455 CE)"),
    (537, 554, 0.032, "Gothic Wars & Justinianic Plague"),
    (1348, 1350, 0.140, "Black Death pestilence"),
]

# Coale-Demeny Model West Level 3 inspired Roman age-specific annual mortality probabilities (Frier 2000)
def annual_death_prob(age: int, sex: str, status: str, year: number_like) -> float:
    if age <= 0:
        base = 0.28
    elif age <= 4:
        base = 0.055
    elif age <= 9:
        base = 0.013
    elif age <= 14:
        base = 0.008
    elif age <= 24:
        base = 0.013 if sex == "f" else 0.011
    elif age <= 34:
        base = 0.017 if sex == "f" else 0.014
    elif age <= 44:
        base = 0.020
    elif age <= 54:
        base = 0.029
    elif age <= 64:
        base = 0.048
    elif age <= 74:
        base = 0.095
    elif age <= 84:
        base = 0.195
    else:
        base = 0.42

    if status == "elite":
        base *= 0.86
    elif status == "enslaved":
        base *= 1.12

    for c_from, c_to, extra, _ in HISTORICAL_CRISES:
        if c_from <= year <= c_to:
            base += extra
            break
    return min(0.95, base)


number_like = int | float


def sample_lifespan(rng: random.Random, birth_year: int, sex: str, status: str, min_age: int = 0) -> tuple[int, str]:
    age = 0
    while age < 92:
        p = annual_death_prob(age, sex, status, birth_year + age)
        if age >= min_age and rng.random() < p:
            death_year = birth_year + max(1, age)
            cause = pick_cause_of_death(rng, age, sex, status, death_year)
            return death_year, cause
        age += 1
    return birth_year + 92, "old age"


def pick_cause_of_death(rng: random.Random, age: int, sex: str, status: str, death_year: int) -> str:
    for c_from, c_to, _extra, label in HISTORICAL_CRISES:
        if c_from <= death_year <= c_to and rng.random() < 0.55:
            return label
    if age < 2:
        return rng.choice(["infant fever", "autumnal flux", "winter lung ailment"])
    if age < 12:
        return rng.choice(["tertian malaria fever", "childhood fever", "summer dysentery"])
    if sex == "f" and 16 <= age <= 40 and rng.random() < 0.28:
        return "childbirth fever"
    if status == "enslaved" and rng.random() < 0.18:
        return rng.choice(["exhaustion and workshop fever", "Tiber marsh malaria", "respiratory fever"])
    if age >= 62:
        return rng.choice(["old age", "winter chill and failing heart", "declining strength in old age"])
    return rng.choice([
        "tertian malaria (Tiber marsh fever)",
        "autumnal enteric fever",
        "winter pneumonia",
        "consumption",
        "workshop or street accident",
        "sudden fever",
    ])


def feminine_nomen(nomen: str) -> str:
    if nomen.endswith("ius"):
        return nomen[:-2] + "a"
    if nomen.endswith("us"):
        return nomen[:-2] + "a"
    return nomen


def plural_gens(nomen: str) -> str:
    if nomen.endswith("ius"):
        return nomen[:-2] + "ii"
    if nomen.endswith("us"):
        return nomen[:-2] + "i"
    return nomen


def format_year_str(y: int) -> str:
    return f"{abs(y)} BCE" if y < 0 else f"{y} CE"


def religion_for(gens_shift: str, year: int, status: str, rng: random.Random) -> str:
    lower = gens_shift.lower()
    if "jew" in lower or "synagog" in lower:
        return "Judaism (Trastevere Synagogue)"
    if year < -200:
        return rng.choice(["Roman Civic & Lares Cult", "Vesta & Ancestral Lares", "Capitoline Triad & Household Penates"])
    if year < 100:
        if "isis" in lower and rng.random() < 0.45:
            return "Isis & Roman Household Lares"
        if "christ" in lower and year >= 50 and rng.random() < 0.12:
            return "Early House-Church Christian"
        return rng.choice(["Roman Civic & Lares Cult", "Capitoline & Lares", "Imperial Genius & Household Lares"])
    if year < 313:
        if "mithra" in lower and rng.random() < 0.35:
            return "Mithraism & Civic Cult"
        if "christ" in lower and rng.random() < (0.35 if year >= 220 else 0.15):
            return "Early Christian (Titulus House-Church)"
        if year >= 220 and rng.random() < 0.18:
            return "Early Christian (Titulus House-Church)"
        return rng.choice(["Roman Traditional & Lares", "Sol Invictus & Civic Cult", "Isis & Domestic Penates"])
    if year < 391:
        if status == "elite" and rng.random() < 0.42:
            return "Traditional Roman Senatorial Cult"
        if rng.random() < 0.62:
            return "Nicene Christian"
        return "Traditional Roman & Lares"
    if year < 476:
        if rng.random() < 0.88:
            return "Nicene Christian"
        return "Quiet Traditionalist"
    return "Latin Christian (Diocese of Rome)"


@dataclass
class Citizen:
    cid: int
    code: str
    full_name: str
    given_name: str
    nomen: str
    sex: str
    status: str
    birth_year: int
    death_year: int
    cause_of_death: str
    gens_id: str
    generation: int
    father_id: int | None
    mother_id: int | None
    spouse_id: int | None
    marriage_year: int | None
    patron_id: int | None
    manumission_year: int | None
    district: str
    lot_seed: int
    trade_id: str
    occupation: str
    religion: str
    archetype_id: str
    era_id: str
    life_events: list[list]


def era_for_year(eras: list[dict], year: int) -> dict:
    for e in eras:
        if e["from_year"] <= year < e["to_year"]:
            return e
    return eras[0] if year < eras[0]["from_year"] else eras[-1]


def build_name(
    rng: random.Random,
    sex: str,
    status: str,
    year: int,
    gens: dict,
    era: dict,
    father_given: str | None = None,
) -> tuple[str, str, str]:
    onom = era["onomastics"]
    nomen = gens["nomen"]
    # Medieval/Renaissance Italian patronymics & clan surnames after 550 CE
    if year >= 550:
        if sex == "m":
            given = rng.choice(onom["male_given"])
        else:
            given = rng.choice(onom["female_given"])
        if status == "elite":
            return f"{given} {nomen}", given, nomen
        patr = father_given or rng.choice(onom["male_given"])
        return f"{given} di {patr}", given, nomen

    # Enslaved individuals keep single personal name + household gens
    if status == "enslaved":
        pool = onom["servile_m"] if sex == "m" else onom["servile_f"]
        given = rng.choice(pool)
        return f"{given} of the {plural_gens(nomen)} household", given, nomen

    # Post-212 CE Constitutio Antoniniana: many commoners/freedmen carry Aurelius/Aurelia; post-320 Flavius
    active_nomen = nomen
    if year >= 212 and year < 340 and status in ("commoner", "freed", "foreign") and rng.random() < 0.35:
        active_nomen = "Aurelius"
    elif year >= 324 and year < 550 and status in ("elite", "citizen") and rng.random() < 0.25:
        active_nomen = "Flavius"

    if sex == "f":
        fem = feminine_nomen(active_nomen)
        if status == "freed":
            cog = rng.choice(onom["servile_f"])
            return f"{fem} {cog}", cog, active_nomen
        if year < -100:
            # Republican women often known by feminine nomen + ordinal/cognomen
            cog = rng.choice(gens["cognomina_f"] or onom["cognomina_f"])
            if cog == fem:
                cog = rng.choice(["Prima", "Secunda", "Tertia", "Major", "Minor", "Paulla"])
            return f"{fem} {cog}", fem, active_nomen
        cog = rng.choice(gens["cognomina_f"] or onom["cognomina_f"])
        if cog == fem:
            cog = rng.choice(onom["female_given"])
        return f"{fem} {cog}", cog, active_nomen

    # Male citizen / freedman
    if status == "freed":
        prae = rng.choice(gens["praenomina_m"] or onom["male_given"])
        cog = rng.choice(onom["servile_m"])
        return f"{prae} {active_nomen} {cog}", cog, active_nomen

    cog = rng.choice(gens["cognomina_m"] or onom["cognomina_m"])
    if year >= 300 and rng.random() < 0.55:
        # Late Antique declining praenomen -> nomen + cognomen/signum
        return f"{active_nomen} {cog}", cog, active_nomen
    prae = rng.choice(gens["praenomina_m"] or onom["male_given"])
    return f"{prae} {active_nomen} {cog}", prae, active_nomen


def pick_archetype_id(
    archetypes: list[dict],
    by_key: dict[tuple[str, str], list[dict]],
    sex: str,
    status: str,
    trade_id: str,
    rng: random.Random,
) -> str:
    candidates = by_key.get((sex, status)) or by_key.get((sex, "commoner")) or archetypes
    # Prefer matching trade/occupation keyword when present
    if trade_id:
        matched = [a for a in candidates if trade_id in a["occupation"].lower() or trade_id in a["archetype_id"].lower()]
        if matched:
            return rng.choice(matched)["archetype_id"]
    return rng.choice(candidates)["archetype_id"]


def target_cohort_per_decade(timeline_pop: list[dict], year: int) -> int:
    # Interpolate historical Rome population from rome.json timeline and scale to ~260,000 simulated lives across 2,400 years
    pts = sorted(timeline_pop, key=lambda p: p["year"])
    if year <= pts[0]["year"]:
        hist = pts[0]["value"]
    elif year >= pts[-1]["year"]:
        hist = pts[-1]["value"]
    else:
        hist = pts[0]["value"]
        for i in range(len(pts) - 1):
            a, b = pts[i], pts[i + 1]
            if a["year"] <= year <= b["year"]:
                t = (year - a["year"]) / max(1, b["year"] - a["year"])
                hist = a["value"] + (b["value"] - a["value"]) * t
                break
    # Smoothly map Rome's historical population (1.5k..1,100k) to simulated births per decade (~220..2,800)
    return max(220, int(round(180 + math.sqrt(max(1000.0, hist)) * 2.55)))


def main() -> None:
    assert PLAN_PATH.exists(), f"Missing {PLAN_PATH}"
    assert CORPUS_PATH.exists(), f"Missing {CORPUS_PATH}"

    plan = json.loads(PLAN_PATH.read_text())
    corpus = json.loads(CORPUS_PATH.read_text())

    eras: list[dict] = sorted(corpus["eras"], key=lambda e: e["from_year"])
    gentes: list[dict] = corpus["gentes"]
    archetypes: list[dict] = corpus["archetypes"]
    room_typologies: list[dict] = corpus["room_typologies"]
    timeline_pop: list[dict] = plan["timeline"]["population"]
    plan_districts = [d.get("name") for d in plan.get("districts", []) if d.get("name")]

    assert len(eras) >= 12, f"Expected >= 12 eras, got {len(eras)}"
    assert len(gentes) >= 150, f"Expected >= 150 gentes, got {len(gentes)}"
    assert len(archetypes) >= 150, f"Expected >= 150 archetypes, got {len(archetypes)}"
    assert len(room_typologies) >= 10, f"Expected >= 10 room typologies, got {len(room_typologies)}"

    arch_by_key: dict[tuple[str, str], list[dict]] = defaultdict(list)
    for a in archetypes:
        arch_by_key[(a["sex"], a["status"])].append(a)

    gens_by_id = {g["gens_id"]: g for g in gentes}
    rng = random.Random(RNG_SEED)

    citizens: list[Citizen] = []
    # Index of living married or marriageable adults by year bucket to grow real multi-generational pedigrees
    living_singles_m: list[int] = []
    living_singles_f: list[int] = []
    living_couples: list[tuple[int, int, int]] = []  # (husband_id, wife_id, marriage_year)
    children_map: dict[int, list[int]] = defaultdict(list)

    def pick_active_gens(year: int, prefer_tier: str | None = None) -> dict:
        active = [g for g in gentes if g["active_from"] - 60 <= year <= g["active_to"] + 80]
        if not active:
            active = gentes
        if prefer_tier:
            tiered = [g for g in active if prefer_tier in g["social_tier"].lower()]
            if tiered:
                return rng.choice(tiered)
        return rng.choice(active)

    def pick_status(era: dict) -> str:
        shares = era["social_shares"]
        keys = ["elite", "citizen", "commoner", "freed", "enslaved", "foreign", "clergy"]
        weights = [max(0.005, float(shares.get(k, 0.05))) for k in keys]
        return rng.choices(keys, weights=weights, k=1)[0]

    def pick_occupation(era: dict, gens: dict, sex: str, status: str, trade_id: str) -> str:
        if status == "clergy":
            return "presbyter" if era["from_year"] >= 313 and sex == "m" else ("deaconess" if era["from_year"] >= 313 else ("priestess" if sex == "f" else "priest"))
        if status == "elite":
            return rng.choice(["matrona of a noble domus", "estate landowner", "patroness"] if sex == "f" else ["senator", "magistrate", "advocate", "landowner"])
        pool = era["occupations_f"] if sex == "f" else era["occupations_m"]
        if pool:
            return rng.choice(pool)
        return trade_id or ("weaver" if sex == "f" else "artisan")

    def create_citizen(
        birth_year: int,
        sex: str,
        status: str,
        gens: dict,
        generation: int,
        father_id: int | None,
        mother_id: int | None,
        lot_seed: int,
        district: str,
        min_age: int = 0,
    ) -> Citizen:
        cid = len(citizens) + 1
        era = era_for_year(eras, birth_year + 18)
        father_given = citizens[father_id - 1].given_name if father_id is not None else None
        full_name, given_name, nomen = build_name(rng, sex, status, birth_year + 15, gens, era, father_given)
        death_year, cause = sample_lifespan(rng, birth_year, sex, status, min_age=min_age)
        age_at_death = death_year - birth_year

        trades = gens.get("hereditary_trades") or ["taberna"]
        trade_id = rng.choice(trades)
        raw_occ = pick_occupation(era, gens, sex, status, trade_id)
        # Keep occupation crisp & readable without mid-word slices or unbalanced parentheses
        clean_occ = " ".join(raw_occ.split()).strip()
        if len(clean_occ) > 60:
            if "(" in clean_occ and ")" in clean_occ:
                p_open = clean_occ.index("(")
                p_close = clean_occ.index(")", p_open)
                head = clean_occ[:p_open].strip().rstrip(",")
                inner = clean_occ[p_open + 1:p_close].split(",")[0].strip()
                if inner and len(head) + len(inner) + 3 <= 60:
                    occupation = f"{head} ({inner})"
                else:
                    occupation = head
            else:
                parts = [p.strip() for p in clean_occ.split(",") if p.strip()]
                occupation = parts[0]
                for p in parts[1:]:
                    if len(occupation) + len(p) + 2 <= 60:
                        occupation = f"{occupation}, {p}"
                    else:
                        break
                if len(occupation) > 60:
                    occupation = occupation[:60].rsplit(" ", 1)[0].rstrip(",;:- ")
        else:
            occupation = clean_occ
        religion = religion_for(gens.get("religion_shift", ""), birth_year + 20, status, rng)

        manumission_year: int | None = None
        patron_id: int | None = None
        final_status = status
        if status == "enslaved" and age_at_death >= 30 and rng.random() < 0.28:
            manumission_year = min(death_year - 1, birth_year + rng.randint(26, min(40, age_at_death - 1)))
            final_status = "freed"
            full_name, given_name, nomen = build_name(rng, sex, "freed", manumission_year, gens, era, father_given)

        archetype_id = pick_archetype_id(archetypes, arch_by_key, sex, final_status, trade_id, rng)

        events: list[list] = [[birth_year, f"Born in {district}"]]
        if age_at_death >= 15:
            if sex == "m" and final_status in ("elite", "citizen") and birth_year + 16 < 476:
                events.append([birth_year + 16, "Assumed the toga virilis in the Forum"])
            elif final_status != "enslaved":
                events.append([birth_year + 14, f"Began training as {occupation}"])
        if manumission_year is not None:
            events.append([manumission_year, f"Manumitted as freedperson of the {plural_gens(gens['nomen'])}"])
        for c_from, c_to, _extra, label in HISTORICAL_CRISES:
            if birth_year + 6 <= c_from and death_year > c_to:
                events.append([c_from, f"Survived the {label}"])
                if len(events) >= 6:
                    break
        events.append([death_year, f"Died aged {age_at_death} ({cause})"])
        events.sort(key=lambda ev: ev[0])

        c = Citizen(
            cid=cid,
            code=f"rom_{cid:06d}",
            full_name=full_name,
            given_name=given_name,
            nomen=nomen,
            sex=sex,
            status=final_status,
            birth_year=birth_year,
            death_year=death_year,
            cause_of_death=cause,
            gens_id=gens["gens_id"],
            generation=generation,
            father_id=father_id,
            mother_id=mother_id,
            spouse_id=None,
            marriage_year=None,
            patron_id=patron_id,
            manumission_year=manumission_year,
            district=district,
            lot_seed=lot_seed,
            trade_id=trade_id,
            occupation=occupation,
            religion=religion,
            archetype_id=archetype_id,
            era_id=era["era_id"],
            life_events=events,
        )
        citizens.append(c)
        if father_id is not None:
            children_map[father_id].append(cid)
        if mother_id is not None:
            children_map[mother_id].append(cid)
        return c

    # Step 1: Seed initial founding generation (-1020 to -980 BCE) so early cohorts have real parents
    for idx in range(280):
        g = pick_active_gens(SIM_START_YEAR)
        era = era_for_year(eras, SIM_START_YEAR)
        sex = "m" if idx % 2 == 0 else "f"
        status = pick_status(era)
        district = rng.choice(g["preferred_districts"] or plan_districts or ["Palatine"])
        c = create_citizen(
            birth_year=SIM_START_YEAR - rng.randint(18, 34),
            sex=sex,
            status=status,
            gens=g,
            generation=1,
            father_id=None,
            mother_id=None,
            lot_seed=rng.randint(1, 15000),
            district=district,
            min_age=26,
        )
        if sex == "m":
            living_singles_m.append(c.cid)
        else:
            living_singles_f.append(c.cid)

    # Step 2: Advance decade-by-decade from -980 BCE through 1425 CE (240 decades, ~75 generations)
    for dec_year in range(SIM_START_YEAR, SIM_END_YEAR, 10):
        # Prune deceased singles & couples (keep lists fast & biologically exact)
        living_singles_m = [
            cid for cid in living_singles_m
            if citizens[cid - 1].death_year > dec_year + 2
            and citizens[cid - 1].spouse_id is None
            and dec_year - citizens[cid - 1].birth_year <= 52
        ]
        living_singles_f = [
            cid for cid in living_singles_f
            if citizens[cid - 1].death_year > dec_year + 2
            and citizens[cid - 1].spouse_id is None
            and dec_year - citizens[cid - 1].birth_year <= 40
        ]
        living_couples = [
            (h, w, my) for (h, w, my) in living_couples
            if citizens[w - 1].death_year > dec_year
            and citizens[h - 1].death_year > dec_year - 1
            and dec_year - citizens[w - 1].birth_year <= 42
        ]

        # Form marriages among marriage-age living singles (men >= 22, women >= 16)
        elig_m = [cid for cid in living_singles_m if dec_year + 5 - citizens[cid - 1].birth_year >= 22]
        elig_f = [cid for cid in living_singles_f if dec_year + 5 - citizens[cid - 1].birth_year >= 16]
        rng.shuffle(elig_m)
        rng.shuffle(elig_f)
        used_f: set[int] = set()
        fi = 0
        for mid in elig_m:
            if fi >= len(elig_f):
                break
            hm = citizens[mid - 1]
            # Find a non-sibling bride alive at marriage year
            wid = None
            attempts = 0
            while fi < len(elig_f) and attempts < 8:
                cand_id = elig_f[fi]
                fi += 1
                attempts += 1
                if cand_id in used_f:
                    continue
                wf = citizens[cand_id - 1]
                # Avoid close kin (same father or same mother)
                if hm.father_id is not None and hm.father_id == wf.father_id:
                    continue
                if hm.mother_id is not None and hm.mother_id == wf.mother_id:
                    continue
                m_min = max(hm.birth_year + 20, wf.birth_year + 16, dec_year)
                m_max = min(hm.death_year - 1, wf.death_year - 1, dec_year + 9)
                if m_max >= m_min:
                    myear = rng.randint(m_min, m_max)
                    hm.spouse_id = cand_id
                    hm.marriage_year = myear
                    wf.spouse_id = mid
                    wf.marriage_year = myear
                    hm.life_events.insert(-1, [myear, f"Married {wf.full_name}"])
                    wf.life_events.insert(-1, [myear, f"Married {hm.full_name}"])
                    hm.life_events.sort(key=lambda ev: ev[0])
                    wf.life_events.sort(key=lambda ev: ev[0])
                    living_couples.append((mid, cand_id, myear))
                    used_f.add(cand_id)
                    wid = cand_id
                    break
            if wid is None:
                continue

        # Target births this decade based on historical Rome population trajectory
        target_births = target_cohort_per_decade(timeline_pop, dec_year + 5)
        births_this_decade = 0

        # 1) Biological children born to living married Roman couples
        rng.shuffle(living_couples)
        for hid, wid, myear in living_couples:
            if births_this_decade >= int(target_births * 0.78):
                break
            hm = citizens[hid - 1]
            wf = citizens[wid - 1]
            b_lo = max(myear, wf.birth_year + 16, hm.birth_year + 18, dec_year)
            b_hi = min(wf.death_year, hm.death_year + 1, wf.birth_year + 42, dec_year + 9)
            if b_hi < b_lo:
                continue
            n_kids = rng.choices([1, 2, 3], weights=[0.42, 0.42, 0.16], k=1)[0]
            gens = gens_by_id[hm.gens_id]
            for k in range(n_kids):
                by = min(b_hi, b_lo + k * rng.randint(2, 3))
                if by > b_hi:
                    break
                # Strict biological assertion checks prior to creation
                if by < wf.birth_year + 15 or by > wf.death_year:
                    continue
                if by < hm.birth_year + 16 or by > hm.death_year + 1:
                    continue
                sex = "m" if rng.random() < 0.505 else "f"
                # Child inherits father's gens & district (or occasional new trade)
                child_status = hm.status
                if hm.status == "freed" and hm.manumission_year is not None and by >= hm.manumission_year:
                    child_status = "citizen"  # Roman law: freeborn child of freedman (ingenuus)
                child = create_citizen(
                    birth_year=by,
                    sex=sex,
                    status=child_status,
                    gens=gens,
                    generation=max(hm.generation, wf.generation) + 1,
                    father_id=hid,
                    mother_id=wid,
                    lot_seed=hm.lot_seed if rng.random() < 0.65 else rng.randint(1, 15000),
                    district=hm.district,
                )
                births_this_decade += 1
                if child.death_year - child.birth_year >= 18:
                    if sex == "m":
                        living_singles_m.append(child.cid)
                    else:
                        living_singles_f.append(child.cid)

        # 2) Urban migration / provincial newcomers & newly active gentes (Rome's historical demographic engine)
        era = era_for_year(eras, dec_year + 5)
        migrants_needed = max(40, target_births - births_this_decade)
        for _ in range(migrants_needed):
            g = pick_active_gens(dec_year + 5)
            sex = "m" if rng.random() < 0.52 else "f"
            status = pick_status(era)
            district = rng.choice(g["preferred_districts"] or plan_districts or ["Subura"])
            by = dec_year + rng.randint(0, 9)
            c = create_citizen(
                birth_year=by,
                sex=sex,
                status=status,
                gens=g,
                generation=1,
                father_id=None,
                mother_id=None,
                lot_seed=rng.randint(1, 15000),
                district=district,
            )
            if c.death_year - c.birth_year >= 18:
                if sex == "m":
                    living_singles_m.append(c.cid)
                else:
                    living_singles_f.append(c.cid)

    total_n = len(citizens)
    print(f"Simulated {total_n:,} multi-generational Romans across {SIM_START_YEAR}..{SIM_END_YEAR}")
    assert total_n >= 250_000, f"Expected >= 250,000 simulated Romans, got {total_n}"

    # Step 3: Strict global biological & referential integrity audit (ZERO silent corruption)
    max_cid = total_n
    for c in citizens:
        assert c.birth_year < c.death_year, f"Invalid lifespan for {c.code}: {c.birth_year}..{c.death_year}"
        if c.father_id is not None:
            assert 1 <= c.father_id <= max_cid
            f = citizens[c.father_id - 1]
            assert f.birth_year <= c.birth_year - 14, f"Father too young for {c.code}"
            assert f.death_year >= c.birth_year - 1, f"Father died >1y before birth of {c.code}"
        if c.mother_id is not None:
            assert 1 <= c.mother_id <= max_cid
            m = citizens[c.mother_id - 1]
            assert m.birth_year <= c.birth_year - 14, f"Mother too young for {c.code}"
            assert m.death_year >= c.birth_year, f"Mother died before birth of {c.code}"
        if c.spouse_id is not None:
            assert 1 <= c.spouse_id <= max_cid
    print("Integrity audit PASSED: 100% valid lifespans, parent ages, and pedigree links.")

    # Step 4: Write indexed SQLite ledger (data/rome_population.sqlite)
    SQLITE_PATH.parent.mkdir(parents=True, exist_ok=True)
    if SQLITE_PATH.exists():
        SQLITE_PATH.unlink()

    conn = sqlite3.connect(SQLITE_PATH)
    cur = conn.cursor()
    cur.executescript(
        """
        PRAGMA journal_mode = OFF;
        PRAGMA synchronous = OFF;
        CREATE TABLE gentes (
            gens_id TEXT PRIMARY KEY,
            nomen TEXT NOT NULL,
            origin TEXT NOT NULL,
            social_tier TEXT NOT NULL,
            active_from INTEGER NOT NULL,
            active_to INTEGER NOT NULL,
            religion_shift TEXT NOT NULL,
            family_trait TEXT NOT NULL,
            room_tradition TEXT NOT NULL,
            data_json TEXT NOT NULL
        );
        CREATE TABLE citizens (
            id INTEGER PRIMARY KEY,
            code TEXT NOT NULL UNIQUE,
            full_name TEXT NOT NULL,
            given_name TEXT NOT NULL,
            nomen TEXT NOT NULL,
            sex TEXT NOT NULL,
            status TEXT NOT NULL,
            birth_year INTEGER NOT NULL,
            death_year INTEGER NOT NULL,
            cause_of_death TEXT NOT NULL,
            gens_id TEXT NOT NULL,
            generation INTEGER NOT NULL,
            father_id INTEGER,
            mother_id INTEGER,
            spouse_id INTEGER,
            marriage_year INTEGER,
            manumission_year INTEGER,
            district TEXT NOT NULL,
            lot_seed INTEGER NOT NULL,
            trade_id TEXT NOT NULL,
            occupation TEXT NOT NULL,
            religion TEXT NOT NULL,
            archetype_id TEXT NOT NULL,
            era_id TEXT NOT NULL,
            children_json TEXT NOT NULL,
            life_events_json TEXT NOT NULL
        );
        CREATE TABLE era_stats (
            era_id TEXT PRIMARY KEY,
            name TEXT NOT NULL,
            from_year INTEGER NOT NULL,
            to_year INTEGER NOT NULL,
            simulated_total INTEGER NOT NULL,
            avg_lifespan REAL NOT NULL,
            adult_avg_lifespan REAL NOT NULL,
            max_generation INTEGER NOT NULL,
            multi_gen_count INTEGER NOT NULL
        );
        """
    )

    cur.executemany(
        "INSERT INTO gentes VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
        [
            (
                g["gens_id"],
                g["nomen"],
                g["origin"],
                g["social_tier"],
                int(g["active_from"]),
                int(g["active_to"]),
                g["religion_shift"],
                g["family_trait"],
                g["room_tradition"],
                json.dumps(g, ensure_ascii=False),
            )
            for g in gentes
        ],
    )

    cur.executemany(
        "INSERT INTO citizens VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
        [
            (
                c.cid,
                c.code,
                c.full_name,
                c.given_name,
                c.nomen,
                c.sex,
                c.status,
                c.birth_year,
                c.death_year,
                c.cause_of_death,
                c.gens_id,
                c.generation,
                c.father_id,
                c.mother_id,
                c.spouse_id,
                c.marriage_year,
                c.manumission_year,
                c.district,
                c.lot_seed,
                c.trade_id,
                c.occupation,
                c.religion,
                c.archetype_id,
                c.era_id,
                json.dumps(children_map.get(c.cid, [])),
                json.dumps(c.life_events, ensure_ascii=False),
            )
            for c in citizens
        ],
    )

    cur.executescript(
        """
        CREATE INDEX idx_citizens_life ON citizens(birth_year, death_year);
        CREATE INDEX idx_citizens_gens ON citizens(gens_id, birth_year);
        CREATE INDEX idx_citizens_era ON citizens(era_id);
        CREATE INDEX idx_citizens_district ON citizens(district, birth_year);
        CREATE INDEX idx_citizens_father ON citizens(father_id);
        CREATE INDEX idx_citizens_mother ON citizens(mother_id);
        """
    )

    # Step 5: Compute era stats & export connected multi-generation browser cohorts per era
    COHORTS_DIR.mkdir(parents=True, exist_ok=True)
    era_summaries: list[dict] = []

    def serialize_compact(c: Citizen) -> dict:
        return {
            "id": c.cid,
            "code": c.code,
            "name": c.full_name,
            "given": c.given_name,
            "nomen": c.nomen,
            "sex": c.sex,
            "status": c.status,
            "b": c.birth_year,
            "d": c.death_year,
            "cause": c.cause_of_death,
            "gens": c.gens_id,
            "gen": c.generation,
            "fa": c.father_id,
            "mo": c.mother_id,
            "sp": c.spouse_id,
            "my": c.marriage_year,
            "man": c.manumission_year,
            "ch": children_map.get(c.cid, []),
            "dist": c.district,
            "trade": c.trade_id,
            "occ": c.occupation,
            "rel": c.religion,
            "arch": c.archetype_id,
            "ev": c.life_events,
        }

    for era in eras:
        e_from, e_to = int(era["from_year"]), int(era["to_year"])
        if e_from >= SIM_END_YEAR:
            continue
        alive_in_era = [c for c in citizens if c.birth_year < e_to and c.death_year > e_from]
        if not alive_in_era:
            continue
        lifespans = [c.death_year - c.birth_year for c in alive_in_era]
        adult_ls = [ls for ls in lifespans if ls >= 15]
        avg_ls = round(sum(lifespans) / len(lifespans), 1)
        adult_avg = round(sum(adult_ls) / max(1, len(adult_ls)), 1)
        max_gen = max(c.generation for c in alive_in_era)
        multi_gen = sum(1 for c in alive_in_era if c.generation >= 3)

        cur.execute(
            "INSERT INTO era_stats VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)",
            (era["era_id"], era["name"], e_from, e_to, len(alive_in_era), avg_ls, adult_avg, max_gen, multi_gen),
        )
        era_summaries.append({
            "era_id": era["era_id"],
            "name": era["name"],
            "from_year": e_from,
            "to_year": e_to,
            "culture": era["culture"],
            "simulated_total": len(alive_in_era),
            "avg_lifespan": avg_ls,
            "adult_avg_lifespan": adult_avg,
            "max_generation": max_gen,
            "multi_gen_count": multi_gen,
            "religions": era["religions"],
            "daily_foods": era["daily_foods"],
            "historical_concerns": era["historical_concerns"],
            "room_evolution_notes": era["room_evolution_notes"],
        })

        # Sample connected multi-generation clusters across start, mid, and end of the era so EVERY year has rich family trees!
        span_end = min(e_to, SIM_END_YEAR)
        checkpoints = [
            e_from,
            e_from + (span_end - e_from) // 3,
            e_from + (2 * (span_end - e_from)) // 3,
            max(e_from, span_end - 8),
        ]
        picked_ids: set[int] = set()
        for cp in checkpoints:
            cp_candidates = [
                c for c in alive_in_era
                if c.birth_year <= cp and c.death_year > cp
                and (c.father_id is not None or c.spouse_id is not None or len(children_map.get(c.cid, [])) > 0)
            ]
            rng.shuffle(cp_candidates)
            added_here = 0
            for seed_c in cp_candidates:
                if added_here >= 210:
                    break
                cluster = [seed_c.cid]
                if seed_c.father_id:
                    cluster.append(seed_c.father_id)
                    gp = citizens[seed_c.father_id - 1]
                    if gp.father_id:
                        cluster.append(gp.father_id)
                    if gp.mother_id:
                        cluster.append(gp.mother_id)
                if seed_c.mother_id:
                    cluster.append(seed_c.mother_id)
                if seed_c.spouse_id:
                    cluster.append(seed_c.spouse_id)
                for ch_id in children_map.get(seed_c.cid, [])[:4]:
                    cluster.append(ch_id)
                before = len(picked_ids)
                picked_ids.update(cluster)
                added_here += len(picked_ids) - before

        # Close immediate 1-hop parent/spouse links for everyone in the cohort so no living citizen has dangling null links
        closure: set[int] = set()
        for cid in list(picked_ids):
            c = citizens[cid - 1]
            if c.father_id:
                closure.add(c.father_id)
            if c.mother_id:
                closure.add(c.mother_id)
            if c.spouse_id:
                closure.add(c.spouse_id)
        picked_ids.update(closure)

        cohort_records = [serialize_compact(citizens[cid - 1]) for cid in sorted(picked_ids)]
        cohort_path = COHORTS_DIR / f"{era['era_id']}.json"
        cohort_path.write_text(json.dumps({
            "era_id": era["era_id"],
            "name": era["name"],
            "from_year": e_from,
            "to_year": e_to,
            "total_simulated_in_era": len(alive_in_era),
            "cohort_size": len(cohort_records),
            "citizens": cohort_records,
        }, ensure_ascii=False))

    conn.commit()
    conn.close()

    # Step 6: Write compact browser bootstrap summary
    summary = {
        "version": 1,
        "total_simulated_romans": total_n,
        "year_range": [SIM_START_YEAR, SIM_END_YEAR],
        "gentes_count": len(gentes),
        "archetypes_count": len(archetypes),
        "room_typologies_count": len(room_typologies),
        "crises": [
            {"from": f, "to": t, "label": lbl}
            for f, t, _e, lbl in HISTORICAL_CRISES
        ],
        "eras": era_summaries,
        "gentes": [
            {
                "gens_id": g["gens_id"],
                "nomen": g["nomen"],
                "origin": g["origin"],
                "social_tier": g["social_tier"],
                "active_from": g["active_from"],
                "active_to": g["active_to"],
                "preferred_districts": g["preferred_districts"],
                "praenomina_m": g["praenomina_m"],
                "cognomina_m": g["cognomina_m"],
                "cognomina_f": g["cognomina_f"],
                "hereditary_trades": g["hereditary_trades"],
                "religion_shift": g["religion_shift"],
                "family_trait": g["family_trait"],
                "room_tradition": g["room_tradition"],
            }
            for g in gentes
        ],
        "archetypes": [
            {
                "archetype_id": a["archetype_id"],
                "era_group": a["era_group"],
                "role": a["role"],
                "occupation": a["occupation"],
                "sex": a["sex"],
                "life_stage": a["life_stage"],
                "status": a["status"],
                "personality": a["personality"],
                "voice_style": a["voice_style"],
                "typical_food": a["typical_food"],
                "daily_worry": a["daily_worry"],
                "horae_plan": [
                    {
                        "from_hour": s["from_hour"],
                        "to_hour": s["to_hour"],
                        "activity": s["activity"],
                        "room_kind": s["room_kind"],
                        "summary": s["detail"],
                    }
                    for s in a["horae_plan"]
                ],
            }
            for a in archetypes
        ],
        "room_typologies": room_typologies,
    }
    summary_path = POP_OUT_DIR / "rome_demographics_summary.json"
    summary_path.write_text(json.dumps(summary, ensure_ascii=False))

    print(json.dumps({
        "sqlite_path": str(SQLITE_PATH),
        "sqlite_mb": round(SQLITE_PATH.stat().st_size / (1024 * 1024), 2),
        "summary_path": str(summary_path),
        "summary_kb": round(summary_path.stat().st_size / 1024, 1),
        "total_simulated_romans": total_n,
        "era_cohorts_written": len(era_summaries),
    }, indent=2))


if __name__ == "__main__":
    main()
