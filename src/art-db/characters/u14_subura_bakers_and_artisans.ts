// Tiny Glade Central Art Database — Shard U14 (Characters)
// R15 x Tiny Glade Subura Bakers & Guild Artisans Set:
//   - `roman-plebeian-f` (Aurelia Severa, Subura Pistrix & 320 CE Resident Tour Guide)
//   - `roman-plebeian-m` (Subura Pistor & Guild Artisan — Aurelius Felix)
//   - `roman-merchant-m` (Mercatus Traiani & Emporium Annona Guild Merchant)
// Includes companion `TgGeoBuilder` 3D matte-gouache signature-prop builders grounded at y = 0.

import type { BufferGeometry } from "three";
import { TgGeoBuilder } from "../kit/tgGeometryKit";
import type { CharacterWardrobeBlueprint } from "../types";

// ---------------------------------------------------------------------------
// Palette swatches synchronized with `src/scene/romanCharacterRig.ts`
// (`aquaria`, `cellarius`, `vilicus`) & Tiny Glade matte gouache materiality
// ---------------------------------------------------------------------------
const SUBURA_PALETTE = {
  // Aurelia Severa (`roman-plebeian-f` -> R15 `aquaria`)
  woadTunic: "#587591",
  saffronMitra: "#cc882e",
  ochreTrim: "#d8a254",
  flourApron: "#e8dec9",
  soleaeBrown: "#593a27",
  espressoHair: "#241610",

  // Subura Pistor & Guild Artisan (`roman-plebeian-m` -> R15 `cellarius`)
  madderSiennaTunic: "#a85838",
  coarseLinenApron: "#dfd3be",
  beltUmber: "#5e3d29",
  woadFascia: "#385575",
  darkSoleae: "#4a3020",

  // Mercatus Guild Merchant (`roman-merchant-m` -> R15 `vilicus`)
  ecruTunic: "#eadec9",
  madderSagum: "#8f4b32",
  madderClavi: "#9e3c32",
  bronzeFibula: "#cc9a48",
  calceiLeather: "#4a2e1f",
  chestnutHair: "#341e14",

  // Signature 3D Prop Gouache Pigments
  osierGold: "#c89d5c",
  osierDark: "#9c7238",
  osierRim: "#d9b272",
  linenCream: "#efe5d1",
  linenFold: "#d9ccb2",
  crustBase: "#a96534",
  crustCrown: "#c98242",
  crustFlour: "#e6cda0",
  crustScore: "#723f1e",
  herbGreen: "#4d6e42",
  herbBright: "#648a49",
  terracotta: "#c46843",
  terracottaShade: "#9e4d2e",
  pinePitch: "#3d2e24",
  corkTan: "#9e7b52",
  waxSealRed: "#9e2e2b",
  agedOak: "#76563b",
  darkTimber: "#563d29",
  hearthChar: "#483322",
  ironBand: "#545b61",
  speltGrain: "#d9b052",
  travertineSlab: "#e4dac5",
  boxwood: "#c29158",
  beeswaxDark: "#242c24",
  waxScript: "#8b947e",
  marsupiumHide: "#73462d",
  agedBronze: "#91703c",
  goldCoin: "#d4a644",
} as const;

/**
 * Watertight outward-CCW vertical cylinder / tapered frustum with base at `(cx, baseY, cz)`.
 */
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

const ICO_VERTS: readonly [number, number, number][] = (() => {
  const t = (1 + Math.sqrt(5)) / 2;
  const raw: [number, number, number][] = [
    [-1, t, 0], [1, t, 0], [-1, -t, 0], [1, -t, 0],
    [0, -1, t], [0, 1, t], [0, -1, -t], [0, 1, -t],
    [t, 0, -1], [t, 0, 1], [-t, 0, -1], [-t, 0, 1],
  ];
  return raw.map(([x, y, z]) => {
    const l = Math.hypot(x, y, z) || 1;
    return [x / l, y / l, z / l] as [number, number, number];
  });
})();

const ICO_FACES: readonly [number, number, number][] = (() => {
  const base: [number, number, number][] = [
    [0, 11, 5], [0, 5, 1], [0, 1, 7], [0, 7, 10], [0, 10, 11],
    [1, 5, 9], [5, 11, 4], [11, 10, 2], [10, 7, 6], [7, 1, 8],
    [3, 9, 4], [3, 4, 2], [3, 2, 6], [3, 6, 8], [3, 8, 9],
    [4, 9, 5], [2, 4, 11], [6, 2, 10], [8, 6, 7], [9, 8, 1],
  ];
  return base.map(([a, b, c]) => {
    const va = ICO_VERTS[a], vb = ICO_VERTS[b], vc = ICO_VERTS[c];
    const e1x = vb[0] - va[0], e1y = vb[1] - va[1], e1z = vb[2] - va[2];
    const e2x = vc[0] - va[0], e2y = vc[1] - va[1], e2z = vc[2] - va[2];
    const nx = e1y * e2z - e1z * e2y;
    const ny = e1z * e2x - e1x * e2z;
    const nz = e1x * e2y - e1y * e2x;
    const dot = nx * (va[0] + vb[0] + vc[0]) + ny * (va[1] + vb[1] + vc[1]) + nz * (va[2] + vb[2] + vc[2]);
    return dot >= 0 ? [a, b, c] : [a, c, b];
  });
})();

