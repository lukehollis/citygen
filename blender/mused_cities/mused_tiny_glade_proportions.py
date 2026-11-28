"""Pure-data procedural proportion & palette reference table for Mused 11 Historical Cities
and Tiny Glade BMesh diorama builders.

Deterministic fail-fast Python module (no exception-swallowing blocks) per global project rules.
Run with: uv run python blender/mused_cities/mused_tiny_glade_proportions.py
"""

from __future__ import annotations

import json
from dataclasses import asdict, dataclass


@dataclass(frozen=True)
class CharacterBodySpec:
    kind: str
    crown_m: float
    chin_m: float
    shoulder_z_m: float
    shoulder_half_x_m: float
    chest_z_m: float
    waist_z_m: float
    hip_z_m: float
    hip_half_x_m: float
    knee_z_m: float
    ankle_z_m: float
    arm_rest_deg: float


@dataclass(frozen=True)
class CulturalRoofMasonrySpec:
    theme_id: str
    cities: tuple[str, ...]
    roof_pitch_deg: tuple[float, float]
    ridge_sag_m: float
    roof_hex: str
    wall_primary_hex: str
    stone_trim_hex: str
    street_paving: str


CHARACTER_BODIES: dict[str, CharacterBodySpec] = {
    "male": CharacterBodySpec(
        kind="male",
        crown_m=1.780,
        chin_m=1.505,
        shoulder_z_m=1.420,
        shoulder_half_x_m=0.205,
        chest_z_m=1.240,
        waist_z_m=1.020,
        hip_z_m=0.890,
        hip_half_x_m=0.092,
        knee_z_m=0.470,
        ankle_z_m=0.075,
        arm_rest_deg=14.0,
    ),
    "female": CharacterBodySpec(
        kind="female",
        crown_m=1.689,
        chin_m=1.428,
        shoulder_z_m=1.347,
        shoulder_half_x_m=0.180,
        chest_z_m=1.176,
        waist_z_m=0.968,
        hip_z_m=0.844,
        hip_half_x_m=0.100,
        knee_z_m=0.446,
        ankle_z_m=0.071,
        arm_rest_deg=14.0,
    ),
    "child": CharacterBodySpec(
        kind="child",
        crown_m=1.120,
        chin_m=0.880,
        shoulder_z_m=0.810,
        shoulder_half_x_m=0.120,
        chest_z_m=0.720,
        waist_z_m=0.600,
        hip_z_m=0.520,
        hip_half_x_m=0.064,
        knee_z_m=0.280,
        ankle_z_m=0.050,
        arm_rest_deg=14.0,
    ),
}

CULTURAL_ARCHITECTURAL_SPECS: dict[str, CulturalRoofMasonrySpec] = {
    "roman": CulturalRoofMasonrySpec(
        theme_id="roman",
        cities=("rome",),
        roof_pitch_deg=(18.0, 22.0),
        ridge_sag_m=0.04,
        roof_hex="#c66745",
        wall_primary_hex="#efe3ce",
        stone_trim_hex="#e5dac3",
        street_paving="basalt_voronoi",
    ),
    "greek": CulturalRoofMasonrySpec(
        theme_id="greek",
        cities=("athens", "alexandria"),
        roof_pitch_deg=(16.0, 20.0),
        ridge_sag_m=0.03,
        roof_hex="#d17652",
        wall_primary_hex="#f4efe4",
        stone_trim_hex="#ede5d2",
        street_paving="limestone_flagstone",
    ),
    "babylonian": CulturalRoofMasonrySpec(
        theme_id="babylonian",
        cities=("babylon",),
        roof_pitch_deg=(0.0, 2.0),
        ridge_sag_m=0.01,
        roof_hex="#d5b68a",
        wall_primary_hex="#d5b68a",
        stone_trim_hex="#1f4e8c",
        street_paving="processional_baked_brick",
    ),
    "levantine": CulturalRoofMasonrySpec(
        theme_id="levantine",
        cities=("jerusalem",),
        roof_pitch_deg=(0.0, 3.0),
        ridge_sag_m=0.01,
        roof_hex="#eae0ca",
        wall_primary_hex="#eae0ca",
        stone_trim_hex="#d8ccb2",
        street_paving="stepped_meleke_limestone",
    ),
    "byzantine": CulturalRoofMasonrySpec(
        theme_id="byzantine",
        cities=("constantinople",),
        roof_pitch_deg=(18.0, 24.0),
        ridge_sag_m=0.035,
        roof_hex="#6a727b",
        wall_primary_hex="#e6e3dc",
        stone_trim_hex="#b6533e",
        street_paving="proconnesian_stone_slab",
    ),
    "tang_ming": CulturalRoofMasonrySpec(
        theme_id="tang_ming",
        cities=("changan",),
        roof_pitch_deg=(26.0, 34.0),
        ridge_sag_m=0.08,
        roof_hex="#4b5259",
        wall_primary_hex="#f0ebe0",
        stone_trim_hex="#9e3329",
        street_paving="rammed_earth_and_grey_brick",
    ),
    "mesoamerican": CulturalRoofMasonrySpec(
        theme_id="mesoamerican",
        cities=("tenochtitlan",),
        roof_pitch_deg=(0.0, 48.0),
        ridge_sag_m=0.0,
        roof_hex="#f5f1e6",
        wall_primary_hex="#f5f1e6",
        stone_trim_hex="#7e3931",
        street_paving="stucco_causeway_and_canal",
    ),
    "georgian_british": CulturalRoofMasonrySpec(
        theme_id="georgian_british",
        cities=("london",),
        roof_pitch_deg=(32.0, 42.0),
        ridge_sag_m=0.045,
        roof_hex="#5d6670",
        wall_primary_hex="#a4573e",
        stone_trim_hex="#eae6dd",
        street_paving="rounded_river_cobble",
    ),
    "victorian_industrial": CulturalRoofMasonrySpec(
        theme_id="victorian_industrial",
        cities=("paris", "new-york"),
        roof_pitch_deg=(35.0, 68.0),
        ridge_sag_m=0.02,
        roof_hex="#58636e",
        wall_primary_hex="#ebe2ce",
        stone_trim_hex="#8d4536",
        street_paving="pave_du_roi_and_belgian_block",
    ),
}


def export_summary_json() -> str:
    payload = {
        "bones_count": 23,
        "animation_clips": ["Walk", "Idle", "Sit", "Cheer", "Talk"],
        "character_bodies": {k: asdict(v) for k, v in CHARACTER_BODIES.items()},
        "cultural_themes": {k: asdict(v) for k, v in CULTURAL_ARCHITECTURAL_SPECS.items()},
    }
    return json.dumps(payload, indent=2)


if __name__ == "__main__":
    print(export_summary_json())
