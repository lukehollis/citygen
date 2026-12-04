// Bespoke sculpted historical costumes and handheld props for staged events and
// living Forum vignettes (13 March 44 BC, Ides of March, Great Fire, Triumphs, etc.).
//
// Built with the exact `GearSculptor` + `BoneGeometryBuilder` vocabulary from
// `src/scene/armory/gearKit.ts`, mounted in canonical rig bone spaces (`neck`, `chest`,
// `handR`, `handL`), sharing `rig.characterMaterial` so every garment and prop has
// authentic Tiny Glade gouache brushwork, edge polish, and grounded shadow casting.
import * as THREE from "three";
import {
  finishGeometry,
  GearSculptor,
  MAT_BRONZE,
  MAT_LEATHER,
  MAT_METAL,
  MAT_ORGANIC,
  MAT_TEXTILE,
  MAT_WOOD_Z,
  PAL,
  shaftProfile,
  torsoPoint,
  type V3,
} from "@/scene/armory/gearKit";
import {
  BoneGeometryBuilder,
  HEAD_CENTER_Y,
  type RomanCarryMain,
  type RomanCharacterActor,
} from "@/scene/romanCharacterRig";
import type { BespokeCostumeId } from "./historicalEvents";

interface CostumePieceGeos {
  neck?: THREE.BufferGeometry;
  chest?: THREE.BufferGeometry;
  skirtFront?: THREE.BufferGeometry;
  skirtBack?: THREE.BufferGeometry;
  handR?: THREE.BufferGeometry;
  handL?: THREE.BufferGeometry;
  /** Carry posture to request on `setWornGear` so hands hold the prop naturally */
  carryMain?: RomanCarryMain;
  /** Hide default civilian head/hand prop while wearing this costume */
  hideCivilianProp?: boolean;
  /** Bare-crowned head swap when wearing tall/close headwear */
  bareHead?: boolean;
}

interface MountedCostume {
  id: BespokeCostumeId;
  meshes: THREE.Mesh[];
  /** Optional flickering flame tip mesh on torches */
  flameMesh?: THREE.Mesh;
}

// ============================================================================
// SCULPTED HEADWEAR (NECK BONE SPACE — clear of r=0.138 head cylinder)
// ============================================================================

/** Sculpted golden laurel wreath (`corona aurea`) proud of the hair with gleaming leaves & occiput ribbons. */
function buildLaurelWreathGeo(): THREE.BufferGeometry {
  const b = new BoneGeometryBuilder(1.171);
  const g = new GearSculptor(b, 4401);
  const cy = HEAD_CENTER_Y + 0.068;
  const rBand = 0.162;

  // Inner gilded wire circlet standing cleanly outside the hair contour
  const bandPts: V3[] = [];
  for (let i = 0; i <= 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    const dip = Math.cos(a) * -0.01;
    bandPts.push([Math.sin(a) * rBand, cy + dip, Math.cos(a) * rBand]);
  }
  g.cord(bandPts, 0.011, {
    color: PAL.giltBright,
    materialType: MAT_BRONZE,
    bevelBoost: 1.6,
    segs: 18,
    sides: 5,
  });

  // 18 paired overlapping sculpted golden laurel leaves sweeping boldly toward the brow
  for (const side of [-1, 1]) {
    for (let k = 0; k < 9; k++) {
      const t = k / 8;
      const a = side * (Math.PI * 0.88 - t * Math.PI * 0.78);
      const dip = Math.cos(a) * -0.01;
      const lx = Math.sin(a) * (rBand + 0.014);
      const lz = Math.cos(a) * (rBand + 0.014);
      const ly = cy + dip + (k % 2 === 0 ? 0.02 : -0.008);
      const leafCol = g.tone(k % 2 === 0 ? PAL.giltBright : PAL.gilt, 0.035);
      g.blob([lx, ly, lz], [0.019, 0.032, 0.013], {
        color: leafCol,
        materialType: MAT_BRONZE,
        bevelBoost: 1.6,
        segs: 6,
      });
    }
  }

  // Silk tie knot & twin hanging ribbons at back of neck
  g.blob([0, cy - 0.005, -(rBand + 0.008)], [0.02, 0.016, 0.014], {
    color: PAL.tyrian,
    materialType: MAT_TEXTILE,
    segs: 6,
  });
  for (const s of [-1, 1]) {
    g.cord(
      [
        [s * 0.01, cy - 0.01, -(rBand + 0.01)],
        [s * 0.032, cy - 0.065, -(rBand + 0.018)],
        [s * 0.044, cy - 0.135, -(rBand + 0.012)],
      ],
      0.007,
      { color: PAL.tyrian, materialType: MAT_TEXTILE, segs: 6, sides: 4 }
    );
  }
  return finishGeometry(b, "Costume_LaurelWreath");
}