function addOutwardPuff(
  g: TgGeoBuilder,
  cx: number,
  cy: number,
  cz: number,
  rx: number,
  ry: number,
  rz: number,
  hex: string,
  seed: number
): void {
  const pts: [number, number, number][] = ICO_VERTS.map(([ux, uy, uz]) => {
    const wob = 1.0 + 0.1 * Math.sin(ux * 3.1 + seed) * Math.cos(uz * 2.9 - seed * 0.7);
    return [cx + ux * rx * wob, cy + uy * ry * wob, cz + uz * rz * wob];
  });
  for (const [ia, ib, ic] of ICO_FACES) {
    const pa = pts[ia], pb = pts[ib], pc = pts[ic];
    const up = (ICO_VERTS[ia][1] + ICO_VERTS[ib][1] + ICO_VERTS[ic][1]) / 3;
    g.tri(pa[0], pa[1], pa[2], pb[0], pb[1], pb[2], pc[0], pc[1], pc[2], hex, 0.9 + 0.14 * (up * 0.5 + 0.5));
  }
}

function addOutwardAmphora(
  g: TgGeoBuilder,
  cx: number,
  baseY: number,
  cz: number,
  height: number,
  hex: string
): void {
  const profile: readonly [number, number][] = [
    [0.0, 0.03],
    [0.14, 0.09],
    [0.44, 0.22],
    [0.68, 0.2],
    [0.78, 0.08],
    [0.94, 0.075],
    [1.0, 0.105],
  ];
  for (let i = 0; i < profile.length - 1; i++) {
    const [y0, r0] = profile[i];
    const [y1, r1] = profile[i + 1];
    addOutwardCylinder(g, cx, baseY + y0 * height, cz, r0 * height, r1 * height, (y1 - y0) * height, hex, 10);
  }
  for (const sx of [-1, 1] as const) {
    g.box(cx + sx * height * 0.14, baseY + height * 0.68, cz, height * 0.05, height * 0.22, height * 0.04, hex);
  }
}

/**
 * Sculpts a Pompeii-style 8-wedge scored Roman `panis quadratus` hearth loaf
 * (cf. MANN inv. 84596, 79 CE) with rounded lower crust, domed flour-dusted crown,
 * radial score seams, and a central guild baker's stamp.
 */
function addPanisQuadratusLoaf(
  g: TgGeoBuilder,
  cx: number,
  baseY: number,
  cz: number,
  radius: number,
  rotY: number
): void {
  const r = Math.max(0.03, radius);
  const h = r * 0.66;

  // Lower hearth-baked ring + swollen waist + domed flour-dusted crown
  addOutwardCylinder(g, cx, baseY, cz, r * 0.84, r * 1.0, h * 0.34, SUBURA_PALETTE.crustBase, 12);
  addOutwardCylinder(g, cx, baseY + h * 0.32, cz, r * 1.0, r * 0.86, h * 0.38, SUBURA_PALETTE.crustCrown, 12);
  addOutwardCylinder(g, cx, baseY + h * 0.68, cz, r * 0.86, r * 0.44, h * 0.24, SUBURA_PALETTE.crustFlour, 12);
  addOutwardCylinder(g, cx, baseY + h * 0.9, cz, r * 0.44, r * 0.14, h * 0.08, SUBURA_PALETTE.crustFlour, 10);

  // 4 intersecting score lines carving the classic 8-wedge bread ring
  const scoreCount = 4;
  for (let i = 0; i < scoreCount; i++) {
    const ang = rotY + (i / Math.max(1, scoreCount)) * Math.PI;
    g.box(cx, baseY + h * 0.72, cz, r * 1.72, h * 0.14, r * 0.1, SUBURA_PALETTE.crustScore, ang);
  }

  // Central stamped `corpus pistorum` seal boss
  addOutwardCylinder(g, cx, baseY + h * 0.92, cz, r * 0.18, r * 0.15, h * 0.08, SUBURA_PALETTE.crustBase, 8);
}

/**
 * 3D Tiny Glade gouache prop for `roman-plebeian-f` (Aurelia Severa):
 * Woven osier `qualus panarius` bread-basket grounded at `y = 0`, lined with a
 * saffron-edged flour-dusted flax cloth (`mappa`), heaped with five 8-wedge scored
 * `panis quadratus` loaves and fresh rosemary/bay sprigs.
 * Bounded within `[-0.28, +0.28] x [-0.28, +0.28]`, height `~0.35 m`.
 */
