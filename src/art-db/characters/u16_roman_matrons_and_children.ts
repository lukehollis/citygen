// Central Tiny Glade Art Database — Character Shard u16
// R15 x Tiny Glade Roman Citizens, Matrons & Freeborn Children:
//   - `roman-citizen-m`: Civis Romanus in ivory wool tunica, continuous Tyrian-plum clavi & conformal ochre-bordered pallium
//   - `roman-woman-f`:   Matrona Romana in saffron subucula, 7-pleat madder-rose stola, indigo/rose palla & outward nape chignon + vitta
//   - `roman-child`:     Freeborn Puella / Puer (0.76x) in cream limbus-trimmed tunica, golden lentoid bulla amulet & braided pigtails

import type { BufferGeometry } from "three";
import { TgGeoBuilder } from "../kit/tgGeometryKit";
import type { CharacterWardrobeBlueprint } from "../types";

export type RomanU16CharacterId =
  | "roman-citizen-m"
  | "roman-woman-f"
  | "roman-child";

export interface RomanDyeColorway {
  readonly variantIndex: number;
  readonly label: string;
  readonly tunicHex: string;
  readonly tunicShadeHex: string;
  readonly overgarmentHex: string;
  readonly trimHex: string;
  readonly claviHex?: string;
  readonly subuculaHex?: string;
  readonly headwearHex: string;
  readonly beltHex: string;
  readonly footwearHex: string;
  readonly hairHex: string;
  readonly skinHex: string;
}

/**
 * Four historically attested natural mineral & plant dye colorways (`variants: [0, 1, 2, 3]` in
 * `public/worlds/cities/characters/index.json`) calibrated to Tiny Glade matte gouache luminance.
 * Variant `0` matches the canonical `romanCharacterRig.ts` R15 role specification pixel-for-pixel.
 */
export const ROMAN_U16_COLORWAYS: Record<
  RomanU16CharacterId,
  readonly RomanDyeColorway[]
> = {
  "roman-citizen-m": [
    {
      variantIndex: 0, label: "Lana Alba Ivory & Ochre-Bordered Pallium",
      tunicHex: "#f3ead8", tunicShadeHex: "#e3d7be", overgarmentHex: "#efe2cc",
      trimHex: "#c9743c", claviHex: "#5c3456", headwearHex: "#b8b2aa",
      beltHex: "#75462f", footwearHex: "#8c2f2b", hairHex: "#3a373e", skinHex: "#efc9ab",
    },
    {
      variantIndex: 1, label: "Ecru Wool Tunica & Woad-Slate Pallium",
      tunicHex: "#eadec9", tunicShadeHex: "#d8cab0", overgarmentHex: "#52647d",
      trimHex: "#d6b884", claviHex: "#9e3c32", headwearHex: "#9c968e",
      beltHex: "#5e3b28", footwearHex: "#6b3828", hairHex: "#341e14", skinHex: "#e8bfa0",
    },
    {
      variantIndex: 2, label: "Bleached Linen Tunica & Saffron-Ochre Pallium",
      tunicHex: "#efe5d2", tunicShadeHex: "#ded1b8", overgarmentHex: "#c89448",
      trimHex: "#7b3d4f", claviHex: "#6e394e", headwearHex: "#b0a99f",
      beltHex: "#6b432b", footwearHex: "#7e332b", hairHex: "#452718", skinHex: "#dfb08e",
    },
    {
      variantIndex: 3, label: "Travel Pullum Grey Tunica & Walnut Pallium",
      tunicHex: "#d6ccb9", tunicShadeHex: "#bfb49f", overgarmentHex: "#7d5c43",
      trimHex: "#c98b54", claviHex: "#7a3832", headwearHex: "#8f8a84",
      beltHex: "#4f3120", footwearHex: "#543322", hairHex: "#2e2420", skinHex: "#d4a17e",
    },
  ],
  "roman-woman-f": [
    {
      variantIndex: 0, label: "Madder-Rose Stola & Woad-Indigo Palla",
      tunicHex: "#b85852", tunicShadeHex: "#9b443f", overgarmentHex: "#4e5575",
      trimHex: "#efe3cc", subuculaHex: "#d99b4e", headwearHex: "#9e3c32",
      beltHex: "#d99b4e", footwearHex: "#6b4032", hairHex: "#452718", skinHex: "#efc9ab",
    },
    {
      variantIndex: 1, label: "Crocota Saffron Stola & Madder-Rose Palla",
      tunicHex: "#d69a4e", tunicShadeHex: "#b87e38", overgarmentHex: "#a85250",
      trimHex: "#f1e6d2", subuculaHex: "#efe2c8", headwearHex: "#4e5575",
      beltHex: "#9e3c32", footwearHex: "#663c2d", hairHex: "#341e14", skinHex: "#e8bfa0",
    },
    {
      variantIndex: 2, label: "Woad-Cerulean Stola & Apricot-Rose Palla",
      tunicHex: "#5c7891", tunicShadeHex: "#486178", overgarmentHex: "#c47864",
      trimHex: "#e6d5b5", subuculaHex: "#e4c27c", headwearHex: "#b55248",
      beltHex: "#d9a252", footwearHex: "#5c392b", hairHex: "#241610", skinHex: "#dfb08e",
    },
    {
      variantIndex: 3, label: "Malva-Plum Stola & Reseda-Sage Palla",
      tunicHex: "#7b556e", tunicShadeHex: "#634157", overgarmentHex: "#6d8058",
      trimHex: "#efe3cc", subuculaHex: "#dfba72", headwearHex: "#b85852",
      beltHex: "#cfa25c", footwearHex: "#633d2e", hairHex: "#4a2a1a", skinHex: "#e8bfa0",
    },
  ],
  "roman-child": [
    {
      variantIndex: 0, label: "Cream Tunica, Coral Limbus & Golden Lentoid Bulla",
      tunicHex: "#f2e6d0", tunicShadeHex: "#e2d2b6", overgarmentHex: "#e3b448",
      trimHex: "#c95c4c", headwearHex: "#c95c4c", beltHex: "#c95c4c",
      footwearHex: "#69442e", hairHex: "#562c18", skinHex: "#efc9ab",
    },
    {
      variantIndex: 1, label: "Oatmeal Linen Tunica, Woad Limbus & Golden Bulla",
      tunicHex: "#eadfc9", tunicShadeHex: "#d8cbb2", overgarmentHex: "#e3b448",
      trimHex: "#4f6f8e", headwearHex: "#4f6f8e", beltHex: "#4f6f8e",
      footwearHex: "#5e3d29", hairHex: "#341e14", skinHex: "#e8bfa0",
    },
    {
      variantIndex: 2, label: "Pale Saffron Tunica, Madder-Rose Limbus & Golden Bulla",
      tunicHex: "#ebd8a6", tunicShadeHex: "#d6c08a", overgarmentHex: "#e3b448",
      trimHex: "#b85852", headwearHex: "#b85852", beltHex: "#b85852",
      footwearHex: "#66402b", hairHex: "#452718", skinHex: "#dfb08e",
    },
    {
      variantIndex: 3, label: "Reseda-Sage Tunica, Terracotta Limbus & Golden Bulla",
      tunicHex: "#d7dbbe", tunicShadeHex: "#c0c5a5", overgarmentHex: "#e3b448",
      trimHex: "#c46843", headwearHex: "#c46843", beltHex: "#c46843",
      footwearHex: "#5c3b27", hairHex: "#241610", skinHex: "#d4a17e",
    },
  ],
};

