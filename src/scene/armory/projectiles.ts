// What flies: the arrow, the thrown pilum and the cast net. Each points along +Z (the net spins flat).
import * as THREE from "three";
import { BoneGeometryBuilder } from "../romanCharacterRig";
import { finishGeometry, GearSculptor, lerp, MAT_HAIR, MAT_METAL, MAT_ORGANIC, MAT_WOOD_Z, PAL, shaftProfile, type V3 } from "./gearKit";
import { buildWeaponGeometry } from "./weapons";

export type ProjectileVisualKind = "arrow" | "pilum" | "net";

const HALF_PI = Math.PI / 2;

function buildArrow(g: GearSculptor): void {
  // a reed shaft footed with hardwood, a three-bladed iron head, three goose-feather flights bound with sinew
  g.lathe(shaftProfile(-0.36, 0.34, 0.0072, 3, 6, 0.03), 6, { color: PAL.ashBright, bottomColor: PAL.ash, materialType: MAT_WOOD_Z, rot: [HALF_PI, 0, 0], plumMask: 0.1 });
  g.lathe(
    [
      [0.0072, 0.33],
      [0.0095, 0.338],
      [0.0085, 0.352],
    ],
    6,
    { color: PAL.oakDark, materialType: MAT_WOOD_Z, rot: [HALF_PI, 0, 0], plumMask: 0.1 }
  );
  for (let k = 0; k < 3; k++) {
    const a = (k / 3) * Math.PI * 2;
    const w: V3 = [Math.cos(a), Math.sin(a), 0];
    const th: V3 = [-Math.sin(a), Math.cos(a), 0];
    g.blade({
      color: PAL.steel,
      materialType: MAT_METAL,
      segs: 6,
      section: "diamond",
      frame: (t) => ({ c: [w[0] * 0.006, w[1] * 0.006, 0.35 + 0.075 * t], w, th }),
      halfWidth: (t) => Math.max(0.0008, 0.0125 * Math.sin(Math.PI * Math.min(1, t * 0.9 + 0.2)) * (1 - t * 0.7)),
      halfThick: (t) => lerp(0.0032, 0.0008, t),
      plumMask: 0.1,
    });
    g.blade({
      color: PAL.bone,
      materialType: MAT_HAIR,
      segs: 6,
      section: "diamond",
      frame: (t) => ({ c: [w[0] * 0.017, w[1] * 0.017, -0.34 + 0.11 * t], w, th }),
      halfWidth: (t) => Math.max(0.001, 0.0135 * Math.sin(Math.PI * Math.min(1, t * 0.85 + 0.1))),
      halfThick: () => 0.0014,
      plumMask: 0.1,
      edgeBevel: 0.1,
    });
  }
  for (const z of [-0.345, -0.228]) {
    g.lathe(
      [
        [0.0075, z],
        [0.0092, z + 0.004],
        [0.0075, z + 0.012],
      ],
      6,
      { color: PAL.madder, materialType: MAT_ORGANIC, rot: [HALF_PI, 0, 0], plumMask: 0.1 }
    );
  }
}

function buildCastNet(g: GearSculptor): void {
  // the net opened in the air: a wheel of knotted hemp, its rim weighted with lead, turning as it falls
  const R = 0.66;
  const rings = [0.16, 0.32, 0.48, R];
  for (const r of rings) {
    const pts: V3[] = [];
    for (let i = 0; i <= 26; i++) {
      const a = (i / 24) * Math.PI * 2;
      pts.push([Math.cos(a) * r, (R - r) * 0.16 + 0.012 * Math.sin(a * 5 + r * 9), Math.sin(a) * r]);
    }
    g.cord(pts, r === R ? 0.0105 : 0.0068, { color: g.tone(r === R ? PAL.hempDark : PAL.hemp, 0.04), materialType: MAT_ORGANIC, segs: 48, sides: 5, plumMask: 0.2 });
  }
  const spokes = 16;
  for (let k = 0; k < spokes; k++) {
    const a = (k / spokes) * Math.PI * 2;
    const pts: V3[] = [];
    for (let i = 0; i <= 5; i++) {
      const r = (R * i) / 5;
      // each cord zigzags from knot to knot
      const da = (i % 2 ? 1 : -1) * (Math.PI / spokes) * 0.5;
      pts.push([Math.cos(a + da) * r, (R - r) * 0.16, Math.sin(a + da) * r]);
    }
    g.cord(pts, 0.0058, { color: g.tone(PAL.hemp, 0.05), materialType: MAT_ORGANIC, segs: 12, sides: 4, plumMask: 0.2 });
    g.lathe(
      [
        [0, -0.022],
        [0.014, -0.016],
        [0.017, -0.004],
        [0.01, 0.01],
        [0, 0.012],
      ],
      6,
      { color: g.tone(PAL.lead, 0.04), topColor: PAL.ironBright, materialType: MAT_METAL, pos: [Math.cos(a) * (R + 0.012), -0.014, Math.sin(a) * (R + 0.012)], plumMask: 0.3 }
    );
  }
}

export function buildProjectileGeometry(kind: ProjectileVisualKind): THREE.BufferGeometry {
  if (kind === "pilum") return buildWeaponGeometry("pilum");
  const b = new BoneGeometryBuilder(1.0);
  const g = new GearSculptor(b, kind.length + 71);
  if (kind === "arrow") buildArrow(g);
  else buildCastNet(g);
  return finishGeometry(b, `Projectile_${kind}`);
}