/** Vestal Virgin's ivory-white `suffibulum` veil & braided wool `infula` headband. */
function buildVestalVeilGeo(): THREE.BufferGeometry {
  const b = new BoneGeometryBuilder(1.171);
  const g = new GearSculptor(b, 4402);
  const cy = HEAD_CENTER_Y;

  // Flowing curved linen veil covering crown, sides, and nape (open over the face!)
  g.patch(
    14,
    10,
    (u, v, out) => {
      // u sweeps around the back/sides from right cheek (+0.34*PI) through back (PI) to left cheek (+1.66*PI)
      const angle = 0.34 * Math.PI + u * (1.32 * Math.PI);
      // v runs from crown top (0) down to shoulders (1)
      const crownT = Math.min(1, v * 2.1);
      const y = cy + 0.155 - v * 0.34;
      const rBase = v < 0.35 ? 0.04 + Math.sin(crownT * Math.PI * 0.5) * 0.125 : 0.165 + (v - 0.35) * 0.055;
      const fold = Math.sin(u * Math.PI * 6) * 0.006 * v;
      out.set(Math.sin(angle) * (rBase + fold), y, Math.cos(angle) * (rBase + fold));
    },
    {
      color: PAL.boneBright,
      innerColor: PAL.linenShade,
      materialType: MAT_TEXTILE,
      thickness: 0.012,
    }
  );

  // Braided wool `infula` brow fillet across forehead
  const filletPts: V3[] = [];
  for (let i = 0; i <= 12; i++) {
    const a = -0.45 * Math.PI + (i / 12) * 0.9 * Math.PI;
    filletPts.push([Math.sin(a) * 0.156, cy + 0.068, Math.cos(a) * 0.156]);
  }
  g.cord(filletPts, 0.013, {
    color: PAL.bone,
    materialType: MAT_TEXTILE,
    segs: 14,
    sides: 5,
  });
  // Thin madder wool sacred band twisting alongside the fillet
  const crimsonPts: V3[] = filletPts.map((p, i) => [p[0] * 1.02, p[1] + 0.014 + Math.sin(i) * 0.004, p[2] * 1.02]);
  g.cord(crimsonPts, 0.006, {
    color: PAL.madder,
    materialType: MAT_TEXTILE,
    segs: 12,
    sides: 4,
  });

  // Small bronze brooch pin below chin
  g.rivet([0, cy - 0.125, 0.138], [0, 0, 1], 0.016, {
    color: PAL.gilt,
    materialType: MAT_BRONZE,
  });
  return finishGeometry(b, "Costume_VestalVeil");
}

/** Etruscan-Roman Haruspex pointed ritual cap (`apex` / felt pileus with bronze spike). */
function buildHaruspexCapGeo(): THREE.BufferGeometry {
  const b = new BoneGeometryBuilder(1.171);
  const g = new GearSculptor(b, 4403);
  const y0 = HEAD_CENTER_Y + 0.05;

  // Conical felt ritual cap clear of skull crown
  const pts: [number, number][] = [
    [0.154, y0],
    [0.158, y0 + 0.04],
    [0.132, y0 + 0.11],
    [0.088, y0 + 0.18],
    [0.036, y0 + 0.24],
    [0.016, y0 + 0.265],
    [0, y0 + 0.27],
  ];
  g.lathe(pts, 12, { color: PAL.saffron, materialType: MAT_TEXTILE });
  // Embroidered crimson brow trim ring
  g.ring([0, y0 + 0.012, 0], [0, 1, 0], 0.155, 0.012, {
    color: PAL.madder,
    materialType: MAT_TEXTILE,
    segs: 14,
    sides: 5,
  });
  // Bronze apex finial disc & short rod
  g.lathe(
    [
      [0.032, y0 + 0.255],
      [0.026, y0 + 0.275],
      [0.008, y0 + 0.285],
      [0.006, y0 + 0.345],
      [0, y0 + 0.355],
    ],
    8,
    { color: PAL.bronzeBright, materialType: MAT_BRONZE, bevelBoost: 1.4 }
  );
  return finishGeometry(b, "Costume_HaruspexCap");
}

/** Gilded imperial / Carolingian crown circlet. */
function buildImperialCrownGeo(): THREE.BufferGeometry {
  const b = new BoneGeometryBuilder(1.171);
  const g = new GearSculptor(b, 4404);
  const y0 = HEAD_CENTER_Y + 0.055;

  g.patch(
    16,
    3,
    (u, v, out) => {
      const a = u * Math.PI * 2;
      const r = 0.155 + v * 0.006;
      const crest = Math.max(0, Math.cos(a * 4)) * 0.028 * v;
      out.set(Math.sin(a) * r, y0 + v * 0.068 + crest, Math.cos(a) * r);
    },
    {
      color: PAL.gilt,
      innerColor: PAL.bronzeDark,
      materialType: MAT_BRONZE,
      closeU: true,
      thickness: 0.01,
      edgeBevel: 0.9,
    }
  );
  for (let k = 0; k < 4; k++) {
    const a = (k * Math.PI) / 2;
    g.rivet(
      [Math.sin(a) * 0.163, y0 + 0.038, Math.cos(a) * 0.163],
      [Math.sin(a), 0, Math.cos(a)],
      0.014,
      { color: k % 2 === 0 ? PAL.madderBright : PAL.woadBright, materialType: MAT_METAL }
    );
  }
  return finishGeometry(b, "Costume_ImperialCrown");
}