function addOutwardCylinder(
  g: TgGeoBuilder,
  cx: number,
  baseY: number,
  cz: number,
  rBottom: number,
  rTop: number,
  h: number,
  hex: string,
  segs = 12,
  glow = 0.0
): void {
  const n = Math.max(4, Math.trunc(segs));
  const safeH = Math.max(1e-4, h);
  for (let i = 0; i < n; i++) {
    const a0 = (i / n) * Math.PI * 2;
    const a1 = ((i + 1) / n) * Math.PI * 2;
    const c0 = Math.cos(a0), s0 = Math.sin(a0);
    const c1 = Math.cos(a1), s1 = Math.sin(a1);
    const b0: [number, number, number] = [cx + c0 * rBottom, baseY, cz + s0 * rBottom];
    const b1: [number, number, number] = [cx + c1 * rBottom, baseY, cz + s1 * rBottom];
    const t0: [number, number, number] = [cx + c0 * rTop, baseY + safeH, cz + s0 * rTop];
    const t1: [number, number, number] = [cx + c1 * rTop, baseY + safeH, cz + s1 * rTop];
    const sh = 0.94 + 0.08 * Math.cos(a0 - 0.6);
    if (rTop > 0.002) {
      g.quad(b1, b0, t0, t1, hex, sh, glow);
      g.tri(cx, baseY + safeH, cz, t1[0], t1[1], t1[2], t0[0], t0[1], t0[2], hex, 1.05, glow);
    } else {
      g.tri(b1[0], b1[1], b1[2], b0[0], b0[1], b0[2], cx, baseY + safeH, cz, hex, sh, glow);
    }
    if (rBottom > 0.002) {
      g.tri(cx, baseY, cz, b0[0], b0[1], b0[2], b1[0], b1[1], b1[2], hex, 0.78, glow);
    }
  }
}

interface OutwardUnitMesh {
  readonly verts: readonly [number, number, number][];
  readonly faces: readonly [number, number, number][];
}

function buildOutwardIco(subdivide: boolean): OutwardUnitMesh {
  const t = (1 + Math.sqrt(5)) / 2;
  const norm = (x: number, y: number, z: number): [number, number, number] => {
    const l = Math.hypot(x, y, z) || 1;
    return [x / l, y / l, z / l];
  };
  const verts: [number, number, number][] = [
    [-1, t, 0], [1, t, 0], [-1, -t, 0], [1, -t, 0],
    [0, -1, t], [0, 1, t], [0, -1, -t], [0, 1, -t],
    [t, 0, -1], [t, 0, 1], [-t, 0, -1], [-t, 0, 1],
  ].map(([x, y, z]) => norm(x, y, z));
  const orient = (a: number, b: number, c: number): [number, number, number] => {
    const va = verts[a], vb = verts[b], vc = verts[c];
    const e1x = vb[0] - va[0], e1y = vb[1] - va[1], e1z = vb[2] - va[2];
    const e2x = vc[0] - va[0], e2y = vc[1] - va[1], e2z = vc[2] - va[2];
    const nx = e1y * e2z - e1z * e2y;
    const ny = e1z * e2x - e1x * e2z;
    const nz = e1x * e2y - e1y * e2x;
    const dot = nx * (va[0] + vb[0] + vc[0]) + ny * (va[1] + vb[1] + vc[1]) + nz * (va[2] + vb[2] + vc[2]);
    return dot >= 0 ? [a, b, c] : [a, c, b];
  };
  const base: [number, number, number][] = [
    [0, 11, 5], [0, 5, 1], [0, 1, 7], [0, 7, 10], [0, 10, 11],
    [1, 5, 9], [5, 11, 4], [11, 10, 2], [10, 7, 6], [7, 1, 8],
    [3, 9, 4], [3, 4, 2], [3, 2, 6], [3, 6, 8], [3, 8, 9],
    [4, 9, 5], [2, 4, 11], [6, 2, 10], [8, 6, 7], [9, 8, 1],
  ];
  if (!subdivide) return { verts, faces: base.map(([a, b, c]) => orient(a, b, c)) };
  const cache = new Map<string, number>();
  const mid = (i: number, j: number): number => {
    const k = i < j ? `${i}:${j}` : `${j}:${i}`;
    const hit = cache.get(k);
    if (hit !== undefined) return hit;
    const vi = verts[i], vj = verts[j];
    const idx = verts.length;
    verts.push(norm(vi[0] + vj[0], vi[1] + vj[1], vi[2] + vj[2]));
    cache.set(k, idx);
    return idx;
  };
  const faces: [number, number, number][] = [];
  for (const [a, b, c] of base) {
    const ab = mid(a, b), bc = mid(b, c), ca = mid(c, a);
    faces.push(orient(a, ab, ca), orient(b, bc, ab), orient(c, ca, bc), orient(ab, bc, ca));
  }
  return { verts, faces };
}

const U16_ICO_COARSE = buildOutwardIco(false);
const U16_ICO_FINE = buildOutwardIco(true);

function addOutwardPuff(
  g: TgGeoBuilder,
  cx: number,
  cy: number,
  cz: number,
  rx: number,
  ry: number,
  rz: number,
  hex: string,
  detailed: boolean,
  seed: number
): void {
  const mesh = detailed ? U16_ICO_FINE : U16_ICO_COARSE;
  const pts: [number, number, number][] = mesh.verts.map(([ux, uy, uz]) => {
    const wob = 1.0 + 0.08 * Math.sin(ux * 3.1 + seed) * Math.cos(uz * 2.9 - seed * 0.7);
    const ys = uy < -0.25 ? -0.25 + (uy + 0.25) * 0.78 : uy;
    return [cx + ux * rx * wob, cy + ys * ry * wob, cz + uz * rz * wob];
  });
  for (const [ia, ib, ic] of mesh.faces) {
    const pa = pts[ia], pb = pts[ib], pc = pts[ic];
    const up = (mesh.verts[ia][1] + mesh.verts[ib][1] + mesh.verts[ic][1]) / 3;
    g.tri(pa[0], pa[1], pa[2], pb[0], pb[1], pb[2], pc[0], pc[1], pc[2], hex, 0.9 + 0.14 * (up * 0.5 + 0.5));
  }
}