export function buildSuburaBreadBasketPropGeo(): BufferGeometry {
  const g = new TgGeoBuilder();

  // Base foot ring + 3 flared woven osier basket courses grounded at y = 0.000
  addOutwardCylinder(g, 0, 0.0, 0, 0.145, 0.155, 0.028, SUBURA_PALETTE.osierDark, 16);
  addOutwardCylinder(g, 0, 0.026, 0, 0.155, 0.188, 0.058, SUBURA_PALETTE.osierGold, 16);
  addOutwardCylinder(g, 0, 0.082, 0, 0.186, 0.214, 0.058, SUBURA_PALETTE.osierDark, 16);
  addOutwardCylinder(g, 0, 0.138, 0, 0.212, 0.236, 0.056, SUBURA_PALETTE.osierGold, 16);

  // 12 vertical willow upright ribs tracing the flared basket profile
  const ribCount = 12;
  for (let i = 0; i < ribCount; i++) {
    const a = (i / Math.max(1, ribCount)) * Math.PI * 2;
    const ca = Math.cos(a);
    const sa = Math.sin(a);
    g.limb(
      [ca * 0.154, 0.014, sa * 0.154],
      [ca * 0.236, 0.194, sa * 0.236],
      0.008,
      0.009,
      i % 2 === 0 ? SUBURA_PALETTE.osierRim : SUBURA_PALETTE.osierDark,
      6
    );
  }

  // Thick braided willow rim coil around basket lip
  const rimSegs = 16;
  const rimR = 0.236;
  const rimY = 0.196;
  for (let i = 0; i < rimSegs; i++) {
    const a0 = (i / Math.max(1, rimSegs)) * Math.PI * 2;
    const a1 = ((i + 1) / Math.max(1, rimSegs)) * Math.PI * 2;
    g.limb(
      [Math.cos(a0) * rimR, rimY, Math.sin(a0) * rimR],
      [Math.cos(a1) * rimR, rimY, Math.sin(a1) * rimR],
      0.014,
      0.014,
      SUBURA_PALETTE.osierRim,
      6
    );
  }

  // Twin curved carrying handles on +/-X
  for (const sx of [-1, 1] as const) {
    const hPts: [number, number, number][] = [
      [sx * 0.228, 0.192, -0.068],
      [sx * 0.258, 0.242, -0.036],
      [sx * 0.264, 0.256, 0.0],
      [sx * 0.258, 0.242, 0.036],
      [sx * 0.228, 0.192, 0.068],
    ];
    for (let i = 0; i < hPts.length - 1; i++) {
      g.limb(hPts[i], hPts[i + 1], 0.012, 0.012, SUBURA_PALETTE.osierDark, 6);
    }
  }

  // Flour-dusted flax bakery cloth (`mappa`) lining the basket & draping over front/back lips
  addOutwardCylinder(g, 0, 0.168, 0, 0.214, 0.224, 0.034, SUBURA_PALETTE.linenCream, 16);
  for (const sz of [-1, 1] as const) {
    g.box(0, 0.132, sz * 0.228, 0.18, 0.072, 0.022, SUBURA_PALETTE.linenCream, sz * 0.08);
    g.box(0, 0.124, sz * 0.236, 0.172, 0.016, 0.014, SUBURA_PALETTE.saffronMitra, sz * 0.08);
    g.box(0.06, 0.145, sz * 0.222, 0.07, 0.056, 0.018, SUBURA_PALETTE.linenFold, -sz * 0.22);
  }

  // 5 warm scored `panis quadratus` hearth loaves nested in the cloth-lined basket
  const loaves: readonly [x: number, y: number, z: number, r: number, rot: number][] = [
    [-0.082, 0.194, 0.062, 0.078, 0.25],
    [0.086, 0.196, 0.054, 0.076, 0.72],
    [-0.076, 0.194, -0.074, 0.075, 1.15],
    [0.082, 0.195, -0.068, 0.076, 0.44],
    [0.0, 0.246, 0.004, 0.084, 0.12],
  ];
  for (const [lx, ly, lz, lr, lrot] of loaves) {
    addPanisQuadratusLoaf(g, lx, ly, lz, lr, lrot);
  }

  // Aromatic rosemary & bay leaf sprigs tucked beside the loaves
  addOutwardPuff(g, -0.155, 0.225, 0.008, 0.034, 0.022, 0.044, SUBURA_PALETTE.herbGreen, 3);
  addOutwardPuff(g, 0.158, 0.228, -0.012, 0.032, 0.024, 0.042, SUBURA_PALETTE.herbBright, 7);
  addOutwardPuff(g, 0.012, 0.232, 0.148, 0.038, 0.02, 0.028, SUBURA_PALETTE.herbGreen, 11);

  return g.build();
}

/**
 * 3D Tiny Glade gouache prop for `roman-plebeian-m` (Subura Pistor & Guild Artisan):
 * Pine-pitched Campanian olive-oil/wine `amphora` seated in a mortised oak cradle,
 * paired with a stave-built iron-hooped `modius` grain measure brimming with spelt
 * and a leaning ash-wood baker's oven peel (`pala furnaria`).
 * Grounded at `y = 0`, bounded within `[-0.36, +0.36] x [-0.26, +0.26]`, height `~1.16 m`.
 */