// ============================================================================
// SCULPTED GARMENTS (CHEST BONE SPACE — conformal to `torsoPoint`, +16..24 mm)
// ============================================================================

/**
 * Conformal Roman toga/mantle sweeping diagonally from the left shoulder (+X, high)
 * across the front chest to the right waist (-X, low) and wrapping around the back.
 */
function buildTogaDrapeGeo(
  bodyColor: string,
  borderColor: string,
  broochColor: string,
  seed: number
): THREE.BufferGeometry {
  const b = new BoneGeometryBuilder(0.766);
  const g = new GearSculptor(b, seed);
  const tmp = new THREE.Vector3();

  // Sweeping diagonal front/back sinus fold around torso contour
  g.patch(
    16,
    7,
    (u, v, out) => {
      // s wraps around torso from right side (-0.25) across front (0) to left shoulder (0.25) to back (0.58)
      const s = ((u * 0.92 - 0.22) % 1 + 1) % 1;
      // Diagonal top edge rises sharply over left shoulder (s ≈ 0.25), dips across right side (s ≈ 0.78)
      const leftLift = Math.exp(-Math.pow((s - 0.25) * 4.2, 2)) * 0.21;
      const yTop = 0.20 + leftLift;
      const yBot = -0.02 + leftLift * 0.28;
      const y = yBot + (yTop - yBot) * v;
      const pleat = Math.sin(v * Math.PI * 3.0 + u * 5.0) * 0.0055;
      const offset = 0.024 + pleat + (1 - v) * 0.008;
      torsoPoint(s, Math.max(-0.02, Math.min(0.39, y)), offset, tmp);
      out.copy(tmp);
    },
    {
      color: bodyColor,
      innerColor: bodyColor,
      materialType: MAT_TEXTILE,
      thickness: 0.012,
      paint: (_u, v) => {
        // Rich broad clavus/picta border along the upper diagonal rim
        if (v > 0.74) return new THREE.Color(borderColor);
        return null;
      },
    }
  );

  // Left-shoulder capelet cap & hammered fibula clasp
  g.patch(
    8,
    5,
    (u, v, out) => {
      const s = 0.14 + u * 0.24;
      const y = 0.27 + v * 0.125;
      torsoPoint(s, Math.min(0.395, y), 0.026 + (1 - v) * 0.006, tmp);
      out.copy(tmp);
    },
    {
      color: bodyColor,
      innerColor: bodyColor,
      materialType: MAT_TEXTILE,
      thickness: 0.011,
      paint: (_u, v) => (v < 0.28 ? new THREE.Color(borderColor) : null),
    }
  );

  // Fibula clasp pinning the drape on the left collarbone
  torsoPoint(0.16, 0.345, 0.036, tmp);
  g.rivet([tmp.x, tmp.y, tmp.z], [0.35, 0.25, 0.9], 0.022, {
    color: broochColor,
    materialType: MAT_BRONZE,
    bevelBoost: 1.5,
  });

  return finishGeometry(b, `Costume_Toga_${seed}`);
}

/** Baker's warm flour-dusted linen apron & tucked neck kerchief. */
function buildBakerApronGeo(): THREE.BufferGeometry {
  const b = new BoneGeometryBuilder(0.766);
  const g = new GearSculptor(b, 4410);
  const tmp = new THREE.Vector3();

  // Front bib apron following torso contour
  g.patch(
    10,
    6,
    (u, v, out) => {
      const s = ((-0.13 + u * 0.26) % 1 + 1) % 1;
      const y = -0.02 + v * 0.34;
      torsoPoint(s, Math.max(-0.02, y), 0.02 + Math.sin(u * Math.PI) * 0.006, tmp);
      out.copy(tmp);
    },
    {
      color: PAL.boneBright,
      innerColor: PAL.linenShade,
      materialType: MAT_TEXTILE,
      thickness: 0.01,
    }
  );
  // Waist tie ribbon
  const tiePts: V3[] = [];
  for (let i = 0; i <= 14; i++) {
    const s = i / 14;
    torsoPoint(s, 0.02, 0.024, tmp);
    tiePts.push([tmp.x, tmp.y, tmp.z]);
  }
  g.cord(tiePts, 0.011, { color: PAL.madder, materialType: MAT_TEXTILE, segs: 16, sides: 4 });
  return finishGeometry(b, "Costume_BakerApron");
}