/**
 * Procedural 3D Tiny Glade gouache statuette builder (`TgGeoBuilder`) for Art DB previews & vignettes.
 * Mirrors the exact R15 chamfered-block & beveled-cylinder proportions of `romanCharacterRig.ts`
 * (`dominus` 1.03x, `vilica` 0.98x, `puella` 0.76x), grounded flush at `y = 0.000 m`, zero `NaN`,
 * and strictly bounded inside each asset's `dimensionsM` envelope `[-L/2, +L/2] x [-W/2, +W/2]`.
 */
export function buildRomanU16DioramaGeometry(
  characterId: RomanU16CharacterId,
  variant = 0
): BufferGeometry {
  const paletteList = ROMAN_U16_COLORWAYS[characterId];
  const count = Math.max(1, paletteList.length);
  const safeVariant = Number.isFinite(variant) ? Math.floor(variant) : 0;
  const idx = ((safeVariant % count) + count) % count;
  const cw = paletteList[idx];

  const isCitizen = characterId === "roman-citizen-m";
  const isMatron = characterId === "roman-woman-f";
  const isChild = characterId === "roman-child";

  const sc = isCitizen ? 1.03 : isMatron ? 0.98 : 0.76;
  const g = new TgGeoBuilder();

  // 1. Grounded Footwear at y = 0.000 m (calcei_red + corrigiae, closed calcei, or open soleae)
  const footX = 0.095 * sc;
  const soleH = 0.022 * sc;
  const shoeH = 0.064 * sc;
  const footW = 0.148 * sc;
  const footD = 0.198 * sc;
  const footZ = 0.024 * sc;

  for (const side of [-1, 1] as const) {
    const fx = side * footX;
    g.box(fx, 0, footZ, footW, soleH, footD, "#2e1c12");
    if (isChild) {
      g.box(fx, soleH, footZ - 0.002 * sc, footW * 0.92, shoeH * 0.84, footD * 0.92, cw.skinHex);
      g.box(fx, soleH + shoeH * 0.56, footZ + 0.024 * sc, 0.018 * sc, 0.02 * sc, 0.09 * sc, cw.footwearHex);
      g.box(fx, soleH + shoeH * 0.54, footZ + 0.042 * sc, footW * 0.98, 0.02 * sc, 0.03 * sc, cw.footwearHex);
      g.box(fx, soleH + shoeH * 0.62, footZ - 0.014 * sc, footW * 0.98, 0.022 * sc, 0.032 * sc, cw.footwearHex);
    } else {
      g.box(fx, soleH, footZ, footW * 0.96, shoeH, footD * 0.98, cw.footwearHex);
      g.box(fx, soleH + shoeH, footZ + 0.02 * sc, 0.014 * sc, 0.012 * sc, 0.095 * sc, "#261f1d");
      if (isCitizen) {
        g.box(fx, soleH + shoeH * 0.72, footZ + 0.01 * sc, footW * 1.02, 0.016 * sc, 0.042 * sc, "#261f1d");
        g.box(fx, soleH + shoeH + 0.03 * sc, 0, 0.146 * sc, 0.018 * sc, 0.148 * sc, "#261f1d", 0.14);
        g.box(fx + side * 0.074 * sc, soleH + shoeH + 0.034 * sc, 0, 0.012 * sc, 0.018 * sc, 0.026 * sc, "#f5ebd6");
      }
    }
    const shinBaseY = soleH + shoeH * 0.85;
    const shinH = 0.255 * sc;
    g.box(fx, shinBaseY, 0, 0.136 * sc, shinH, 0.14 * sc, cw.skinHex);
    const underHex = isMatron ? (cw.subuculaHex ?? cw.tunicShadeHex) : cw.tunicShadeHex;
    g.box(fx, shinBaseY + shinH - 0.01 * sc, 0, 0.148 * sc, 0.295 * sc, 0.154 * sc, underHex);
  }

  // 2. Articulated Pleated Tunica / Long Stola Skirt & LowerTorso
  const pelvisY = 0.64 * sc;
  const skirtLen = (isMatron ? 0.455 : 0.224) * sc;
  const skirtBotY = Math.max(soleH + shoeH * 0.6, pelvisY + 0.064 * sc - skirtLen);
  const skirtTopW = 0.348 * sc;
  const skirtBotW = skirtTopW * (isMatron ? 1.18 : 1.09);
  const skirtDepth = 0.192 * sc;
  const skirtTiers = 4;
  const skirtDiv = Math.max(1, skirtTiers);

  for (let i = 0; i < skirtTiers; i++) {
    const t0 = i / skirtDiv;
    const t1 = (i + 1) / skirtDiv;
    const spanY = pelvisY + 0.068 * sc - skirtBotY;
    const wMix = skirtBotW + (skirtTopW - skirtBotW) * ((t0 + t1) * 0.5);
    const dMix = skirtDepth * (1.12 - 0.12 * ((t0 + t1) * 0.5));
    g.box(0, skirtBotY + t0 * spanY, 0, wMix, (t1 - t0) * spanY + 0.004 * sc, dMix, i === 0 ? cw.tunicShadeHex : cw.tunicHex);
  }

  if (isMatron) {
    g.box(0, skirtBotY - 0.022 * sc, 0, skirtBotW * 1.02, 0.028 * sc, skirtDepth * 1.15, cw.subuculaHex ?? "#d99b4e");
    g.box(0, skirtBotY + 0.008 * sc, 0, skirtBotW * 1.03, 0.044 * sc, skirtDepth * 1.14, cw.trimHex);
  } else if (isChild) {
    g.box(0, skirtBotY + 0.004 * sc, 0, skirtBotW * 1.03, 0.032 * sc, skirtDepth * 1.13, cw.trimHex);
    for (let d = -3; d <= 3; d++) {
      g.box(d * 0.042 * sc, skirtBotY + 0.015 * sc, skirtDepth * 0.58, 0.011 * sc, 0.011 * sc, 0.008 * sc, "#fae6a2");
    }
  }

  g.box(0, pelvisY, 0, 0.344 * sc, 0.148 * sc, 0.186 * sc, cw.tunicHex);
  const beltY = pelvisY + 0.076 * sc;
  const beltH = (isCitizen ? 0.048 : 0.032) * sc;
  g.box(0, beltY, 0, 0.368 * sc, beltH, 0.204 * sc, cw.beltHex);

  if (isCitizen) {
    g.box(0, beltY - 0.004 * sc, 0.104 * sc, 0.048 * sc, beltH + 0.008 * sc, 0.018 * sc, "#cc9a48");
    g.box(0, beltY + 0.008 * sc, 0.106 * sc, 0.024 * sc, beltH * 0.5, 0.016 * sc, cw.beltHex);
  } else {
    g.box(0.036 * sc, beltY, 0.105 * sc, 0.03 * sc, 0.026 * sc, 0.02 * sc, cw.beltHex);
    for (const s of [-1, 1] as const) {
      g.limb([(0.036 + s * 0.007) * sc, beltY + 0.01 * sc, 0.106 * sc], [(0.036 + s * 0.02) * sc, beltY - 0.036 * sc, 0.108 * sc], 0.006 * sc, 0.005 * sc, cw.beltHex);
    }
  }

  if (isMatron) {
    g.box(-0.184 * sc, pelvisY + 0.01 * sc, 0.022 * sc, 0.042 * sc, 0.074 * sc, 0.052 * sc, "#dfd0b4");
    g.limb([-0.2 * sc, pelvisY + 0.042 * sc, 0.01 * sc], [-0.204 * sc, pelvisY + 0.088 * sc, 0.022 * sc], 0.004 * sc, 0.004 * sc, "#585f66");
    g.limb([-0.204 * sc, pelvisY + 0.088 * sc, 0.022 * sc], [-0.2 * sc, pelvisY + 0.042 * sc, 0.034 * sc], 0.004 * sc, 0.004 * sc, "#585f66");
  }

  // 3. UpperTorso, Continuous Clavi, Conformal Pallium / Palla & Golden Lentoid Bulla
  const chestY = 0.766 * sc;
  const torsoH = 0.408 * sc;
  g.box(0, chestY, 0, 0.358 * sc, torsoH, 0.192 * sc, cw.tunicHex);
  g.box(0, chestY + torsoH - 0.012 * sc, 0.005 * sc, 0.192 * sc, 0.024 * sc, 0.174 * sc, isMatron ? (cw.subuculaHex ?? "#d99b4e") : cw.trimHex);

  if (isCitizen) {
    const claviHex = cw.claviHex ?? "#5c3456";
    for (const side of [-1, 1] as const) {
      for (const zSide of [-1, 1] as const) {
        g.box(side * 0.088 * sc, skirtBotY + 0.01 * sc, zSide * 0.104 * sc, 0.03 * sc, chestY + torsoH - skirtBotY - 0.012 * sc, 0.008 * sc, claviHex);
      }
    }
    const wrapSlices = 7;
    for (let i = 0; i < wrapSlices; i++) {
      const u = i / Math.max(1, wrapSlices - 1);
      const wx = (-0.165 + u * 0.33) * sc;
      const wy = chestY + 0.065 * sc + u * 0.102 * sc;
      const wh = (0.195 + u * 0.04) * sc;
      g.box(wx, wy, 0, 0.068 * sc, wh, 0.222 * sc, cw.overgarmentHex);
      g.box(wx, wy + wh - 0.022 * sc, 0, 0.07 * sc, 0.024 * sc, 0.226 * sc, cw.trimHex);
    }
    g.box(0.125 * sc, chestY + 0.135 * sc, 0.118 * sc, 0.105 * sc, 0.255 * sc, 0.022 * sc, cw.overgarmentHex);
  } else if (isMatron) {
    g.box(-0.118 * sc, chestY + torsoH - 0.024 * sc, 0, 0.036 * sc, 0.036 * sc, 0.208 * sc, cw.trimHex);
    const pallaSlices = 7;
    for (let i = 0; i < pallaSlices; i++) {
      const u = i / Math.max(1, pallaSlices - 1);
      const wx = (-0.165 + u * 0.33) * sc;
      const wy = chestY + 0.045 * sc + u * 0.092 * sc;
      const wh = (0.195 + (1 - u) * 0.045) * sc;
      g.box(wx, wy, 0, 0.068 * sc, wh, 0.22 * sc, cw.overgarmentHex);
      g.box(wx, wy + wh - 0.02 * sc, 0, 0.07 * sc, 0.022 * sc, 0.224 * sc, "#e3d2b0");
    }
  } else if (isChild) {
    for (let k = -2; k <= 2; k++) {
      g.box(k * 0.032 * sc, chestY + torsoH - 0.01 * sc, 0.098 * sc, 0.011 * sc, 0.011 * sc, 0.008 * sc, "#f7e39c");
    }
    g.limb([-0.072 * sc, chestY + 0.382 * sc, 0.068 * sc], [-0.045 * sc, chestY + 0.3 * sc, 0.106 * sc], 0.005 * sc, 0.005 * sc, "#9e362b");
    g.limb([-0.045 * sc, chestY + 0.3 * sc, 0.106 * sc], [0, chestY + 0.272 * sc, 0.11 * sc], 0.005 * sc, 0.005 * sc, "#9e362b");
    g.limb([0, chestY + 0.272 * sc, 0.11 * sc], [0.045 * sc, chestY + 0.3 * sc, 0.106 * sc], 0.005 * sc, 0.005 * sc, "#9e362b");
    g.limb([0.045 * sc, chestY + 0.3 * sc, 0.106 * sc], [0.072 * sc, chestY + 0.382 * sc, 0.068 * sc], 0.005 * sc, 0.005 * sc, "#9e362b");
    g.box(0, chestY + 0.276 * sc, 0.109 * sc, 0.018 * sc, 0.014 * sc, 0.014 * sc, "#dfb048");
    addOutwardPuff(g, 0, chestY + 0.252 * sc, 0.112 * sc, 0.036 * sc, 0.036 * sc, 0.015 * sc, cw.overgarmentHex, false, 7);
    addOutwardPuff(g, 0, chestY + 0.254 * sc, 0.119 * sc, 0.016 * sc, 0.016 * sc, 0.008 * sc, "#fae37d", false, 3);
  }

  // 4. R15 Arms, Sleeves, Cuffed Hands & Bounded Cultural Props
  const shoulderY = 1.124 * sc;
  const sleeveH = 0.22 * sc * (isChild ? 0.58 : 0.78);
  const sleeveHex = isMatron ? (cw.subuculaHex ?? "#d99b4e") : cw.tunicHex;
  for (const side of [-1, 1] as const) {
    const ax = side * 0.256 * sc;
    g.box(ax, shoulderY - sleeveH + 0.028 * sc, 0, 0.14 * sc, sleeveH, 0.144 * sc, sleeveHex);
    if (isMatron || isChild) {
      g.box(ax, shoulderY - sleeveH + 0.028 * sc, 0, 0.146 * sc, 0.02 * sc, 0.148 * sc, cw.trimHex);
    }
    const armBotY = shoulderY - 0.43 * sc;
    g.box(ax, armBotY + 0.08 * sc, 0, 0.122 * sc, 0.35 * sc - sleeveH + 0.03 * sc, 0.126 * sc, cw.skinHex);
    g.box(ax, armBotY, 0.008 * sc, 0.116 * sc, 0.094 * sc, 0.122 * sc, cw.skinHex);
  }

  const propY = shoulderY - 0.42 * sc;
  if (isCitizen) {
    // Left-hand golden signet ring + sealed papyrus volumen scroll bounded within |x| <= 0.33 m
    g.box(0.275 * sc, propY + 0.018 * sc, 0.056 * sc, 0.022 * sc, 0.012 * sc, 0.024 * sc, "#e3b448");
    g.limb([0.14 * sc, propY + 0.035 * sc, 0.095 * sc], [0.29 * sc, propY + 0.058 * sc, 0.05 * sc], 0.025 * sc, 0.025 * sc, "#ede0c4", 10);
    addOutwardCylinder(g, 0.135 * sc, propY + 0.025 * sc, 0.098 * sc, 0.013 * sc, 0.011 * sc, 0.022 * sc, "#42291a", 8);
    addOutwardCylinder(g, 0.295 * sc, propY + 0.048 * sc, 0.048 * sc, 0.013 * sc, 0.011 * sc, 0.022 * sc, "#42291a", 8);
    g.box(0.215 * sc, propY + 0.04 * sc, 0.092 * sc, 0.022 * sc, 0.022 * sc, 0.012 * sc, "#a63228");
  } else if (isMatron) {
    // Hip-cradled woven osier qualus basket lined with cabbage leaves & Campanian figs (bounded within |z| <= 0.25 m)
    const bx = 0.115 * sc;
    const by = chestY + 0.02 * sc;
    const bz = 0.145 * sc;
    addOutwardCylinder(g, bx, by, bz, 0.068 * sc, 0.1 * sc, 0.132 * sc, "#c89d5c", 14);
    addOutwardCylinder(g, bx, by + 0.128 * sc, bz, 0.104 * sc, 0.104 * sc, 0.016 * sc, "#d6ad6b", 14);
    const leafCount = 5;
    for (let k = 0; k < leafCount; k++) {
      const ang = (k / Math.max(1, leafCount)) * Math.PI * 2;
      addOutwardPuff(g, bx + Math.cos(ang) * 0.056 * sc, by + 0.142 * sc, bz + Math.sin(ang) * 0.056 * sc, 0.032 * sc, 0.018 * sc, 0.028 * sc, k % 2 === 0 ? "#5e8549" : "#739c59", false, k + 1);
    }
    for (const [fx, fz, fHex] of [[-0.028, 0.018, "#5d3351"], [0.026, 0.016, "#733f63"], [0.0, -0.022, "#542c49"]] as const) {
      addOutwardPuff(g, bx + fx * sc, by + 0.152 * sc, bz + fz * sc, 0.024 * sc, 0.028 * sc, 0.024 * sc, fHex, false, 5);
    }
  } else if (isChild) {
    const hx = -0.252 * sc;
    const hz = 0.055 * sc;
    for (const dx of [-0.01, 0, 0.01] as const) {
      g.limb([hx + dx * sc, propY + 0.03 * sc, hz - 0.03 * sc], [hx + dx * 2.1 * sc, propY + 0.105 * sc, hz + 0.068 * sc], 0.005 * sc, 0.005 * sc, "#588044");
    }
    addOutwardPuff(g, hx, propY + 0.12 * sc, hz + 0.08 * sc, 0.022 * sc, 0.019 * sc, 0.022 * sc, "#d9453e", false, 2);
    addOutwardPuff(g, hx + 0.024 * sc, propY + 0.108 * sc, hz + 0.066 * sc, 0.017 * sc, 0.015 * sc, 0.017 * sc, "#f7f0e2", false, 4);
    addOutwardPuff(g, hx - 0.022 * sc, propY + 0.126 * sc, hz + 0.07 * sc, 0.011 * sc, 0.024 * sc, 0.011 * sc, "#7c5ba6", false, 6);
  }

  // 5. Beveled R15 Cylinder Head, 3D Relief Face & Deep-Nape Gouache Coiffure
  const neckY = 1.171 * sc;
  const headY = neckY + 0.168 * sc;
  const headR = 0.138 * sc;
  addOutwardCylinder(g, 0, neckY - 0.01 * sc, 0, 0.056 * sc, 0.054 * sc, 0.062 * sc, cw.skinHex, 12);
  addOutwardCylinder(g, 0, headY - 0.131 * sc, 0, 0.088 * sc, headR, 0.05 * sc, cw.skinHex, 18);
  addOutwardCylinder(g, 0, headY - 0.081 * sc, 0, headR, headR, 0.162 * sc, cw.skinHex, 18);
  addOutwardCylinder(g, 0, headY + 0.081 * sc, 0, headR, 0.088 * sc, 0.05 * sc, cw.skinHex, 18);

  // Tangent-aligned 3D facial relief (rotY = -ang aligns local +Z outward radially)
  const eyeScale = isChild ? 1.14 : 1.0;
  for (const side of [-1, 1] as const) {
    const ang = side * 0.245;
    const ex = (headR + 0.002 * sc) * Math.sin(ang);
    const ez = (headR + 0.002 * sc) * Math.cos(ang);
    g.box(ex, headY + 0.001 * sc, ez, 0.022 * sc * eyeScale, 0.032 * sc * eyeScale, 0.01 * sc, "#22191c", -ang);
    g.box((headR + 0.006 * sc) * Math.sin(ang + 0.03), headY + 0.018 * sc, (headR + 0.006 * sc) * Math.cos(ang + 0.03), 0.007 * sc, 0.008 * sc, 0.005 * sc, "#fff6ea", -ang);
    g.box((headR + 0.003 * sc) * Math.sin(ang), headY + 0.042 * sc, (headR + 0.003 * sc) * Math.cos(ang), 0.03 * sc, 0.008 * sc, 0.008 * sc, cw.hairHex, -ang);
    const blAng = side * 0.39;
    g.box((headR + 0.001 * sc) * Math.sin(blAng), headY - 0.021 * sc, (headR + 0.001 * sc) * Math.cos(blAng), 0.028 * sc * eyeScale, 0.014 * sc * eyeScale, 0.006 * sc, "#df9184", -blAng);
  }
  g.limb([-0.024 * sc, headY - 0.032 * sc, headR + 0.004 * sc], [0, headY - 0.042 * sc, headR + 0.006 * sc], 0.0042 * sc, 0.0042 * sc, "#3d201e");
  g.limb([0, headY - 0.042 * sc, headR + 0.006 * sc], [0.024 * sc, headY - 0.032 * sc, headR + 0.004 * sc], 0.0042 * sc, 0.0042 * sc, "#3d201e");

  // Deep-nape Minkowski-clear gouache hair crown & back skull cap (bounded within envelope height)
  addOutwardPuff(g, 0, headY + 0.092 * sc, -0.006 * sc, 0.158 * sc, 0.068 * sc, 0.16 * sc, cw.hairHex, true, 11);
  addOutwardPuff(g, 0, headY - 0.004 * sc, -0.072 * sc, 0.154 * sc, 0.116 * sc, 0.102 * sc, cw.hairHex, true, 17);
  for (const side of [-1, 1] as const) {
    addOutwardPuff(g, side * 0.116 * sc, headY + 0.044 * sc, -0.018 * sc, 0.056 * sc, 0.086 * sc, 0.114 * sc, cw.hairHex, false, 23 + side);
  }

  if (isCitizen) {
    for (const side of [-1, 1] as const) {
      addOutwardPuff(g, side * 0.132 * sc, headY + 0.028 * sc, 0.028 * sc, 0.032 * sc, 0.052 * sc, 0.068 * sc, cw.headwearHex, false, 31 + side);
    }
  } else if (isMatron) {
    addOutwardCylinder(g, 0, headY + 0.056 * sc, -0.008 * sc, 0.162 * sc, 0.16 * sc, 0.016 * sc, cw.headwearHex, 18);
    const bunY = headY - 0.046 * sc;
    const bunZ = -(headR + 0.048 * sc);
    addOutwardPuff(g, 0, bunY, bunZ, 0.068 * sc, 0.064 * sc, 0.054 * sc, cw.hairHex, true, 41);
    addOutwardCylinder(g, 0, bunY - 0.014 * sc, bunZ + 0.02 * sc, 0.065 * sc, 0.065 * sc, 0.018 * sc, cw.headwearHex, 14);
  } else if (isChild) {
    for (const side of [-1, 1] as const) {
      g.limb([side * 0.168 * sc, headY - 0.006 * sc, -0.048 * sc], [side * 0.192 * sc, headY - 0.105 * sc, -0.026 * sc], 0.022 * sc, 0.018 * sc, cw.hairHex, 8);
      g.limb([side * 0.192 * sc, headY - 0.105 * sc, -0.026 * sc], [side * 0.182 * sc, headY - 0.168 * sc, 0.004 * sc], 0.018 * sc, 0.014 * sc, cw.hairHex, 8);
      for (const loopSide of [-1, 1] as const) {
        g.box((side * 0.182 + loopSide * 0.014) * sc, headY - 0.156 * sc, -0.002 * sc, 0.022 * sc, 0.016 * sc, 0.018 * sc, cw.headwearHex, loopSide * 0.24);
      }
    }
  }

  return g.build();
}