export function buildSuburaPitchedAmphoraPropGeo(): BufferGeometry {
  const g = new TgGeoBuilder();

  // Mortised oak amphora tripod-ring cradle grounded flush at y = 0.000
  const ampX = -0.06;
  const ampZ = 0.0;
  for (const ang of [0, Math.PI * 0.5] as const) {
    g.box(ampX, 0.0, ampZ, 0.3, 0.038, 0.056, SUBURA_PALETTE.darkTimber, ang);
  }
  const cradlePosts = 4;
  for (let i = 0; i < cradlePosts; i++) {
    const a = (i / Math.max(1, cradlePosts)) * Math.PI * 2 + Math.PI * 0.25;
    const px = ampX + Math.cos(a) * 0.125;
    const pz = ampZ + Math.sin(a) * 0.125;
    g.box(px, 0.036, pz, 0.042, 0.175, 0.042, SUBURA_PALETTE.agedOak, a);
  }
  addOutwardCylinder(g, ampX, 0.185, ampZ, 0.145, 0.145, 0.036, SUBURA_PALETTE.agedOak, 12);

  // Multi-profile Campanian terracotta amphora (foot umbo -> ovoid belly -> titulus band -> neck -> lip)
  const ampProfile: readonly [y: number, r: number, col: string][] = [
    [0.035, 0.028, SUBURA_PALETTE.terracottaShade],
    [0.14, 0.072, SUBURA_PALETTE.terracottaShade],
    [0.32, 0.158, SUBURA_PALETTE.terracotta],
    [0.54, 0.186, SUBURA_PALETTE.linenCream], // Painted cream titulus pictus shoulder band
    [0.65, 0.172, SUBURA_PALETTE.terracotta],
    [0.74, 0.074, SUBURA_PALETTE.terracotta],
    [0.88, 0.066, SUBURA_PALETTE.terracotta],
    [0.94, 0.094, SUBURA_PALETTE.terracottaShade],
  ];
  for (let i = 0; i < ampProfile.length - 1; i++) {
    const [y0, r0, col] = ampProfile[i];
    const [y1, r1] = ampProfile[i + 1];
    addOutwardCylinder(g, ampX, y0, ampZ, r0, r1, Math.max(0.01, y1 - y0), col, 14);
  }

  // Crimson guild annona stamp centered on painted shoulder band + pine-pitch collar, cork & wax seal
  g.box(ampX, 0.575, ampZ + 0.182, 0.056, 0.042, 0.012, SUBURA_PALETTE.madderClavi);
  addOutwardCylinder(g, ampX, 0.935, ampZ, 0.068, 0.058, 0.032, SUBURA_PALETTE.pinePitch, 12);
  addOutwardCylinder(g, ampX, 0.962, ampZ, 0.048, 0.042, 0.038, SUBURA_PALETTE.corkTan, 10);
  addOutwardCylinder(g, ampX, 0.996, ampZ, 0.026, 0.022, 0.014, SUBURA_PALETTE.waxSealRed, 10);

  // Twin graceful multi-segment arched amphora handles
  for (const sx of [-1, 1] as const) {
    const handlePts: [number, number, number][] = [
      [ampX + sx * 0.066, 0.87, ampZ],
      [ampX + sx * 0.162, 0.84, ampZ],
      [ampX + sx * 0.178, 0.72, ampZ],
      [ampX + sx * 0.146, 0.62, ampZ],
    ];
    for (let i = 0; i < handlePts.length - 1; i++) {
      g.limb(handlePts[i], handlePts[i + 1], 0.018, 0.016, SUBURA_PALETTE.terracottaShade, 6);
    }
  }

  // Stave-built iron-hooped `modius` grain measure brimming with golden spelt wheat at +X
  const modX = 0.21;
  const modZ = 0.06;
  addOutwardCylinder(g, modX, 0.0, modZ, 0.118, 0.128, 0.24, SUBURA_PALETTE.agedOak, 14);
  for (const hy of [0.035, 0.185] as const) {
    addOutwardCylinder(g, modX, hy, modZ, 0.128, 0.132, 0.022, SUBURA_PALETTE.ironBand, 14);
  }
  addOutwardCylinder(g, modX, 0.235, modZ, 0.118, 0.072, 0.048, SUBURA_PALETTE.speltGrain, 12);
  addOutwardCylinder(g, modX, 0.28, modZ, 0.072, 0.015, 0.024, SUBURA_PALETTE.speltGrain, 10);

  // Leaning ash-wood baker's oven peel (`pala furnaria`) set cleanly behind modius (> 4 cm clearance)
  g.limb([0.16, 0.24, -0.15], [0.25, 1.15, -0.2], 0.017, 0.015, SUBURA_PALETTE.agedOak, 8);
  g.box(0.15, 0.02, -0.145, 0.165, 0.24, 0.024, SUBURA_PALETTE.darkTimber, 0.22);
  g.box(0.148, 0.0, -0.145, 0.158, 0.045, 0.016, SUBURA_PALETTE.hearthChar, 0.22);

  return g.build();
}