// ============================================================================
// SCULPTED HANDHELD PROPS (HANDR / HANDL SPACE — grip along +Z through fist)
// ============================================================================

/** Articulated pleated skirt wrap mounted on `bones.skirtFront` or `bones.skirtBack` (16 mm outside native skirt). */
function buildSkirtWrapGeo(
  dirSign: 1 | -1,
  color: string,
  bottomColor: string,
  panelH: number,
  flare: number,
  seed: number
): THREE.BufferGeometry {
  const b = new BoneGeometryBuilder(0.708);
  b.addCurvedSkirtPanel(dirSign, 0.198, flare, panelH, 7, {
    color,
    bottomColor,
    materialType: MAT_TEXTILE,
    topCreaseAO: 0.45,
    bottomHemMud: 0.14,
    zFront: 0.048,
    wrapBackDepth: 0.068,
    thickness: 0.014,
  });
  return finishGeometry(b, `Costume_Skirt_${seed}_${dirSign > 0 ? "F" : "B"}`);
}

/** Authentic Roman Lictor's `fasces`: 7 bound birch rods & protruding iron axe head carried UPRIGHT over the shoulder. */
function buildFascesGeo(): THREE.BufferGeometry {
  const b = new BoneGeometryBuilder(0.696);
  const g = new GearSculptor(b, 4420);

  // Axis rises cleanly upward (+Y) and gently forward (+Z) so lictors carry the fasces proudly upright!
  const axisAt = (s: number, ox: number, oz: number): V3 => [
    ox,
    s * 0.94 - oz * 0.34,
    s * 0.34 + oz * 0.94 + 0.02,
  ];

  // 7 clustered hand-turned birch rods along upright axis (-0.28 below fist up to +1.08 above shoulder)
  const offsets: [number, number][] = [
    [0, 0],
    [0.022, 0],
    [-0.022, 0],
    [0.011, 0.019],
    [-0.011, 0.019],
    [0.011, -0.019],
    [-0.011, -0.019],
  ];
  offsets.forEach(([ox, oz], idx) => {
    const rodCol = g.tone(idx % 2 === 0 ? PAL.ash : PAL.oak, 0.04);
    g.rod(axisAt(-0.28, ox, oz), axisAt(1.06 + (idx % 3) * 0.012, ox, oz), 0.0115, 0.011, {
      color: rodCol,
      materialType: MAT_WOOD_Z,
      sides: 6,
    });
  });

  // 6 crimson leather binding rings along the upright bundle
  for (const sPos of [-0.18, 0.06, 0.3, 0.54, 0.78, 0.98]) {
    g.ring(axisAt(sPos, 0, 0), [0, 0.94, 0.34], 0.036, 0.009, {
      color: g.tone(PAL.madder, 0.03),
      materialType: MAT_LEATHER,
      segs: 10,
      sides: 4,
    });
  }

  // Protruding Roman iron `securis` axe blade emerging cleanly forward from upper bundle (s = 0.72)
  g.blade({
    segs: 8,
    section: "backed",
    color: PAL.ironBright,
    materialType: MAT_METAL,
    edgeBevel: 0.95,
    frame: (t) => ({
      c: axisAt(0.72, 0, 0.036 + t * 0.165),
      w: [0, 0.94, 0.34],
      th: [1, 0, 0],
    }),
    halfWidth: (t) => 0.04 + Math.pow(Math.max(0, t), 1.25) * 0.082,
    halfThick: (t) => 0.014 * (1 - t * 0.65),
  });
  // Brass axe-socket collar
  g.box(0.058, 0.095, 0.05, 0.008, {
    color: PAL.brassBright,
    materialType: MAT_BRONZE,
    pos: axisAt(0.72, 0, 0.03),
    rot: [0.35, 0, 0],
  });

  return finishGeometry(b, "Costume_Fasces");
}