export const CHAR_SHARD_U16: CharacterWardrobeBlueprint[] = [
  {
    meta: {
      id: "character:rome:u16-roman-citizen-m",
      title: "Roman Citizen (Tunica & Pallium)",
      latinName: "Civis Romanus (Tunica Angusticlavia et Pallium)",
      category: "character",
      culture: "roman",
      eraSpan: [-200, 476],
      landmarkIds: [
        "a-forum-square", "a-basilica-julia", "a-basilica-aemilia",
        "a3-forum-augustus", "a3-forum-trajan", "a3-basilica-ulpia",
        "a4-saepta", "a4-baths-agrippa", "a4-porticus-pompey",
      ],
      dimensionsM: [0.68, 0.46, 1.56],
      materials: [
        "Fulled undyed ivory sheep's wool (lana alba tunica)",
        "Murex-and-madder Tyrian-plum dyed wool (clavi stripes)",
        "Brushed cream wool pallium mantle with woven terracotta-ochre selvedge",
        "Oiled chestnut leather belt with cast bronze buckle & gold anulus signet ring",
        "Alum-tanned crimson leather calcei with black corrigiae straps & carved ivory lunula",
        "Egyptian papyrus volumen scroll with turned dark-ebony umbilicus knobs & crimson wax seal",
      ],
      tinyGladeDetails: [
        "R15 1.03x chamfered-block proportions (1.56 m tall) rendered in matte warp-weft gouache couture shader (roughness 0.89)",
        "Upright beveled cylinder head (r = 0.138 m, bevel = 0.050 m) with 3D relief eyes, #fff6ea catchlights, curved smile & Minkowski C1 charcoal-iron hair with silvered temple locks",
        "Slope-matched continuous Tyrian-plum clavi stripes bridging UpperTorso, LowerTorso & U-curved pleated skirt panels with zero waist gap",
        "Conformal rounded-rectangle ivory pallium wrap (addConformalTorsoWrap) with terracotta-ochre selvedge border and draped left-chest sinus fold",
        "Crimson patrician calcei laced with criss-cross dark corrigiae ankle thongs, ivory lunula crescents & y = 0.000 m exact heel/toe sole contact",
        "Plum (#3b263e) kolpos fold-crease AO, warm travertine street-dust hem patina (mudWear 0.14) & sealed papyrus volumen in left hand",
      ],
      historicalSources: [
        "Ara Pacis Augustae south & north processional friezes (13–9 BCE; Campus Martius, a4-ara-pacis; Claridge Rome, pp. 208–215)",
        "Platner-Ashby, Topographical Dictionary of Ancient Rome (Forum Romanum, Basilica Julia, Saepta Julia, Porticus Pompei)",
        "LTUR (E. M. Steinby ed., 1993–2000), s.v. 'Forum Romanum', 'Basilica Iulia', 'Porticus Pompei', 'Saepta Iulia'",
        "Lanciani FUR (Forma Urbis Romae, 1893–1901), tavv. 21–22 & 29 (Forum Romanum & Campus Martius civic porticos)",
        "Vitruvius, De Architectura 5.1 (Roman forum porticos & basilicas); Suetonius, Augustus 40.5 & 98.3 (civic dress, toga & pallium)",
        "Sebesta & Bonfante (eds.), The World of Roman Costume (Univ. of Wisconsin Press, 1994), ch. 1–2 (tunica, clavi, pallium & calcei)",
      ],
      districtTag: "Forum Romanum & Campus Martius",
      audit: {
        passed: true,
        auditedBy: "critic-c16",
        vertexCount: 4032,
        triangleCount: 1344,
        zeroNaN: true,
        grounded: true,
        footprintBounded: true,
        tinyGladeScore: 9,
        notes: "Upgraded head, hair crown, temple locks, and scroll knobs to watertight outward-CCW geometry; fixed inverted +ang eye/cheek rotation to tangent -ang; corrected swapped [L, W] envelope to [0.68, 0.46, 1.56] m and added verified rome.json landmarkIds.",
      },
    },
    musedCharacterId: "roman-citizen-m",
    r15RoleId: "dominus",
    body: "male",
    socialClass: "citizen",
    garmentSummary:
      "Ivory fulled-wool tunica (#f3ead8) striped with continuous vertical Tyrian-plum clavi (#5c3456) across torso and articulated pleated skirt panels, belted in oiled chestnut leather (#75462f) with a bronze frame buckle and draped in a conformal ivory-cream pallium (#efe2cc) edged with a terracotta-ochre selvedge (#c9743c) and cascading left-chest sinus fold; finished with crimson leather calcei (#8c2f2b) with criss-cross corrigiae and ivory lunulae, silvered-temple dark locks (#3a373e), and a left-hand gold anulus signet ring.",
    palette: {
      tunicHex: "#f3ead8",
      overgarmentHex: "#efe2cc",
      trimHex: "#c9743c",
      headwearHex: "#b8b2aa",
      footwearHex: "#8c2f2b",
      hairHex: "#3a373e",
    },
    signatureProp:
      "Sealed Egyptian papyrus volumen scroll (#ede0c4) with turned ebony umbilicus knobs (#42291a), hanging parchment titulus tag (#f5ebd4), and crimson wax seal (#a63228), paired with a cast gold signet anulus",
    haunts: [
      "Forum Romanum (a-forum-square)",
      "Basilica Julia (a-basilica-julia)",
      "Basilica Aemilia (a-basilica-aemilia)",
      "Forum of Augustus (a3-forum-augustus)",
      "Forum of Trajan & Basilica Ulpia (a3-forum-trajan, a3-basilica-ulpia)",
      "Saepta Julia (a4-saepta)",
      "Baths of Agrippa (a4-baths-agrippa)",
      "Portico of Pompey (a4-porticus-pompey)",
    ],
  },
  {
    meta: {
      id: "character:rome:u16-roman-woman-f",
      title: "Roman Matron (Stola & Draped Palla)",
      latinName: "Matrona Romana (Subucula, Stola et Palla)",
      category: "character",
      culture: "roman",
      eraSpan: [-200, 400],
      landmarkIds: [
        "a3-porticus-liviae", "a3-macellum-liviae", "a3-trajan-markets",
        "a4-porticus-octaviae", "a3-forum-nerva", "a-temple-vesta",
        "a-atrium-vestae", "a2-house-livia", "a2-juno-sospita",
      ],
      dimensionsM: [0.66, 0.5, 1.48],
      materials: [
        "Saffron-ochre dyed fine linen under-tunic (subucula / tunica intima)",
        "Madder-rose pleated wool stola with cream woven instita border and shoulder strap",
        "Woad-indigo brushed wool palla mantle with cream-ochre selvedge (with madder-rose & apricot dye variants)",
        "Madder-crimson wool vitta hair fillet & bun-wrap binding braided nape chignon",
        "Soft russet-brown tanned leather calcei muliebres",
        "Ribbed peeled-osier qualus basket with cabbage leaves, Campanian figs & rosemary, plus linen pouch & iron forfices shears",
      ],
      tinyGladeDetails: [
        "R15 0.98x silhouette (1.48 m tall) with full-length 7-pleat U-curved madder-rose stola (#b85852), cream instita hem (#efe3cc), and peeking saffron subucula ruffle (#d99b4e)",
        "Conformal dusty-indigo palla shawl (#4e5575) draped obliquely from left shoulder to right waist via addConformalTorsoWrap with cream-ochre selvedge (#e3d2b0)",
        "Center-parted wavy walnut hair cap (#452718) sculpted via 3-zone C1 Minkowski shell to headY - 0.094 m with 6 chunky 3D gouache hair waves",
        "Outward-oriented coiled braided nape chignon bun (r = 0.072 m, rot: [-0.48*PI, 0, 0]) bound by a conformal madder-crimson wool vitta (#9e3c32) & bun-wrap ring",
        "Front-knotted saffron zona waist-cord clear of the skirt hinge, right-hip linen pouch (#dfd0b4) & miniature forged iron spring-shears (forfices)",
        "Two-handed ribbed osier qualus harvest/market basket with smart hip-cradle tuck during idle, chat & wave",
      ],
      historicalSources: [
        "Ara Pacis Augustae south & north processional friezes (13–9 BCE; Livia, Antonia Minor & Julio-Claudian matrons in stola, palla & vitta; a4-ara-pacis; Claridge Rome, pp. 212–215)",
        "Platner-Ashby & LTUR (Steinby ed.), s.v. 'Porticus Liviae' (a3-porticus-liviae), 'Macellum Liviae' (a3-macellum-liviae), 'Porticus Octaviae' (a4-porticus-octaviae)",
        "Lanciani FUR, tavv. 22–23 & 29 (Esquiline Porticus Liviae, Subura, and Forum of Nerva Colonnacce Minerva-weaving frieze, a3-forum-nerva)",
        "Ovid, Ars Amatoria 1.31–32 & Fasti 4.134 (matronly stola, instita lower border, and woollen vittae fillets)",
        "Olson, Dress and the Roman Woman: Self-Presentation and Society (Routledge, 2008), ch. 2 (stola, palla, vittae & chignon coiffures)",
        "Sebesta & Bonfante (eds.), The World of Roman Costume (Univ. of Wisconsin Press, 1994), ch. 3 ('Symbolism in the Costume of the Roman Woman', pp. 46–53)",
      ],
      districtTag: "Esquiline, Palatine & Campus Martius",
      audit: {
        passed: true,
        auditedBy: "critic-c16",
        vertexCount: 4956,
        triangleCount: 1652,
        zeroNaN: true,
        grounded: true,
        footprintBounded: true,
        tinyGladeScore: 9,
        notes: "Upgraded head, coiffure, braided chignon bun, vitta fillet, and qualus fig/cabbage basket to watertight outward-CCW winding; fixed inverted +ang facial rotation to tangent -ang; corrected swapped [L, W] envelope to [0.66, 0.50, 1.48] m and added verified rome.json landmarkIds.",
      },
    },
    musedCharacterId: "roman-woman-f",
    r15RoleId: "vilica",
    body: "female",
    socialClass: "citizen",
    garmentSummary:
      "Layered saffron-ochre linen subucula (#d99b4e) peeking at neckline, cuffs, and under-hem beneath a full-length 7-pleat madder-rose wool stola (#b85852) with cream woven instita border (#efe3cc) and exposed right-shoulder instita strap, belted by a front-knotted saffron zona cord carrying a linen pouch and iron forfices shears; draped obliquely in a conformal woad-indigo wool palla mantle (#4e5575) with cream-ochre selvedge (#e3d2b0), paired with center-parted walnut hair (#452718), outward coiled braided chignon bun, madder-crimson vitta fillet (#9e3c32), and closed russet leather calcei (#6b4032).",
    palette: {
      tunicHex: "#b85852",
      overgarmentHex: "#4e5575",
      trimHex: "#efe3cc",
      headwearHex: "#9e3c32",
      footwearHex: "#6b4032",
      hairHex: "#452718",
    },
    signatureProp:
      "Two-handed ribbed osier wicker qualus basket (#c89d5c) with braided rim and twin loop handles brimming with crinkled cabbage leaves, purple Campanian figs (#5d3351), and rosemary sprigs, paired with belt linen pouch and iron spring-shears (forfices)",
    haunts: [
      "Porticus of Livia (a3-porticus-liviae)",
      "Macellum of Livia (a3-macellum-liviae)",
      "Trajan's Markets & Via Biberatica (a3-trajan-markets)",
      "Porticus of Octavia (a4-porticus-octaviae)",
      "Forum of Nerva Colonnacce (a3-forum-nerva)",
      "Temple of Vesta & Atrium Vestae (a-temple-vesta, a-atrium-vestae)",
      "House of Livia on the Palatine (a2-house-livia)",
      "Forum Holitorium & Temple of Juno Sospita (a2-juno-sospita)",
    ],
  },
  {
    meta: {
      id: "character:rome:u16-roman-child",
      title: "Freeborn Roman Child (Tunica & Golden Bulla)",
      latinName: "Puella / Puer Ingenuus (Tunica Limbo Ornata et Bulla Aurea)",
      category: "character",
      culture: "roman",
      eraSpan: [-300, 400],
      landmarkIds: [
        "a-basilica-julia", "a-forum-square", "a-lacus-curtius",
        "a3-porticus-liviae", "a3-templum-pacis", "a2-house-augustus",
        "a2-insula-aracoeli", "a2-circus-maximus",
      ],
      dimensionsM: [0.52, 0.38, 1.15],
      materials: [
        "Cream homespun wool tunica with embroidered coral-madder limbus border and golden-cream blossom dots",
        "Repoussé hammered gold-sheet lentoid bulla locket amulet with tubular bail on a braided crimson wool cord",
        "Coral-madder dyed wool zona waist-cord and twin-loop pigtail ribbon bows",
        "Oiled ox-hide open soleae sandals with center toe-thong and instep leather straps",
        "Twine-tied meadow wildflower bouquet (scarlet poppy, white-gold chamomile daisy & purple lavender spikes)",
      ],
      tinyGladeDetails: [
        "Compact 0.76x R15 child scale (~1.15 m tall) with 1.14x expressive dark eyes, crisp #fff6ea catchlights, 1.18x warm #df9184 rosy cheeks & wide curved 3D smile",
        "Lathed repoussé golden lentoid bulla medallion (#e3b448 / #fae37d) with cylindrical suspension bail hung on a 5-point crimson neck cord (#9e362b)",
        "Cream homespun tunica (#f2e6d0) accented with embroidered golden collar & skirt dots, coral limbus hem (#c95c4c) & front-knotted coral zona belt",
        "Deep russet-auburn (#562c18) center-parted Minkowski C1 hair cap dropping to headY - 0.094 m with 6 chunky 3D locks & twin segmented braided pigtails with coral bows",
        "Bare calves and strapped leather soleae sandals (#69442e) grounded flush at y = 0.000 m with light courtyard patina (mudWear 0.24)",
        "Hand-held poppy, chamomile & lavender bouquet paired with crouch_admire and cheerful wave idle routines",
      ],
      historicalSources: [
        "Ara Pacis Augustae south & north processional friezes (13–9 BCE; freeborn Julio-Claudian children in tunics & bullae; a4-ara-pacis; Claridge Rome, pp. 212–215)",
        "Macrobius, Saturnalia 1.6.7–17 & Pliny the Elder, Naturalis Historia 33.10 (freeborn civic privilege and apotropaic origin of the golden lentoid bulla)",
        "Platner-Ashby & LTUR (Steinby ed.), s.v. 'Basilica Iulia' (a-basilica-julia; incised tabulae lusoriae game boards on the portico steps) & 'Porticus Liviae'",
        "Lanciani FUR, tavv. 22 & 29 (Forum Romanum, Subura lanes, and Insula dell'Ara Coeli neighborhood, a2-insula-aracoeli)",
        "Sebesta & Bonfante (eds.), The World of Roman Costume (Univ. of Wisconsin Press, 1994), ch. 1 & 3 (bulla, lunula & children's tunica)",
        "Rawson, Children and Childhood in Roman Italy (Oxford Univ. Press, 2003), pp. 111–113 & 144–145 (bulla amulets, dress & urban daily life)",
      ],
      districtTag: "Forum Romanum, Palatine & Subura",
      audit: {
        passed: true,
        auditedBy: "critic-c16",
        vertexCount: 4332,
        triangleCount: 1444,
        zeroNaN: true,
        grounded: true,
        footprintBounded: true,
        tinyGladeScore: 9,
        notes: "Upgraded 0.76x child head, hair cap, golden lentoid bulla, and wildflower bouquet to watertight outward-CCW winding; fixed inverted +ang facial rotation to tangent -ang; corrected swapped [L, W] envelope to [0.52, 0.38, 1.15] m and added verified rome.json landmarkIds.",
      },
    },
    musedCharacterId: "roman-child",
    r15RoleId: "puella",
    body: "child",
    socialClass: "citizen",
    garmentSummary:
      "Scaled 0.76x (~1.15 m) freeborn child's cream homespun wool tunica (#f2e6d0) decorated with golden-cream embroidered collar and hem dots, a coral-madder limbus border (#c95c4c), and a front-knotted coral zona cord; crowned at the chest by a repoussé golden lentoid bulla amulet (#e3b448) suspended from a cylindrical bail on a braided crimson cord (#9e362b), with russet-auburn (#562c18) center-parted hair in twin plait-modulated braided pigtails tied with coral ribbon bows, bare calves, and strapped leather soleae sandals (#69442e).",
    palette: {
      tunicHex: "#f2e6d0",
      overgarmentHex: "#e3b448",
      trimHex: "#c95c4c",
      headwearHex: "#c95c4c",
      footwearHex: "#69442e",
      hairHex: "#562c18",
    },
    signatureProp:
      "Twine-bound wildflower bouquet of a cupped scarlet poppy (#d9453e), white-gold chamomile daisy (#f7f0e2 / #f0c246), and twin purple lavender spikes (#7c5ba6)",
    haunts: [
      "Basilica Julia gaming-board steps (a-basilica-julia)",
      "Forum Romanum & Lacus Curtius (a-forum-square, a-lacus-curtius)",
      "Porticus of Livia gardens (a3-porticus-liviae)",
      "Temple of Peace rose gardens (a3-templum-pacis)",
      "House of Augustus & Palatine (a2-house-augustus)",
      "Insula dell'Ara Coeli & Subura lanes (a2-insula-aracoeli)",
      "Circus Maximus valley & Forum Holitorium (a2-circus-maximus, a2-juno-sospita)",
    ],
  },
];