/**
 * 3D Tiny Glade gouache prop for `roman-merchant-m` (Mercatus & Horrea Guild Merchant):
 * Timber & travertine market tally block grounded at `y = 0`, topped by an open hinged
 * boxwood wax `tabula` diptych with bronze `stilus`, a hanging Roman bronze `statera`
 * steelyard balance with pan & counterweight, a leather `marsupium` coin pouch, and
 * a miniature sealed sample oil flask.
 * Grounded at `y = 0`, bounded within `[-0.34, +0.34] x [-0.24, +0.24]`, height `~0.62 m`.
 */
export function buildSuburaMerchantLedgerPropGeo(): BufferGeometry {
  const g = new TgGeoBuilder();

  // Mortised oak market tally trestle + travertine counter slab grounded at y = 0.000
  for (const sx of [-1, 1] as const) {
    g.box(sx * 0.22, 0.0, 0, 0.056, 0.26, 0.32, SUBURA_PALETTE.darkTimber);
  }
  g.box(0, 0.09, 0, 0.44, 0.042, 0.06, SUBURA_PALETTE.agedOak);
  g.box(0, 0.26, 0, 0.58, 0.046, 0.36, SUBURA_PALETTE.travertineSlab);

  // Hinged boxwood wax `tabula` account diptych (left & right leaves + dark beeswax + tally rows)
  const deckY = 0.306;
  const tabX = -0.11;
  const tabZ = 0.03;
  for (const leaf of [-1, 1] as const) {
    const lx = tabX + leaf * 0.072;
    g.box(lx, deckY, tabZ, 0.132, 0.018, 0.176, SUBURA_PALETTE.boxwood, leaf * 0.06);
    g.box(lx, deckY + 0.014, tabZ, 0.104, 0.008, 0.146, SUBURA_PALETTE.beeswaxDark, leaf * 0.06);
    for (let row = -2; row <= 2; row++) {
      g.box(lx, deckY + 0.02, tabZ + row * 0.024, 0.076, 0.004, 0.006, SUBURA_PALETTE.waxScript, leaf * 0.06);
    }
  }
  for (const hz of [-0.048, 0.048] as const) {
    g.box(tabX, deckY + 0.006, tabZ + hz, 0.028, 0.014, 0.016, SUBURA_PALETTE.calceiLeather);
  }

  // Pointed bronze `stilus` resting diagonally across right tablet leaf
  g.limb([tabX + 0.02, deckY + 0.028, tabZ - 0.058], [tabX + 0.125, deckY + 0.026, tabZ + 0.068], 0.007, 0.003, SUBURA_PALETTE.bronzeFibula, 6);

  // Roman bronze `statera` steelyard stand, graduated beam, hanging pan & sliding weight
  const stX = 0.17;
  const stZ = -0.05;
  addOutwardCylinder(g, stX, deckY, stZ, 0.046, 0.032, 0.024, SUBURA_PALETTE.agedBronze, 10);
  g.limb([stX, deckY + 0.02, stZ], [stX, deckY + 0.28, stZ], 0.012, 0.009, SUBURA_PALETTE.agedBronze, 8);
  g.limb([stX - 0.12, deckY + 0.265, stZ], [stX + 0.135, deckY + 0.282, stZ], 0.007, 0.006, SUBURA_PALETTE.bronzeFibula, 6);
  const panX = stX - 0.105;
  for (const cz of [-0.032, 0.032] as const) {
    g.limb([panX, deckY + 0.266, stZ], [panX, deckY + 0.125, stZ + cz], 0.0035, 0.0035, SUBURA_PALETTE.agedBronze, 5);
  }
  addOutwardCylinder(g, panX, deckY + 0.11, stZ, 0.042, 0.058, 0.018, SUBURA_PALETTE.bronzeFibula, 12);
  g.limb([stX + 0.092, deckY + 0.278, stZ], [stX + 0.092, deckY + 0.215, stZ], 0.0035, 0.0035, SUBURA_PALETTE.agedBronze, 5);
  addOutwardCylinder(g, stX + 0.092, deckY + 0.175, stZ, 0.014, 0.026, 0.028, SUBURA_PALETTE.agedBronze, 10);
  addOutwardCylinder(g, stX + 0.092, deckY + 0.202, stZ, 0.026, 0.012, 0.016, SUBURA_PALETTE.bronzeFibula, 10);

  // Gathered oiled-leather `marsupium` coin pouch & stacked bronze/gold coins
  const purseX = 0.09;
  const purseZ = 0.085;
  addOutwardCylinder(g, purseX, deckY, purseZ, 0.042, 0.048, 0.042, SUBURA_PALETTE.marsupiumHide, 12);
  addOutwardCylinder(g, purseX, deckY + 0.04, purseZ, 0.048, 0.024, 0.032, SUBURA_PALETTE.marsupiumHide, 12);
  addOutwardCylinder(g, purseX, deckY + 0.068, purseZ, 0.026, 0.034, 0.022, SUBURA_PALETTE.beltUmber, 10);
  addOutwardCylinder(g, purseX + 0.072, deckY, purseZ + 0.012, 0.016, 0.016, 0.026, SUBURA_PALETTE.goldCoin, 10);
  addOutwardCylinder(g, purseX + 0.098, deckY, purseZ - 0.014, 0.015, 0.015, 0.014, SUBURA_PALETTE.bronzeFibula, 10);

  // Sample terracotta olive-oil flask tucked at back-left corner (clears tablet leaf cleanly)
  addOutwardAmphora(g, -0.235, deckY, -0.118, 0.22, SUBURA_PALETTE.terracotta);

  return g.build();
}