/** Rolled ivory parchment `volumen` scroll with turned wood rollers and crimson ribbon. */
function buildVolumenScrollGeo(unrolled = false): THREE.BufferGeometry {
  const b = new BoneGeometryBuilder(0.696);
  const g = new GearSculptor(b, unrolled ? 4422 : 4421);

  if (!unrolled) {
    // Tightly rolled parchment tube held vertically across fist
    g.rod([0, -0.13, 0.02], [0, 0.13, 0.02], 0.022, 0.022, {
      color: PAL.boneBright,
      materialType: MAT_TEXTILE,
      sides: 10,
    });
    // Turned wood end knobs (`umbilici`)
    for (const yEnd of [-0.145, 0.145]) {
      g.blob([0, yEnd, 0.02], [0.013, 0.016, 0.013], {
        color: PAL.walnut,
        materialType: MAT_ORGANIC,
        segs: 7,
      });
    }
    // Red silk tie band around middle
    g.ring([0, 0, 0.02], [0, 1, 0], 0.024, 0.005, {
      color: PAL.madder,
      materialType: MAT_TEXTILE,
      segs: 10,
      sides: 4,
    });
  } else {
    // Orator's partially unrolled scroll with twin rollers & curved parchment leaf
    for (const zR of [-0.02, 0.18]) {
      g.rod([0, -0.14, zR], [0, 0.14, zR], 0.018, 0.018, {
        color: PAL.bone,
        materialType: MAT_TEXTILE,
        sides: 8,
      });
      for (const yEnd of [-0.155, 0.155]) {
        g.blob([0, yEnd, zR], [0.011, 0.015, 0.011], {
          color: PAL.walnut,
          materialType: MAT_ORGANIC,
          segs: 6,
        });
      }
    }
    g.patch(
      6,
      5,
      (u, v, out) => {
        const z = -0.01 + u * 0.18;
        const y = -0.125 + v * 0.25;
        const bow = Math.sin(u * Math.PI) * 0.024;
        out.set(bow, y, z);
      },
      {
        color: PAL.boneBright,
        innerColor: PAL.bone,
        materialType: MAT_TEXTILE,
        thickness: 0.005,
      }
    );
  }
  return finishGeometry(b, unrolled ? "Costume_OpenScroll" : "Costume_Scroll");
}

/** Hinged Roman wooden `tabula` wax writing tablet. */
function buildWaxTabletGeo(): THREE.BufferGeometry {
  const b = new BoneGeometryBuilder(0.696);
  const g = new GearSculptor(b, 4423);
  // Walnut outer frame
  g.box(0.022, 0.22, 0.16, 0.005, {
    color: PAL.oak,
    materialType: MAT_ORGANIC,
    pos: [0.02, 0.02, 0.07],
  });
  // Recessed dark beeswax writing face
  g.slab(0.025, 0.175, 0.12, {
    color: "#3d3328",
    materialType: MAT_LEATHER,
    pos: [0.02, 0.02, 0.07],
  });
  // Brass hinge rings along spine
  for (const yH of [-0.06, 0.09]) {
    g.ring([0.02, yH, -0.01], [0, 1, 0], 0.012, 0.004, {
      color: PAL.brass,
      materialType: MAT_BRONZE,
      segs: 8,
      sides: 4,
    });
  }
  return finishGeometry(b, "Costume_WaxTablet");
}

/** Gilded bronze offering `patera` libation bowl for Vestal Virgins. */
function buildPateraBowlGeo(): THREE.BufferGeometry {
  const b = new BoneGeometryBuilder(0.696);
  const g = new GearSculptor(b, 4424);
  const pts: [number, number][] = [
    [0, 0.018],
    [0.028, 0.016],
    [0.036, 0.0],
    [0.088, 0.008],
    [0.118, 0.038],
    [0.124, 0.044],
    [0.112, 0.044],
    [0.085, 0.018],
    [0.034, 0.012],
    [0, 0.026],
  ];
  g.lathe(pts, 14, {
    color: PAL.gilt,
    materialType: MAT_BRONZE,
    bevelBoost: 1.4,
    pos: [0, 0.01, 0.12],
  });
  return finishGeometry(b, "Costume_Patera");
}

/** Haruspex / Augur curved spiral bronze `lituus` staff. */
function buildLituusStaffGeo(): THREE.BufferGeometry {
  const b = new BoneGeometryBuilder(0.696);
  const g = new GearSculptor(b, 4425);
  // Hand-turned ash wood staff along Z (-0.36 to +0.86)
  g.lathe(shaftProfile(-0.36, 0.86, 0.016, 4425, 10, 0.08), 8, {
    color: PAL.oak,
    materialType: MAT_WOOD_Z,
    rot: [Math.PI / 2, 0, 0],
  });
  // Iconic spiral bronze crook at the top (+Z end)
  const spiral: V3[] = [];
  for (let i = 0; i <= 14; i++) {
    const t = i / 14;
    const a = t * Math.PI * 1.95;
    const rad = 0.085 * (1 - t * 0.58);
    spiral.push([0, Math.sin(a) * rad + 0.085 - rad, 0.86 + Math.cos(a - Math.PI * 0.5) * rad + rad * 0.2]);
  }
  g.cord(spiral, (t) => 0.015 * (1 - t * 0.45), {
    color: PAL.bronzeBright,
    materialType: MAT_BRONZE,
    bevelBoost: 1.4,
    segs: 18,
    sides: 6,
  });
  return finishGeometry(b, "Costume_Lituus");
}

/** Aurelia's woven osier basket brimming with warm crusty Roman `panis quadratus` bread loaves! */
function buildBreadBasketGeo(): THREE.BufferGeometry {
  const b = new BoneGeometryBuilder(0.696);
  const g = new GearSculptor(b, 4426);
  // Flared braided wicker basket carried visibly forward on left arm/hand
  const pts: [number, number][] = [
    [0, -0.05],
    [0.125, -0.048],
    [0.175, 0.045],
    [0.205, 0.125],
    [0.212, 0.136],
    [0.19, 0.136],
    [0.158, 0.045],
    [0.11, -0.03],
    [0, -0.032],
  ];
  g.lathe(pts, 14, {
    color: PAL.hemp,
    materialType: MAT_ORGANIC,
    pos: [0.09, 0.05, 0.19],
  });
  // Braided basket rim
  g.ring([0.09, 0.18, 0.19], [0, 1, 0], 0.202, 0.015, {
    color: PAL.ashBright,
    materialType: MAT_ORGANIC,
    segs: 14,
    sides: 5,
  });
  // 4 plump golden-crust round bread loaves heaped visibly above the basket rim
  const loaves: [V3, V3, string][] = [
    [[0.03, 0.18, 0.16], [0.078, 0.055, 0.078], "#c98740"],
    [[0.15, 0.185, 0.18], [0.074, 0.052, 0.074], "#b87433"],
    [[0.09, 0.20, 0.24], [0.072, 0.05, 0.072], "#d49852"],
    [[0.09, 0.23, 0.18], [0.066, 0.048, 0.066], "#cc8d47"],
  ];
  for (const [pos, rad, hex] of loaves) {
    g.blob(pos, rad, { color: hex, materialType: MAT_ORGANIC, segs: 8 });
  }
  return finishGeometry(b, "Costume_BreadBasket");
}

/** Pitch-soaked wooden torch with forged iron basket cage for vigiles & night scenes. */
function buildTorchShaftGeo(): THREE.BufferGeometry {
  const b = new BoneGeometryBuilder(0.696);
  const g = new GearSculptor(b, 4427);
  // Turned grip shaft along +Z (-0.16 to +0.52)
  g.lathe(shaftProfile(-0.16, 0.52, 0.018, 4427, 8, 0.08), 8, {
    color: PAL.oakDark,
    materialType: MAT_WOOD_Z,
    rot: [Math.PI / 2, 0, 0],
  });
  // Iron fire-basket collar & 4 cage bars
  g.ring([0, 0, 0.48], [0, 0, 1], 0.036, 0.008, {
    color: PAL.ironDark,
    materialType: MAT_METAL,
    segs: 10,
    sides: 4,
  });
  g.ring([0, 0, 0.62], [0, 0, 1], 0.054, 0.008, {
    color: PAL.ironDark,
    materialType: MAT_METAL,
    segs: 10,
    sides: 4,
  });
  for (let k = 0; k < 4; k++) {
    const a = (k * Math.PI) / 2;
    g.rod(
      [Math.cos(a) * 0.036, Math.sin(a) * 0.036, 0.48],
      [Math.cos(a) * 0.054, Math.sin(a) * 0.054, 0.62],
      0.005,
      0.005,
      { color: PAL.iron, materialType: MAT_METAL, sides: 5 }
    );
  }
  // Charred pitch tow core inside basket
  g.blob([0, 0, 0.56], [0.036, 0.036, 0.052], {
    color: PAL.blackened,
    materialType: MAT_ORGANIC,
    segs: 7,
  });
  return finishGeometry(b, "Costume_Torch");
}

/** Medieval commune heraldic gonfalon banner staff (for AD 800 & AD 1347). */
function buildHeraldStaffGeo(): THREE.BufferGeometry {
  const b = new BoneGeometryBuilder(0.696);
  const g = new GearSculptor(b, 4428);
  g.lathe(shaftProfile(-0.38, 1.15, 0.016, 4428, 10, 0.06), 8, {
    color: PAL.oak,
    materialType: MAT_WOOD_Z,
    rot: [Math.PI / 2, 0, 0],
  });
  // Crossbar & gilt spear finial
  g.rod([-0.18, 0, 1.02], [0.18, 0, 1.02], 0.011, 0.011, {
    color: PAL.brass,
    materialType: MAT_BRONZE,
    sides: 6,
  });
  g.blob([0, 0, 1.18], [0.022, 0.022, 0.055], {
    color: PAL.giltBright,
    materialType: MAT_BRONZE,
    segs: 6,
  });
  // Hanging crimson & gold silk swallowtail pennant
  g.patch(
    6,
    6,
    (u, v, out) => {
      const x = -0.15 + u * 0.30;
      const z = 1.01 - v * 0.38;
      const wave = Math.sin(v * Math.PI * 1.4 + u * 2.2) * 0.022 * v;
      out.set(x, wave, z);
    },
    {
      color: PAL.madder,
      innerColor: PAL.madderDark,
      materialType: MAT_TEXTILE,
      thickness: 0.008,
      paint: (u, v) => (v < 0.16 || Math.abs(u - 0.5) < 0.09 ? new THREE.Color(PAL.gilt) : null),
    }
  );
  return finishGeometry(b, "Costume_HeraldStaff");
}