export const SUBURA_ARTISAN_PROP_BUILDERS: Record<string, () => BufferGeometry> = {
  "roman-plebeian-f": buildSuburaBreadBasketPropGeo,
  "roman-plebeian-m": buildSuburaPitchedAmphoraPropGeo,
  "roman-merchant-m": buildSuburaMerchantLedgerPropGeo,
};

// ---------------------------------------------------------------------------
// Central Tiny Glade Art Database — Character Wardrobe Shard U14
// ---------------------------------------------------------------------------
export const CHAR_SHARD_U14: CharacterWardrobeBlueprint[] = [
  {
    meta: {
      id: "character:rome:u14-aurelia-severa-baker",
      title: "Aurelia Severa — Subura Baker & Bread-Seller",
      latinName: "Pistrix Suburana (Corpus Pistorum)",
      category: "character",
      culture: "roman",
      eraSpan: [-168, 476],
      landmarkIds: ["a3-eurysaces", "a3-forum-augustus", "a3-porticus-liviae", "a2-emporium"],
      dimensionsM: [0.64, 0.5, 1.47],
      materials: [
        "Woad-dyed homespun wool tunica (roughness 0.89)",
        "Saffron-dyed linen mitra kerchief with woad-indigo fillet band",
        "Flour-dusted unbleached flax bakery apron",
        "Oiled calfskin strapped soleae sandals",
        "Woven osier qualus bread-basket & scored panis quadratus loaves",
      ],
      tinyGladeDetails: [
        "Minkowski 3-zone C1 saffron-gold mitra kerchief (#cc882e) with woad-indigo fillet (#385575) & tucked nape knot clearing beveled R15 cylinder head by >= +9 mm",
        "Espresso front temple curls and low nape ringlets (#241610) framing 3D relief eyes, catchlights, rosy cheeks & curved smile",
        "Woad-blue wool tunica (#587591) with golden-ochre geometric collar & hem border (#d8a254) and woven zona cord",
        "Flour-dusted unbleached flax work apron (#e8dec9) with #3b263e plum waist-fold AO & Subura cobble lower-hem patina",
        "Two-handed woven osier bread-basket heaped with 8-wedge scored panis quadratus loaves and fresh herb sprigs",
      ],
      historicalSources: [
        "Mused Rome 320 CE Resident Guide: Aurelia Severa, baker on the Clivus Suburanus (`public/worlds/cities/tours/rome.json`)",
        "CIL VI.1958 — Tomb and bakery frieze of M. Vergilius Eurysaces, pistor redemptor (Porta Maggiore, c. 30 BCE)",
        "Codex Theodosianus 14.3 (De pistoribus et catabolensibus) — corpus pistorum & panis gradilis state bread dole",
        "Pliny the Elder, Naturalis Historia 18.107-108 (Roman public bakers and flour milling)",
        "Pompeii Pistrinum of Modestus (Regio VII.1.36) & carbonized panis quadratus (MANN inv. 84596, 79 CE)",
        "Platner-Ashby (1929) & LTUR IV (Steinby) s.v. Subura, Clivus Suburanus; Lanciani FUR sheets 22-23",
        "K. Olson (2008), Dress and the Roman Woman — working tunica, saffron mitra & natural plant dyes",
      ],
      districtTag: "Subura (Regio IV · Clivus Suburanus)",
      audit: {
        passed: true,
        auditedBy: "critic-c16",
        vertexCount: 6612,
        triangleCount: 2204,
        zeroNaN: true,
        grounded: true,
        footprintBounded: true,
        tinyGladeScore: 9,
        notes: "Upgraded qualus bread-basket, 5 scored panis quadratus loaves, cloth liner, and herb sprigs to watertight outward-CCW geometry grounded flush at y = 0.000 m; verified Aurelia Severa tour provenance and rome.json landmark IDs.",
      },
    },
    musedCharacterId: "roman-plebeian-f",
    r15RoleId: "aquaria",
    body: "female",
    socialClass: "plebeian",
    garmentSummary:
      "Working Subura baker's ensemble worn by Aurelia Severa: calf-length woad-blue homespun wool tunica trimmed with golden-ochre geometric borders and cinched by a woven zona cord, layered with a flour-dusted unbleached flax apron, crowned by a seamless saffron-gold linen mitra kerchief tied at the nape over espresso temple curls, and grounded on oiled leather soleae.",
    palette: {
      tunicHex: SUBURA_PALETTE.woadTunic,
      overgarmentHex: SUBURA_PALETTE.flourApron,
      trimHex: SUBURA_PALETTE.ochreTrim,
      headwearHex: SUBURA_PALETTE.saffronMitra,
      footwearHex: SUBURA_PALETTE.soleaeBrown,
      hairHex: SUBURA_PALETTE.espressoHair,
    },
    signatureProp:
      "Woven osier qualus bread-basket lined with a saffron-edged flax cloth and heaped with warm 8-wedge scored panis quadratus loaves (plus terracotta hydria for dough water)",
    haunts: [
      "a5-subura-empire", "a5-clivus-suburanus", "a3-forum-augustus",
      "a3-porticus-liviae", "a2-emporium", "a-forum-square", "a3-lateran-baptistery",
    ],
  },
  {
    meta: {
      id: "character:rome:u14-subura-pistor-artisan",
      title: "Subura Pistor & Guild Artisan (Aurelius Felix)",
      latinName: "Pistor Redemptor et Faber Suburanus",
      category: "character",
      culture: "roman",
      eraSpan: [-200, 476],
      landmarkIds: ["a3-eurysaces", "a2-horrea-galbae", "a2-monte-testaccio", "a2-insula-aracoeli"],
      dimensionsM: [0.66, 0.56, 1.55],
      materials: [
        "Madder-sienna coarse wool tunica with rolled working cuffs (roughness 0.89)",
        "Flour-dusted coarse unbleached linen bib apron with stitched front pocket",
        "Deep woad-indigo woven linen fascia sweatband",
        "Oiled ox-hide waist belt & strapped leather soleae",
        "Pine-pitched Campanian terracotta amphora & ash-wood oven peel",
      ],
      tinyGladeDetails: [
        "Deep-nape curly espresso R15 hair cap (#241610) encircled by a conformal woad-indigo linen fascia sweatband (#385575) with knotted nape tails",
        "Madder-sienna working wool tunica (#a85838) with rolled forearm sleeves, sun-bleached chalk shoulders & #3b263e plum waist-crease AO",
        "Conformal coarse-linen workshop bib apron (#dfd3be) with twin neck tie straps, back waist bow, stitched tally pocket & flour/press patina",
        "Strapped dark-leather soleae (#4a3020) anchored flush at y = 0.000 m with basalt-cobble & millstone dust wear",
        "Two-handed pine-pitched terracotta oil/wine amphora (#c46843) with cork stopper, crimson wax stamp & guild dipinto band",
      ],
      historicalSources: [
        "CIL VI.1958 — Tomb of Eurysaces the baker at Porta Maggiore (frieze of kneading vats, donkey mills & oven work)",
        "Ostia Caseggiato dei Molini (Regio I.iii.1) & Pompeii Pistrinum (Regio VII.1.36) — urban baker-miller tabernae",
        "Vitruvius, De Architectura 10.5.2 (rotary grain-milling apparatus)",
        "Martial, Epigrams 2.17, 7.31, 12.18 & Juvenal, Satires 3.5, 11.51 (Subura workshops & Clivus Suburanus trades)",
        "Platner-Ashby (1929) & LTUR IV s.v. Subura; Claridge, Rome (2nd ed., 2010); Lanciani FUR sheets 22-23, 40",
      ],
      districtTag: "Subura & Emporium (Regiones IV · XIII)",
      audit: {
        passed: true,
        auditedBy: "critic-c16",
        vertexCount: 3060,
        triangleCount: 1020,
        zeroNaN: true,
        grounded: true,
        footprintBounded: true,
        tinyGladeScore: 9,
        notes: "Upgraded Campanian amphora, oak cradle ring, and iron-hooped spelt modius to watertight outward-CCW winding and shifted leaning pala furnaria oven peel cleanly behind modius (> 4 cm clearance) inside [-0.36, +0.36] x [-0.26, +0.26] m.",
      },
    },
    musedCharacterId: "roman-plebeian-m",
    r15RoleId: "cellarius",
    body: "male",
    socialClass: "artisan",
    garmentSummary:
      "Hard-wearing Subura baker-miller and guild workshop kit: knee-length madder-sienna coarse wool tunica with rolled sleeves, tied flour-dusted coarse-linen bib apron with stitched front pocket and back bow, deep woad-indigo linen fascia headband keeping sweat and mill dust from the brow, and strapped leather soleae.",
    palette: {
      tunicHex: SUBURA_PALETTE.madderSiennaTunic,
      overgarmentHex: SUBURA_PALETTE.coarseLinenApron,
      trimHex: SUBURA_PALETTE.beltUmber,
      headwearHex: SUBURA_PALETTE.woadFascia,
      footwearHex: SUBURA_PALETTE.darkSoleae,
      hairHex: SUBURA_PALETTE.espressoHair,
    },
    signatureProp:
      "Two-handed pine-pitched Campanian terracotta oil/wine amphora with wax seal (paired at the bakehouse with an iron-hooped spelt modius and ash-wood pala oven peel)",
    haunts: [
      "a5-subura-empire", "a5-clivus-suburanus", "a5-argiletum",
      "a3-eurysaces", "a2-horrea-galbae", "a2-emporium", "a2-monte-testaccio",
    ],
  },
  {
    meta: {
      id: "character:rome:u14-mercatus-guild-merchant",
      title: "Mercatus & Horrea Guild Merchant",
      latinName: "Negotiator Annonae et Mercator",
      category: "character",
      culture: "roman",
      eraSpan: [-193, 476],
      landmarkIds: [
        "a3-trajan-markets", "a3-macellum-liviae", "a-horrea-agrippiana",
        "a2-arcus-argentariorum", "a2-emporium",
      ],
      dimensionsM: [0.66, 0.52, 1.53],
      materials: [
        "Bleached ecru combed-wool tunica with continuous madder-red clavi",
        "Conformal madder-rust wool sagum cloak with dark-madder selvedge",
        "Cast-bronze penannular fibula brooch & frame belt buckle",
        "Oiled ox-hide marsupium purse, iron clavis Laconica key & closed calcei",
        "Boxwood wax tabula diptych, bronze stilus & statera steelyard balance",
      ],
      tinyGladeDetails: [
        "Bleached ecru combed-wool tunica (#eadec9) with slope-matched continuous madder-crimson clavi (#9e3c32) across UpperTorso, LowerTorso & skirt panels",
        "Conformal rounded-rectangle madder-rust wool sagum cloak (#8f4b32) with dark-madder border (#5e251d) and sculpted 3D bronze penannular fibula (#cc9a48)",
        "Gathered leather marsupium coin pouch at right hip and forged iron horreum slide-key (clavis Laconica) on bronze ring at left hip",
        "Closed oiled-leather calcei (#4a2e1f) with stitched vamp welt & basalt paving mud patina flush at y = 0.000 m",
        "Hinged boxwood wax tabula account diptych with incised Roman tally lines, pointed bronze stilus & bronze statera steelyard",
      ],
      historicalSources: [
        "R. Meneghini (2009), I Fori Imperiali e i Mercati di Traiano — Mercatus Traiani tabernae & Via Biberatica",
        "CIL VI.1035 — Arcus Argentariorum dedicated by cattle merchants and moneychangers in the Forum Boarium (204 CE)",
        "E. Rodríguez Almeida (1984), Il Monte Testaccio — Baetican Dressel 20 oil amphorae, tituli picti & annona merchants",
        "Livy 35.10.12 & 41.27.8 — Foundation of the Tiber Emporium & Porticus Aemilia (193-174 BCE)",
        "Platner-Ashby (1929) & LTUR III s.v. Horrea Agrippiana, Horrea Galbana, Macellum Liviae; Claridge, Rome (2010)",
        "Vitruvius, De Architectura 6.5.2 (commercial tabernae and urban merchant houses); Lanciani FUR sheets 22, 29, 40",
      ],
      districtTag: "Mercatus Traiani, Velabrum & Emporium",
      audit: {
        passed: true,
        auditedBy: "critic-c16",
        vertexCount: 2874,
        triangleCount: 958,
        zeroNaN: true,
        grounded: true,
        footprintBounded: true,
        tinyGladeScore: 9,
        notes: "Upgraded bronze statera steelyard pan/weight, leather marsupium purse, coin stacks, and sample oil amphora to watertight outward-CCW winding; verified y = 0.000 trestle grounding, zero prop overlap, and CIL VI.1035 / rome.json provenance.",
      },
    },
    musedCharacterId: "roman-merchant-m",
    r15RoleId: "vilicus",
    body: "male",
    socialClass: "citizen",
    garmentSummary:
      "Prosperous Roman grain, oil, and cloth guild merchant (negotiator) outfitted in a bleached ecru wool tunica woven with narrow madder-red clavi, a conformal madder-rust wool sagum cloak pinned at the right shoulder by a cast-bronze penannular fibula, an ox-hide belt hung with a gathered marsupium coin pouch and iron warehouse slide-key, and closed leather calcei.",
    palette: {
      tunicHex: SUBURA_PALETTE.ecruTunic,
      overgarmentHex: SUBURA_PALETTE.madderSagum,
      trimHex: SUBURA_PALETTE.madderClavi,
      headwearHex: SUBURA_PALETTE.bronzeFibula,
      footwearHex: SUBURA_PALETTE.calceiLeather,
      hairHex: SUBURA_PALETTE.chestnutHair,
    },
    signatureProp:
      "Hinged boxwood wax tabula account diptych & pointed bronze stilus (paired at market stalls with a bronze statera steelyard balance, marsupium purse & sample oil amphora)",
    haunts: [
      "a3-trajan-markets", "a3-macellum-liviae", "a-horrea-agrippiana",
      "a2-arcus-argentariorum", "a2-emporium", "a5-velabrum-empire", "a5-vicus-tuscus",
    ],
  },
];