// ============================================================================
// COSTUME MANAGER (shared cached geometries + clean bone mount/dispose)
// ============================================================================

export class EventCostumeManager {
  private readonly cache = new Map<BespokeCostumeId, CostumePieceGeos>();
  private readonly mounted = new WeakMap<RomanCharacterActor, MountedCostume>();
  private readonly torchFlameGeo: THREE.BufferGeometry;
  private readonly torchFlameMat: THREE.MeshBasicMaterial;
  private readonly activeFlames: THREE.Mesh[] = [];

  constructor(private readonly material: THREE.MeshStandardMaterial) {
    // Soft faceted painterly teardrop flame for handheld torches (NormalBlending — never white blowout!)
    const cone = new THREE.ConeGeometry(0.052, 0.18, 6);
    cone.rotateX(Math.PI / 2);
    cone.translate(0, 0, 0.69);
    this.torchFlameGeo = cone;
    this.torchFlameMat = new THREE.MeshBasicMaterial({
      color: "#f2a63b",
      transparent: true,
      opacity: 0.92,
    });
  }

  private getPieces(id: BespokeCostumeId): CostumePieceGeos {
    const cached = this.cache.get(id);
    if (cached) return cached;

    let pieces: CostumePieceGeos;
    switch (id) {
      case "caesar_toga_picta":
        pieces = {
          neck: buildLaurelWreathGeo(),
          chest: buildTogaDrapeGeo(PAL.tyrian, PAL.giltBright, PAL.giltBright, 4431),
          skirtFront: buildSkirtWrapGeo(1, PAL.tyrian, PAL.tyrianDark, 0.34, 1.15, 4431),
          skirtBack: buildSkirtWrapGeo(-1, PAL.tyrian, PAL.tyrianDark, 0.34, 1.15, 4431),
          handR: buildVolumenScrollGeo(false),
          carryMain: "blade",
          hideCivilianProp: true,
        };
        break;
      case "emperor_purple":
        pieces = {
          neck: buildImperialCrownGeo(),
          chest: buildTogaDrapeGeo(PAL.tyrian, PAL.giltBright, PAL.giltBright, 4432),
          skirtFront: buildSkirtWrapGeo(1, PAL.tyrian, PAL.tyrianDark, 0.34, 1.15, 4432),
          skirtBack: buildSkirtWrapGeo(-1, PAL.tyrian, PAL.tyrianDark, 0.34, 1.15, 4432),
          handR: buildVolumenScrollGeo(false),
          carryMain: "blade",
          hideCivilianProp: true,
        };
        break;
      case "senator_praetexta":
        pieces = {
          chest: buildTogaDrapeGeo(PAL.boneBright, PAL.tyrian, PAL.bronze, 4433),
          hideCivilianProp: true,
        };
        break;
      case "lictor_fasces":
        pieces = {
          chest: buildTogaDrapeGeo(PAL.madder, PAL.bronze, PAL.gilt, 4434),
          handR: buildFascesGeo(),
          carryMain: null,
          hideCivilianProp: true,
        };
        break;
      case "vestal_virgin":
        pieces = {
          neck: buildVestalVeilGeo(),
          chest: buildTogaDrapeGeo(PAL.boneBright, PAL.linen, PAL.gilt, 4435),
          skirtFront: buildSkirtWrapGeo(1, PAL.boneBright, PAL.linen, 0.48, 1.21, 4435),
          skirtBack: buildSkirtWrapGeo(-1, PAL.boneBright, PAL.linen, 0.48, 1.21, 4435),
          handR: buildPateraBowlGeo(),
          hideCivilianProp: true,
          bareHead: true,
        };
        break;
      case "haruspex_priest":
        pieces = {
          neck: buildHaruspexCapGeo(),
          chest: buildTogaDrapeGeo(PAL.saffron, PAL.madder, PAL.bronzeBright, 4436),
          handR: buildLituusStaffGeo(),
          carryMain: "pole",
          hideCivilianProp: true,
          bareHead: true,
        };
        break;
      case "orator_scroll":
        pieces = {
          chest: buildTogaDrapeGeo(PAL.boneBright, PAL.tyrian, PAL.gilt, 4437),
          handR: buildVolumenScrollGeo(true),
          hideCivilianProp: true,
        };
        break;
      case "baker_bread_basket":
        pieces = {
          chest: buildBakerApronGeo(),
          handL: buildBreadBasketGeo(),
          hideCivilianProp: true,
        };
        break;
      case "citizen_tablet":
        pieces = {
          handL: buildWaxTabletGeo(),
          hideCivilianProp: true,
        };
        break;
      case "torchbearer_vigil":
        pieces = {
          handR: buildTorchShaftGeo(),
          carryMain: "pole",
          hideCivilianProp: true,
        };
        break;
      case "medieval_herald":
        pieces = {
          chest: buildTogaDrapeGeo(PAL.madder, PAL.gilt, PAL.giltBright, 4438),
          handR: buildHeraldStaffGeo(),
          carryMain: "pole",
          hideCivilianProp: true,
        };
        break;
    }

    this.cache.set(id, pieces);
    return pieces;
  }

  applyCostume(actor: RomanCharacterActor, id: BespokeCostumeId | null): void {
    const prev = this.mounted.get(actor);
    if (prev?.id === id) return;

    if (prev) {
      for (const m of prev.meshes) m.parent?.remove(m);
      if (prev.flameMesh) {
        prev.flameMesh.parent?.remove(prev.flameMesh);
        const idx = this.activeFlames.indexOf(prev.flameMesh);
        if (idx >= 0) this.activeFlames.splice(idx, 1);
      }
      this.mounted.delete(actor);
    }
    if (!id) return;

    const pieces = this.getPieces(id);
    const meshes: THREE.Mesh[] = [];
    const mount = (parent: THREE.Group, geo: THREE.BufferGeometry | undefined, slot: string) => {
      if (!geo) return;
      const m = new THREE.Mesh(geo, this.material);
      m.name = `EventCostume_${id}_${slot}`;
      m.castShadow = true;
      m.receiveShadow = true;
      parent.add(m);
      meshes.push(m);
    };

    mount(actor.bones.neck, pieces.neck, "neck");
    mount(actor.bones.chest, pieces.chest, "chest");
    mount(actor.bones.skirtFront, pieces.skirtFront, "skirtFront");
    mount(actor.bones.skirtBack, pieces.skirtBack, "skirtBack");
    mount(actor.bones.handR, pieces.handR, "handR");
    mount(actor.bones.handL, pieces.handL, "handL");

    let flameMesh: THREE.Mesh | undefined;
    if (id === "torchbearer_vigil") {
      flameMesh = new THREE.Mesh(this.torchFlameGeo, this.torchFlameMat);
      flameMesh.name = "EventCostume_TorchFlame";
      actor.bones.handR.add(flameMesh);
      this.activeFlames.push(flameMesh);
    }

    if (pieces.hideCivilianProp) {
      actor.setPropVisible(false);
    }
    actor.setWornGear({
      helmet: Boolean(pieces.bareHead),
      cuirass: false,
      belt: false,
      boots: false,
      carryMain: pieces.carryMain ?? null,
      carryOff: null,
    });

    this.mounted.set(actor, { id, meshes, flameMesh });
  }

  /** Animates subtle painterly flicker on handheld torches. */
  update(timeSec: number): void {
    for (let i = 0; i < this.activeFlames.length; i++) {
      const f = this.activeFlames[i];
      const pulse = 0.88 + 0.24 * Math.sin(timeSec * 11.5 + i * 2.1);
      f.scale.set(0.92 + 0.12 * Math.cos(timeSec * 9.3 + i), 0.92 + 0.12 * Math.sin(timeSec * 8.7 + i), pulse);
    }
  }

  /** Diagnostic helper for automated geometry/budget/NaN verification. */
  inspectAllCostumeGeometries(): { id: BespokeCostumeId; triangles: number; hasNaN: boolean }[] {
    const ids: BespokeCostumeId[] = [
      "caesar_toga_picta",
      "senator_praetexta",
      "lictor_fasces",
      "vestal_virgin",
      "haruspex_priest",
      "orator_scroll",
      "baker_bread_basket",
      "citizen_tablet",
      "torchbearer_vigil",
      "emperor_purple",
      "medieval_herald",
    ];
    return ids.map((id) => {
      const pieces = this.getPieces(id);
      let triangles = 0;
      let hasNaN = false;
      for (const geo of [pieces.neck, pieces.chest, pieces.skirtFront, pieces.skirtBack, pieces.handR, pieces.handL]) {
        if (!geo) continue;
        const pos = geo.getAttribute("position");
        const idx = geo.getIndex();
        triangles += Math.floor((idx ? idx.count : pos.count) / 3);
        const arr = pos.array as Float32Array;
        for (let i = 0; i < arr.length; i++) {
          if (!Number.isFinite(arr[i])) {
            hasNaN = true;
            break;
          }
        }
      }
      return { id, triangles, hasNaN };
    });
  }

  dispose(): void {
    for (const pieces of this.cache.values()) {
      pieces.neck?.dispose();
      pieces.chest?.dispose();
      pieces.skirtFront?.dispose();
      pieces.skirtBack?.dispose();
      pieces.handR?.dispose();
      pieces.handL?.dispose();
    }
    this.cache.clear();
    this.activeFlames.length = 0;
    this.torchFlameGeo.dispose();
    this.torchFlameMat.dispose();
  }
}
