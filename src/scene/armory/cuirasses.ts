// The five body armours. The torso piece is in chest-bone space (the tunic torso spans y -0.0125..0.4025,
// about 0.36 wide by 0.19 deep, front toward +Z); each shoulder piece is in its shoulder-bone space
// (the upper arm hangs from y +0.032 to -0.193, 0.128 x 0.132 in section). The wearer's torso is swapped
// for the plain tunic one (see `setWornGear`), so every piece fits 12 to 20 mm off the body.
import * as THREE from "three";
import type { ChestArmorId } from "@/components/rome-hud/combatCatalog";
import { BoneGeometryBuilder, sampleRoundedRectContour } from "../romanCharacterRig";
import {
  aimY,
  clamp,
  col,
  finishGeometry,
  GearSculptor,
  lerp,
  MAT_BRONZE,
  MAT_LEATHER,
  MAT_MAIL,
  MAT_METAL,
  MAT_TEXTILE,
  PAL,
  smoothstep,
  toneHex,
  torsoNormal,
  torsoPoint,
  vnoise,
  type V3,
} from "./gearKit";

export interface ChestArmorGeos {
  torso: THREE.BufferGeometry;
  shoulderL: THREE.BufferGeometry;
  shoulderR: THREE.BufferGeometry;
}

const ARM_HW = 0.064;
const ARM_HD = 0.066;
const ARM_CORNER = 0.02;

/** A point round the upper arm (shoulder space): u 0 front, 0.25 the side toward +X. */
function armPoint(u: number, y: number, offset: number, out: THREE.Vector3): THREE.Vector3 {
  const [x, z, nx, nz] = sampleRoundedRectContour(u, ARM_HW, ARM_HD, ARM_CORNER);
  return out.set(x + nx * offset, y, z + nz * offset);
}
function armNormal(u: number): V3 {
  const [, , nx, nz] = sampleRoundedRectContour(u, ARM_HW, ARM_HD, ARM_CORNER);
  return [nx, 0, nz];
}

const tp = new THREE.Vector3();
function tpt(s: number, y: number, off: number): V3 {
  torsoPoint(s, y, off, tp);
  return [tp.x, tp.y, tp.z];
}

/** A band of strap lying round the torso between two contour positions at a height that may vary. */
function torsoStrap(g: GearSculptor, s0: number, s1: number, yFn: (t: number) => number, off: number, width: number, thick: number, color: string, mat: number, samples = 14): void {
  const pts: V3[] = [];
  for (let i = 0; i <= samples; i++) pts.push(tpt(lerp(s0, s1, i / samples), yFn(i / samples), off));
  g.ribbon(pts, (t) => torsoNormal(lerp(s0, s1, t), yFn(t)), width, thick, { color, materialType: mat, plumMask: 0.2, samples, polyline: true });
}

/** The wool scarf at the neck that keeps the collar plates from chafing: a twisted roll, knotted in front. */
function focale(g: GearSculptor, color: string): void {
  const n = 26;
  const pts: V3[] = [];
  for (let i = 0; i <= n + 2; i++) {
    const a = (i / n) * Math.PI * 2;
    pts.push([Math.sin(a) * 0.082, 0.412 + 0.006 * Math.cos(a) + 0.004 * Math.sin(a * 3), Math.cos(a) * 0.072 + 0.004]);
  }
  g.cord(pts, (t) => 0.0215 + 0.003 * Math.sin(t * Math.PI * 22), {
    color,
    topColor: toneHex(color, 0.05),
    bottomColor: toneHex(color, -0.08),
    materialType: MAT_TEXTILE,
    segs: 40,
    sides: 6,
    plumMask: 0.3,
    bottomCreaseAO: 0.4,
  });
  g.blob([0, 0.404, 0.082], [0.02, 0.016, 0.014], { color: toneHex(color, 0.03), materialType: MAT_TEXTILE, segs: 8, plumMask: 0.3 });
  for (const sx of [-1, 1] as const) {
    g.ribbon(
      [
        [sx * 0.006, 0.4, 0.09],
        [sx * 0.02, 0.372, 0.108],
        [sx * 0.026, 0.338, 0.112],
      ],
      [0, 0.2, 1],
      0.026,
      0.006,
      { color: toneHex(color, sx * 0.02), materialType: MAT_TEXTILE, plumMask: 0.3, samples: 6 }
    );
  }
}

/** Short hanging tabs (pteryges) along the torso's lower edge or an arm: leather or stiffened linen. */
function tabsRound(
  g: GearSculptor,
  at: (u: number, y: number, off: number) => V3,
  nrm: (u: number) => V3,
  o: { count: number; u0: number; u1: number; yTop: number; len: number; width: number; off: number; color: string; edge: string; mat: number; flare?: number; tip?: string; stagger?: number }
): void {
  for (let i = 0; i < o.count; i++) {
    const u = lerp(o.u0, o.u1, (i + 0.5) / o.count);
    const len = o.len * (1 + (g.rnd() - 0.5) * 0.08) - (o.stagger ?? 0) * (i % 2);
    const flare = o.flare ?? 0.012;
    const n0 = nrm(u);
    const top = at(u, o.yTop, o.off);
    const mid = at(u, o.yTop - len * 0.5, o.off + flare * 0.5);
    const bot = at(u, o.yTop - len, o.off + flare);
    g.ribbon([top, mid, bot], n0, o.width, 0.0055, { color: g.tone(o.color, 0.03), materialType: o.mat, plumMask: 0.3, samples: 3, crown: 0.15 });
    // the bound edge shows as a darker tip, and officers' tabs end in a metal stud or fringe
    const tipP: V3 = [bot[0] + n0[0] * 0.004, bot[1] + 0.008, bot[2] + n0[2] * 0.004];
    if (o.tip) g.rivet(tipP, n0, o.width * 0.24, { color: o.tip, topColor: PAL.brassBright, materialType: MAT_BRONZE, plumMask: 0.1 });
    g.slab(o.width, 0.007, 0.007, { color: o.edge, materialType: o.mat, pos: [bot[0] + n0[0] * 0.002, bot[1] + 0.0035, bot[2] + n0[2] * 0.002], rot: [0, Math.atan2(n0[0], n0[2]), 0], plumMask: 0.3 });
  }
}

interface ScaleFieldSpec {
  rows: number;
  cols: number;
  /** v of the lowest and highest row centres */
  v0: number;
  v1: number;
  /** each scale's height as a multiple of the row pitch (overlap) */
  lap: number;
  offTop: number;
  offTip: number;
  colors: readonly string[];
  /** a different metal every nth scale (tinned scales among bronze) */
  accentEvery?: number;
  accent?: string;
  mat: number;
  u0?: number;
  u1?: number;
}

/**
 * Scale armour: every scale its own little plate with a rib, lapped over the row below and half a
 * scale across from it, each a slightly different metal.
 */
function scaleField(g: GearSculptor, surf: (u: number, v: number, off: number, out: THREE.Vector3) => void, s: ScaleFieldSpec): void {
  const pos: number[] = [];
  const bev: number[] = [];
  const crease: number[] = [];
  const tint: number[] = [];
  const idx: number[] = [];
  const p = new THREE.Vector3();
  const u0 = s.u0 ?? 0;
  const u1 = s.u1 ?? 1;
  const pitchV = (s.v1 - s.v0) / Math.max(1, s.rows - 1);
  const du = (u1 - u0) / s.cols;
  const palette = s.colors.map((h) => col(h));
  const accent = s.accent ? col(s.accent) : null;
  // rows: [v offset in pitches, width factor, offset blend 0 top..1 tip, bevel, crease]
  const prof: readonly (readonly [number, number, number, number, number])[] = [
    [0.5 * s.lap, 0.94, 0.0, 0.05, -0.75],
    [-0.22 * s.lap, 1.0, 0.8, 0.4, 0],
    [-0.5 * s.lap, 0.5, 1.0, 1.0, 0],
  ];
  for (let r = 0; r < s.rows; r++) {
    const vc = s.v0 + pitchV * r;
    for (let c = 0; c < s.cols; c++) {
      const uc = u0 + du * (c + (r % 2 ? 0.5 : 0) + 0.5);
      if (uc > u1 + du * 0.25) continue;
      const base = pos.length / 3;
      const pick = palette[Math.floor(g.rnd() * palette.length)];
      const isAccent = accent && s.accentEvery && (c * 7 + r * 3) % s.accentEvery === 0;
      const tone = (isAccent ? accent! : pick).clone().multiplyScalar(0.92 + g.rnd() * 0.16);
      for (const [dvp, wf, ob, bv, cr] of prof) {
        for (let k = -1; k <= 1; k++) {
          const off = lerp(s.offTop, s.offTip, ob) + (k === 0 ? 0.0022 * (1 - ob * 0.5) : 0);
          surf(uc + k * du * 0.52 * wf, vc + dvp * pitchV, off, p);
          pos.push(p.x, p.y, p.z);
          bev.push(bv * (k === 0 ? 1 : 0.8));
          crease.push(cr);
          tint.push(tone.r, tone.g, tone.b);
        }
      }
      for (let rr = 0; rr < prof.length - 1; rr++) {
        for (let k = 0; k < 2; k++) {
          const a = base + rr * 3 + k;
          const b0 = a + 1;
          const d = a + 3;
          const c0 = d + 1;
          idx.push(a, d, b0, b0, d, c0);
        }
      }
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute("aBevelMask", new THREE.Float32BufferAttribute(bev, 1));
  geo.setAttribute("aCrease", new THREE.Float32BufferAttribute(crease, 1));
  geo.setAttribute("aTint", new THREE.Float32BufferAttribute(tint, 3));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  g.b.addGeometry(geo, { color: s.colors[0], materialType: s.mat, plumMask: 0.2, brushStrength: 0.5 }, true);
}

/**
 * The shoulder is covered by bands of a dome whose pole points out along the arm's side: phi runs from
 * the front, over the top, to the back; psi from the neck side (negative) over the shoulder point (0)
 * and down the outside of the arm. A band between two psi values is one lame; inner lames lap outer ones.
 */
const DOME_Y = -0.02;
const DOME_RX = 0.11;
const DOME_RY = 0.09;
const DOME_RZ = 0.102;

function domePoint(side: 1 | -1, phi: number, psi: number, scale: number): V3 {
  // the band never closes to the pole: the outer lames stay broad and hang down the arm
  const c = Math.cos(psi * 0.78);
  const sink = 0.05 * smoothstep(0.55, 1.4, psi);
  return [side * DOME_RX * scale * Math.sin(psi), DOME_Y - sink + DOME_RY * scale * c * Math.sin(phi), DOME_RZ * scale * c * Math.cos(phi)];
}

function shoulderLame(
  g: GearSculptor,
  side: 1 | -1,
  o: {
    psi0: number;
    psi1: number;
    scale?: number;
    /** how far past the horizontal the band hangs in front and behind, radians */
    hang: number;
    color: string;
    bright: string;
    mat: number;
    thickness?: number;
    inner?: string;
    nu?: number;
    nv?: number;
    paint?: (u: number, v: number) => THREE.Color | null;
    crease?: (u: number, v: number) => number;
    relief?: (u: number, v: number) => number;
    edgeBevel?: number;
  }
): void {
  const sc = o.scale ?? 1;
  g.patch(
    o.nu ?? 16,
    o.nv ?? 3,
    (u, v, out) => {
      const phi = lerp(-o.hang, Math.PI + o.hang, u);
      const psi = lerp(o.psi0, o.psi1, v);
      const q = domePoint(side, phi, psi, sc + (o.relief ? o.relief(u, v) : 0));
      out.set(q[0], q[1], q[2]);
    },
    {
      color: o.color,
      topColor: o.bright,
      materialType: o.mat,
      thickness: o.thickness ?? 0.0045,
      innerColor: o.inner ?? PAL.leatherDark,
      flip: side > 0,
      plumMask: 0.15,
      edgeBevel: o.edgeBevel ?? 1.0,
      edgeWidth: 0.2,
      brushStrength: 0.6,
      paint: o.paint,
      crease: o.crease ?? ((_u, v) => -0.55 * (1 - smoothstep(0, 0.28, v))),
    }
  );
}

/** A rolled or bound edge along the outer rim of a shoulder band. */
function shoulderEdge(g: GearSculptor, side: 1 | -1, psi: number, hang: number, scale: number, r: number, color: string, bright: string, mat: number): void {
  const pts: V3[] = [];
  for (let i = 0; i <= 14; i++) pts.push(domePoint(side, lerp(-hang, Math.PI + hang, i / 14), psi, scale));
  g.cord(pts, r, { color, topColor: bright, materialType: mat, segs: 28, sides: 6, plumMask: 0.15, bevelBoost: 1.2 });
}

// --- lorica segmentata ------------------------------------------------------------------------------

function buildSegmentata(g: GearSculptor, gL: GearSculptor, gR: GearSculptor): void {
  const IRON = PAL.iron;
  // girth hoops: each laps the one below, each its own grey, the lower lip rubbed bright
  const hoops = 6;
  const y0 = -0.012;
  const pitch = 0.0425;
  for (let k = 0; k < hoops; k++) {
    const yb = y0 + k * pitch;
    const yt = yb + pitch + 0.008;
    const tone = g.tone(IRON, 0.05);
    const base = col(tone);
    const bright = col(PAL.ironBright);
    const dark = col(PAL.ironDark);
    g.patch(
      44,
      3,
      (u, v, out) => {
        const y = lerp(yb, yt, v);
        // the hoop bellies between its edges and its lower lip stands proud of the hoop beneath
        torsoPoint(u, y, 0.012 + 0.0085 * Math.pow(1 - v, 1.4) + 0.002 * Math.sin(Math.PI * v), out);
      },
      {
        color: tone,
        materialType: MAT_METAL,
        closeU: true,
        thickness: 0.004,
        innerColor: PAL.leatherDark,
        plumMask: 0.2,
        brushStrength: 0.6,
        bevel: (_u, v) => 0.12 + 0.85 * (1 - smoothstep(0, 0.3, v)),
        paint: (u, v) => base.clone().lerp(bright, vnoise(u * 9, k * 3.1, 5) * 0.25 + (1 - v) * 0.12).lerp(dark, smoothstep(0.6, 1, v) * 0.35),
        crease: (_u, v) => -0.7 * smoothstep(0.62, 1, v),
      }
    );
    // tie loops at the front opening, laced with a thong; hinges down the spine
    const ym = yb + pitch * 0.5;
    for (const sx of [-1, 1] as const) {
      const q = tpt(sx * 0.014, ym, 0.0185);
      g.ring(q, [1, 0, 0], 0.0062, 0.0021, { color: PAL.brass, materialType: MAT_BRONZE, plumMask: 0.1, sides: 5, segs: 9 });
      g.rivet(tpt(sx * 0.03, ym, 0.0175), [0, 0, 1], 0.0045, { color: PAL.brassBright, materialType: MAT_BRONZE, plumMask: 0.1 });
    }
    g.cord([tpt(-0.014, ym + 0.002, 0.021), tpt(0, ym - 0.004, 0.022), tpt(0.014, ym + 0.002, 0.021)], 0.0024, { color: PAL.leather, materialType: MAT_LEATHER, segs: 5, sides: 4, plumMask: 0.2 });
    g.box(0.03, 0.02, 0.005, 0.0015, { color: PAL.brass, topColor: PAL.brassBright, materialType: MAT_BRONZE, pos: tpt(0.5, ym, 0.0185), plumMask: 0.1, bevelBoost: 1.4 });
    g.rivet(tpt(0.488, ym, 0.021), [0, 0, -1], 0.0036, { color: PAL.brassBright, materialType: MAT_BRONZE, plumMask: 0.1 });
    g.rivet(tpt(0.512, ym, 0.021), [0, 0, -1], 0.0036, { color: PAL.brassBright, materialType: MAT_BRONZE, plumMask: 0.1 });
  }
  // the opening down the front shows as a dark seam
  g.box(0.006, hoops * pitch, 0.004, 0.001, { color: PAL.blackened, materialType: MAT_LEATHER, pos: [0, y0 + (hoops * pitch) / 2, tpt(0, 0.1, 0.0155)[2]], plumMask: 0.3 });

  // breast, back and collar plates: one band shaped to the neck, parted at front and back
  const yb = y0 + hoops * pitch - 0.004;
  const topY = (u: number): number => {
    const front = Math.exp(-Math.pow(Math.min(u, 1 - u) / 0.07, 2));
    const back = Math.exp(-Math.pow((u - 0.5) / 0.08, 2));
    return 0.398 - 0.05 * front - 0.022 * back;
  };
  const tone = g.tone(IRON, 0.02);
  const base = col(tone);
  g.patch(
    48,
    6,
    (u, v, out) => {
      const y = lerp(yb, topY(u), v);
      torsoPoint(u, y, 0.0165 + 0.003 * (1 - v) - 0.006 * smoothstep(0.75, 1, v), out);
    },
    {
      color: tone,
      materialType: MAT_METAL,
      closeU: true,
      thickness: 0.0045,
      innerColor: PAL.leatherDark,
      plumMask: 0.2,
      brushStrength: 0.6,
      bevel: (_u, v) => 0.12 + 0.8 * (1 - smoothstep(0, 0.16, v)) + 0.6 * smoothstep(0.86, 1, v),
      paint: (u, v) => base.clone().lerp(col(PAL.ironBright), vnoise(u * 7, v * 3, 9) * 0.3),
      crease: (u) => {
        // the plates part at the breastbone and the spine, and where breast plate meets back plate
        const f = Math.min(u, 1 - u);
        const seam = Math.min(f, Math.abs(u - 0.5), Math.abs(u - 0.25), Math.abs(u - 0.75));
        return -0.75 * (1 - smoothstep(0.0, 0.012, seam));
      },
    }
  );
  // the hinged buckle strap that closes the breast plates, and its twin behind
  for (const [s, zSign] of [
    [0, 1],
    [0.5, -1],
  ] as const) {
    const y = 0.3;
    torsoStrap(g, s - 0.04, s + 0.04, () => y, 0.021, 0.02, 0.004, PAL.leather, MAT_LEATHER, 6);
    g.buckle(tpt(s + 0.012, y, 0.0255), [0, 0, zSign], [zSign, 0, 0], 0.024, { color: PAL.brass, topColor: PAL.brassBright });
    for (const ds of [-0.034, 0.036]) {
      g.box(0.016, 0.026, 0.004, 0.001, { color: PAL.brass, topColor: PAL.brassBright, materialType: MAT_BRONZE, pos: tpt(s + ds, y, 0.0215), plumMask: 0.1, bevelBoost: 1.4 });
      g.rivet(tpt(s + ds, y + 0.006, 0.0238), [0, 0, zSign], 0.0034, { color: PAL.brassBright, materialType: MAT_BRONZE, plumMask: 0.1 });
      g.rivet(tpt(s + ds, y - 0.006, 0.0238), [0, 0, zSign], 0.0034, { color: PAL.brassBright, materialType: MAT_BRONZE, plumMask: 0.1 });
    }
  }
  focale(g, PAL.madder);

  // shoulder guards: five curved lames over each arm, each lapping the next one out, the top one hinged
  // to the collar plates with a lobed brass hinge
  for (const [gs, side] of [
    [gL, 1],
    [gR, -1],
  ] as const) {
    const bands: readonly [number, number][] = [
      [-0.55, -0.1],
      [-0.2, 0.24],
      [0.14, 0.58],
      [0.48, 0.92],
      [0.82, 1.32],
    ];
    for (let k = bands.length - 1; k >= 0; k--) {
      const [p0, p1] = bands[k];
      const scale = 1.0 + (bands.length - 1 - k) * 0.022;
      const hang = 0.3 + k * 0.07;
      const tone = gs.tone(IRON, 0.04);
      const tb = col(tone);
      shoulderLame(gs, side, {
        psi0: p0,
        psi1: p1,
        scale,
        hang,
        color: tone,
        bright: PAL.ironBright,
        mat: MAT_METAL,
        paint: (u, v) => tb.clone().lerp(col(PAL.ironBright), smoothstep(0.55, 1, v) * 0.3 + vnoise(u * 6, k * 2.3, 4) * 0.2),
      });
      // a brass rivet front and back where the leathers are fixed
      for (const phi of [0.22, Math.PI - 0.22]) {
        const q = domePoint(side, phi, (p0 + p1) / 2, scale);
        gs.rivet([q[0], q[1], q[2]], [side * Math.sin((p0 + p1) / 2), 0.3, Math.cos(phi)], 0.0046, { color: PAL.brassBright, materialType: MAT_BRONZE, plumMask: 0.1 });
      }
    }
    for (const phi of [1.05, Math.PI - 1.05]) {
      const q = domePoint(side, phi, -0.3, 1.1);
      gs.box(0.026, 0.005, 0.032, 0.0015, { color: PAL.brass, topColor: PAL.brassBright, materialType: MAT_BRONZE, pos: q, rot: [phi < 1.6 ? 0.5 : -0.5, 0, side * 0.25], plumMask: 0.1, bevelBoost: 1.4 });
      gs.rivet([q[0], q[1] + 0.003, q[2]], [0, 1, 0], 0.0036, { color: PAL.brassBright, materialType: MAT_BRONZE, plumMask: 0.1 });
    }
  }
}

// --- lorica hamata ----------------------------------------------------------------------------------

function buildHamata(g: GearSculptor, gL: GearSculptor, gR: GearSculptor): void {
  const IRON = col(PAL.iron);
  const IRON_D = col(PAL.ironDark);
  const IRON_B = col(PAL.steel);
  const mailPaint = (u: number, v: number): THREE.Color => IRON.clone().lerp(IRON_D, vnoise(u * 6, v * 4, 3) * 0.45).lerp(IRON_B, smoothstep(0.6, 1, v) * 0.2);
  // the shirt: mail hangs heavy, bellying a little over the belt, its hem cut in points
  const yBot = (u: number): number => -0.03 - 0.012 * Math.abs(Math.sin(u * Math.PI * 16));
  const topY = (u: number): number => 0.397 - 0.04 * Math.exp(-Math.pow(Math.min(u, 1 - u) / 0.075, 2)) - 0.018 * Math.exp(-Math.pow((u - 0.5) / 0.08, 2));
  g.patch(
    56,
    10,
    (u, v, out) => {
      const y = lerp(yBot(u), topY(u), v);
      const sag = 0.006 * Math.exp(-Math.pow((y - 0.03) / 0.035, 2));
      const folds = 0.0016 * Math.sin(u * Math.PI * 22 + y * 30) * (1 - v);
      torsoPoint(u, y, 0.0115 + sag + folds - 0.004 * smoothstep(0.85, 1, v), out);
    },
    {
      color: PAL.iron,
      materialType: MAT_MAIL,
      closeU: true,
      thickness: 0.005,
      innerColor: PAL.leatherDark,
      plumMask: 0.25,
      brushStrength: 0.4,
      edgeBevel: 0.5,
      edgeWidth: 0.05,
      paint: mailPaint,
      crease: (_u, v) => -0.35 * Math.exp(-Math.pow((v - 0.12) / 0.06, 2)),
    }
  );
  // leather binding at the neck
  g.b.addConformalTorsoWrap({ color: PAL.leather, topColor: PAL.leatherLight, materialType: MAT_LEATHER, offsetOut: 0.009, thickness: 0.007, segsS: 48, segsY: 2, yBotFn: (s) => topY(s) - 0.012, yTopFn: (s) => topY(s) + 0.002, plumMask: 0.2 });

  // shoulder doubling: a second layer of mail brought forward over each shoulder, edged in hide
  const flap = (sFrom: number, sTo: number, yLow: number, mirror: boolean): void => {
    g.patch(
      10,
      8,
      (u, v, out) => {
        const s = lerp(sFrom, sTo, u);
        const y = lerp(yLow + 0.02 * Math.abs(u - 0.5), topY(s) - 0.004, v);
        torsoPoint(s, y, 0.0185 - 0.004 * smoothstep(0.85, 1, v), out);
      },
      { color: PAL.iron, materialType: MAT_MAIL, thickness: 0.004, innerColor: PAL.leatherDark, plumMask: 0.25, brushStrength: 0.4, flip: mirror, paint: (u, v) => mailPaint(u + 3, v).multiplyScalar(1.06), edgeBevel: 0.3 }
    );
    // hide edging down the inner side and along the bottom
    const edge: V3[] = [];
    for (let i = 0; i <= 6; i++) edge.push(tpt(sFrom, lerp(topY(sFrom) - 0.01, yLow + 0.01, i / 6), 0.0225));
    for (let i = 1; i <= 6; i++) edge.push(tpt(lerp(sFrom, sTo, i / 6), yLow + 0.02 * Math.abs(i / 6 - 0.5), 0.0225));
    g.cord(edge, 0.0052, { color: PAL.leather, topColor: PAL.leatherLight, materialType: MAT_LEATHER, segs: 22, sides: 6, plumMask: 0.2 });
  };
  flap(0.022, 0.2, 0.215, false);
  flap(-0.022, -0.2, 0.215, true);
  // across the back the doubling is one cape
  g.patch(
    22,
    8,
    (u, v, out) => {
      const s = lerp(0.3, 0.7, u);
      const y = lerp(0.235 - 0.03 * Math.sin(Math.PI * u), topY(s) - 0.004, v);
      torsoPoint(s, y, 0.0185 - 0.004 * smoothstep(0.85, 1, v), out);
    },
    { color: PAL.iron, materialType: MAT_MAIL, thickness: 0.004, innerColor: PAL.leatherDark, plumMask: 0.25, brushStrength: 0.4, paint: (u, v) => mailPaint(u + 5, v).multiplyScalar(1.06), edgeBevel: 0.3 }
  );
  const capeEdge: V3[] = [];
  for (let i = 0; i <= 14; i++) capeEdge.push(tpt(lerp(0.3, 0.7, i / 14), 0.235 - 0.03 * Math.sin((Math.PI * i) / 14), 0.0225));
  g.cord(capeEdge, 0.0052, { color: PAL.leather, topColor: PAL.leatherLight, materialType: MAT_LEATHER, segs: 28, sides: 6, plumMask: 0.2 });
  // the bronze clasp: two serpentine hooks turning on a central stud, each hooked to a flap
  const cy = 0.262;
  const stud = tpt(0, cy, 0.0245);
  g.rivet(stud, [0, 0, 1], 0.012, { color: PAL.bronze, topColor: PAL.bronzeBright, materialType: MAT_BRONZE, plumMask: 0.1, height: 0.007 });
  for (const sx of [-1, 1] as const) {
    g.cord(
      [
        [stud[0], stud[1], stud[2] + 0.004],
        [sx * 0.014, cy + 0.012, stud[2] + 0.005],
        [sx * 0.03, cy + 0.002, stud[2] + 0.004],
        [sx * 0.042, cy - 0.012, stud[2] + 0.003],
        [sx * 0.056, cy - 0.002, stud[2] + 0.002],
        [sx * 0.05, cy + 0.008, stud[2] + 0.002],
      ],
      (t) => lerp(0.0048, 0.0036, t),
      { color: PAL.bronze, topColor: PAL.bronzeBright, materialType: MAT_BRONZE, segs: 16, sides: 6, plumMask: 0.1, bevelBoost: 1.3 }
    );
    g.rivet([sx * 0.056, cy - 0.002, stud[2] + 0.001], [0, 0, 1], 0.0058, { color: PAL.bronzeBright, materialType: MAT_BRONZE, plumMask: 0.1 });
  }
  focale(g, PAL.linen);

  // short mail sleeves, their edges bound and cut in points
  for (const [gs, side] of [
    [gL, 1],
    [gR, -1],
  ] as const) {
    gs.patch(
      26,
      6,
      (u, v, out) => {
        const y = lerp(-0.092 - 0.01 * Math.abs(Math.sin(u * Math.PI * 9)), 0.036, v);
        armPoint(u, y, 0.0115 + 0.004 * (1 - v), out);
      },
      { color: PAL.iron, materialType: MAT_MAIL, closeU: true, thickness: 0.004, innerColor: PAL.leatherDark, plumMask: 0.25, brushStrength: 0.4, paint: (u, v) => mailPaint(u + side, v), edgeBevel: 0.4, edgeWidth: 0.08 }
    );
    // the doubled cape over the shoulder point, bound in hide
    shoulderLame(gs, side, { psi0: -0.6, psi1: 0.95, hang: 0.34, color: PAL.iron, bright: PAL.steel, mat: MAT_MAIL, thickness: 0.005, nv: 8, paint: (u, v) => mailPaint(u + 7, v).multiplyScalar(1.05), crease: () => 0, edgeBevel: 0.3 });
    shoulderEdge(gs, side, 0.95, 0.34, 1.0, 0.0052, PAL.leather, PAL.leatherLight, MAT_LEATHER);
  }
}

// --- lorica squamata --------------------------------------------------------------------------------

function buildSquamata(g: GearSculptor, gL: GearSculptor, gR: GearSculptor): void {
  const yLow = -0.02;
  const topY = (u: number): number => 0.394 - 0.042 * Math.exp(-Math.pow(Math.min(u, 1 - u) / 0.075, 2)) - 0.018 * Math.exp(-Math.pow((u - 0.5) / 0.08, 2));
  // the hide backing the scales are wired to
  g.patch(48, 4, (u, v, out) => torsoPoint(u, lerp(yLow - 0.012, topY(u), v), 0.0085, out), {
    color: PAL.leatherDark,
    materialType: MAT_LEATHER,
    closeU: true,
    plumMask: 0.3,
  });
  const surf = (u: number, v: number, off: number, out: THREE.Vector3): void => {
    const y = lerp(yLow, 0.4, v);
    torsoPoint(u, Math.min(y, topY(u) + 0.004), off, out);
  };
  scaleField(g, surf, {
    rows: 17,
    cols: 34,
    v0: 0.035,
    v1: 0.9,
    lap: 2.05,
    offTop: 0.0095,
    offTip: 0.0172,
    colors: [PAL.bronze, PAL.bronzeBright, toneHex(PAL.bronze, -0.04), PAL.brass, toneHex(PAL.bronzeDark, 0.06)],
    accentEvery: 9,
    accent: PAL.tin,
    mat: MAT_BRONZE,
  });
  // bound in red hide at the neck and the hem
  g.b.addConformalTorsoWrap({ color: PAL.madderDark, topColor: PAL.madder, materialType: MAT_LEATHER, offsetOut: 0.0125, thickness: 0.008, segsS: 48, segsY: 2, yBotFn: (s) => topY(s) - 0.016, yTopFn: (s) => topY(s) + 0.003, plumMask: 0.2 });
  g.b.addConformalTorsoWrap({ color: PAL.madderDark, topColor: PAL.madder, materialType: MAT_LEATHER, offsetOut: 0.0155, thickness: 0.007, segsS: 48, segsY: 2, yBotFn: () => yLow - 0.016, yTopFn: () => yLow + 0.002, plumMask: 0.25 });
  // a row of stiffened linen tabs under the hem
  tabsRound(g, (u, y, off) => tpt(u, y, off), (u) => torsoNormal(u, 0), { count: 26, u0: 0, u1: 1, yTop: yLow - 0.012, len: 0.06, width: 0.036, off: 0.011, color: PAL.linen, edge: PAL.madder, mat: MAT_TEXTILE, flare: 0.008 });
  focale(g, PAL.woad);

  for (const [gs, side] of [
    [gL, 1],
    [gR, -1],
  ] as const) {
    // scaled sleeve
    gs.patch(18, 2, (u, v, out) => armPoint(u, lerp(-0.1, 0.034, v), 0.008, out), { color: PAL.leatherDark, materialType: MAT_LEATHER, closeU: true, plumMask: 0.3 });
    scaleField(
      gs,
      (u, v, off, out) => armPoint(u, lerp(-0.1, 0.05, v), off, out),
      {
        rows: 6,
        cols: 16,
        v0: 0.08,
        v1: 0.8,
        lap: 2.05,
        offTop: 0.009,
        offTip: 0.0165,
        colors: [PAL.bronze, PAL.bronzeBright, toneHex(PAL.bronze, -0.04), PAL.brass],
        accentEvery: 9,
        accent: PAL.tin,
        mat: MAT_BRONZE,
      }
    );
    // shoulder yoke: a hide plate over the arm's top with a bronze edge and boss
    shoulderLame(gs, side, { psi0: -0.6, psi1: 0.8, hang: 0.24, color: PAL.madderDark, bright: PAL.madder, mat: MAT_LEATHER, thickness: 0.006, nv: 6, crease: () => 0, edgeBevel: 0.5 });
    shoulderEdge(gs, side, 0.8, 0.24, 1.0, 0.0048, PAL.bronze, PAL.bronzeBright, MAT_BRONZE);
    const boss = domePoint(side, Math.PI / 2, 0.12, 1.0);
    gs.rivet(boss, [side * 0.12, 1, 0], 0.012, { color: PAL.bronze, topColor: PAL.bronzeBright, materialType: MAT_BRONZE, plumMask: 0.1, height: 0.006 });
    gs.box(0.15, 0.012, 0.154, 0.004, { color: PAL.madderDark, materialType: MAT_LEATHER, pos: [0, -0.1, 0], plumMask: 0.3 });
  }
}

// --- lorica musculata -------------------------------------------------------------------------------

/** The modelled anatomy of the muscle cuirass: metres added to the shell at contour position s, height y. */
function anatomy(s: number, y: number): number {
  const f = s > 0.5 ? s - 1 : s; // -0.5..0.5, 0 = front centre
  const front = Math.abs(f) < 0.25;
  // arc length across the chest, signed (front) or across the back
  const perim = 1.02;
  let e = 0;
  if (front) {
    const x = f * perim;
    const ax = Math.abs(x);
    // pectorals: two full plates, lower edge defined
    const px = (ax - 0.078) / 0.075;
    const py = (y - 0.292) / 0.058;
    const pec = Math.max(0, 1 - px * px - py * py);
    e += 0.0125 * Math.pow(pec, 0.7);
    // the breastbone hollow and the line down the belly
    e -= 0.0045 * Math.exp(-Math.pow(ax / 0.012, 2)) * smoothstep(0.02, 0.1, y) * (1 - smoothstep(0.3, 0.36, y));
    // abdominals: three pairs
    for (const cy of [0.075, 0.128, 0.182]) {
      const bx = (ax - 0.04) / 0.036;
      const by = (y - cy) / 0.024;
      const ab = Math.max(0, 1 - Math.pow(bx, 4) - Math.pow(by, 4));
      e += 0.0058 * Math.pow(ab, 0.5);
    }
    // the arch of the ribs and the flank
    e += 0.004 * Math.exp(-Math.pow((ax - 0.125) / 0.03, 2)) * Math.exp(-Math.pow((y - 0.16) / 0.07, 2));
  } else {
    const xb = (Math.abs(s - 0.5)) * perim;
    // shoulder blades and the furrow of the spine
    const bx = (xb - 0.075) / 0.07;
    const by = (y - 0.29) / 0.07;
    e += 0.008 * Math.pow(Math.max(0, 1 - bx * bx - by * by), 0.7);
    e -= 0.004 * Math.exp(-Math.pow(xb / 0.014, 2)) * smoothstep(0.02, 0.12, y);
    e += 0.004 * Math.exp(-Math.pow((xb - 0.05) / 0.03, 2)) * Math.exp(-Math.pow((y - 0.1) / 0.06, 2));
  }
  // drawn in at the waist
  e -= 0.004 * Math.exp(-Math.pow((y - 0.04) / 0.05, 2)) * (front ? 0.5 : 1);
  return e;
}

function buildMusculata(g: GearSculptor, gL: GearSculptor, gR: GearSculptor): void {
  const BRZ = col(PAL.bronze);
  const BRZ_B = col(PAL.gilt);
  const BRZ_D = col(PAL.bronzeDark);
  // the lower edge follows the belly down in a tongue and rises over the hips
  const yBot = (u: number): number => {
    const f = Math.min(u, 1 - u);
    return -0.022 - 0.04 * Math.exp(-Math.pow(f / 0.1, 2)) - 0.014 * Math.exp(-Math.pow((u - 0.5) / 0.12, 2));
  };
  const topY = (u: number): number => 0.397 - 0.052 * Math.exp(-Math.pow(Math.min(u, 1 - u) / 0.08, 2)) - 0.03 * Math.exp(-Math.pow((u - 0.5) / 0.09, 2));
  const shell = (u: number, y: number): number => 0.0145 + anatomy(u, y);
  g.patch(
    60,
    30,
    (u, v, out) => {
      const y = lerp(yBot(u), topY(u), v);
      torsoPoint(u, y, shell(u, y) - 0.004 * smoothstep(0.92, 1, v), out);
    },
    {
      color: PAL.bronze,
      materialType: MAT_BRONZE,
      closeU: true,
      plumMask: 0.2,
      brushStrength: 0.6,
      edgeBevel: 0.9,
      edgeWidth: 0.035,
      paint: (u, v) => {
        const y = lerp(yBot(u), topY(u), v);
        const a = anatomy(u, y);
        // raised muscle is rubbed to gilt, the hollows keep their brown
        return BRZ.clone().lerp(BRZ_B, clamp(a * 55, 0, 0.6) + vnoise(u * 8, v * 6, 2) * 0.12).lerp(BRZ_D, clamp(-a * 120, 0, 0.5));
      },
      crease: (u, v) => {
        const y = lerp(yBot(u), topY(u), v);
        const a = anatomy(u, y);
        const around = Math.max(anatomy(u, y + 0.012), anatomy(u, y - 0.012), anatomy(u + 0.012, y), anatomy(u - 0.012, y));
        return -clamp((around - a) * 110, 0, 0.75);
      },
    }
  );
  // rolled edges at the neck and round the bottom
  const neck: V3[] = [];
  const hem: V3[] = [];
  for (let i = 0; i <= 50; i++) {
    const u = (i / 48) % 1;
    neck.push(tpt(u, topY(u), 0.012));
    hem.push(tpt(u, yBot(u), shell(u, yBot(u)) + 0.001));
  }
  g.cord(neck, 0.0058, { color: PAL.gilt, topColor: PAL.giltBright, materialType: MAT_BRONZE, segs: 64, sides: 5, plumMask: 0.1, bevelBoost: 1.3 });
  g.cord(hem, 0.0058, { color: PAL.gilt, topColor: PAL.giltBright, materialType: MAT_BRONZE, segs: 64, sides: 5, plumMask: 0.15, bevelBoost: 1.3 });
  // the gorgon's head on the breast: a gilt boss in a ring of petals
  const medY = 0.3;
  const med = tpt(0, medY, shell(0, medY) + 0.002);
  g.lathe(
    [
      [0.026, 0],
      [0.025, 0.004],
      [0.018, 0.006],
      [0.016, 0.011],
      [0.008, 0.015],
      [0, 0.016],
    ],
    12,
    { color: PAL.gilt, topColor: PAL.giltBright, bottomColor: PAL.brassDark, materialType: MAT_BRONZE, pos: med, rot: [Math.PI / 2, 0, 0], plumMask: 0.1, bevelBoost: 1.3, bottomCreaseAO: 0.5 }
  );
  for (let k = 0; k < 8; k++) {
    const a = (k / 8) * Math.PI * 2;
    g.rivet([med[0] + Math.cos(a) * 0.021, med[1] + Math.sin(a) * 0.021, med[2] + 0.003], [0, 0, 1], 0.0042, { color: PAL.giltBright, materialType: MAT_BRONZE, plumMask: 0.1 });
  }
  // shoulder straps: hinged behind, brought forward and tied down to a ring on each breast
  for (const sx of [-1, 1] as const) {
    const s = sx * 0.085;
    const pts: V3[] = [];
    for (let i = 0; i <= 8; i++) {
      const y = lerp(0.265, topY(s) + 0.004, i / 8);
      pts.push(tpt(s, y, shell(s, y) + 0.003));
    }
    g.ribbon(pts, torsoNormal(s, 0.3), 0.036, 0.006, { color: PAL.bronze, materialType: MAT_BRONZE, plumMask: 0.15, samples: 8, polyline: true, crown: 0.2 });
    const ringP = tpt(s, 0.25, shell(s, 0.25) + 0.006);
    g.ring(ringP, [0, 0, 1], 0.009, 0.0026, { color: PAL.gilt, materialType: MAT_BRONZE, plumMask: 0.1, sides: 5, segs: 12 });
    g.rivet(tpt(s, 0.285, shell(s, 0.285) + 0.009), [0, 0, 1], 0.0062, { color: PAL.giltBright, materialType: MAT_BRONZE, plumMask: 0.1 });
    g.cord([tpt(s, 0.268, shell(s, 0.268) + 0.009), [ringP[0], ringP[1] + 0.006, ringP[2] + 0.003], [ringP[0] + sx * 0.008, ringP[1] - 0.02, ringP[2] + 0.002]], 0.0026, { color: PAL.madder, materialType: MAT_TEXTILE, segs: 6, sides: 4, plumMask: 0.2 });
    // and over the back
    const sb = 0.5 - sx * 0.085;
    const bp: V3[] = [];
    for (let i = 0; i <= 6; i++) {
      const y = lerp(0.3, topY(sb) + 0.004, i / 6);
      bp.push(tpt(sb, y, shell(sb, y) + 0.003));
    }
    g.ribbon(bp, torsoNormal(sb, 0.3), 0.036, 0.006, { color: PAL.bronze, materialType: MAT_BRONZE, plumMask: 0.15, samples: 6, polyline: true, crown: 0.2 });
    g.box(0.04, 0.012, 0.007, 0.002, { color: PAL.gilt, materialType: MAT_BRONZE, pos: tpt(sb, 0.3, shell(sb, 0.3) + 0.005), plumMask: 0.1 });
  }
  // the general's sash, knotted in front with its ends tucked up in loops
  const sashY = 0.118;
  g.patch(
    60,
    3,
    (u, v, out) => {
      const y = sashY - 0.021 + 0.042 * v + 0.004 * Math.sin(u * Math.PI * 2 * 7 + v * 2);
      torsoPoint(u, y, shell(u, y) + 0.0045 + 0.003 * Math.sin(Math.PI * v) + 0.0012 * Math.sin(u * 90), out);
    },
    { color: PAL.madder, topColor: PAL.madderBright, bottomColor: PAL.madderDark, materialType: MAT_TEXTILE, closeU: true, plumMask: 0.3, edgeBevel: 0.2, crease: (_u, v) => -0.3 * Math.abs(Math.cos(Math.PI * v * 2)) }
  );
  const kz = tpt(0, sashY, shell(0, sashY) + 0.014);
  g.blob(kz, [0.024, 0.02, 0.014], { color: PAL.madderBright, bottomColor: PAL.madderDark, materialType: MAT_TEXTILE, segs: 9, plumMask: 0.3 });
  for (const sx of [-1, 1] as const) {
    // the tucked loop
    g.cord(
      [
        [kz[0] + sx * 0.012, kz[1], kz[2]],
        [kz[0] + sx * 0.05, kz[1] + 0.018, kz[2] - 0.004],
        [kz[0] + sx * 0.062, kz[1] - 0.004, kz[2] - 0.008],
        [kz[0] + sx * 0.03, kz[1] - 0.012, kz[2] - 0.004],
      ],
      0.0085,
      { color: PAL.madder, topColor: PAL.madderBright, materialType: MAT_TEXTILE, segs: 10, sides: 6, plumMask: 0.3 }
    );
    // the hanging end with its fringe
    g.ribbon(
      [
        [kz[0] + sx * 0.006, kz[1] - 0.004, kz[2] + 0.004],
        [kz[0] + sx * 0.016, kz[1] - 0.045, kz[2] + 0.008],
        [kz[0] + sx * 0.026, kz[1] - 0.092, kz[2] + 0.006],
      ],
      [0, 0.1, 1],
      0.024,
      0.006,
      { color: sx > 0 ? PAL.madder : PAL.madderBright, materialType: MAT_TEXTILE, plumMask: 0.3, samples: 6 }
    );
    for (let k = -1; k <= 1; k++) {
      g.cord(
        [
          [kz[0] + sx * 0.026 + k * 0.008, kz[1] - 0.09, kz[2] + 0.007],
          [kz[0] + sx * 0.027 + k * 0.009, kz[1] - 0.108, kz[2] + 0.007],
        ],
        0.0026,
        { color: PAL.gilt, materialType: MAT_TEXTILE, segs: 2, sides: 4, plumMask: 0.2 }
      );
    }
  }
  // a row of rounded lappets round the lower edge, each with a gilt boss
  const laps = 20;
  for (let i = 0; i < laps; i++) {
    const u = (i + 0.5) / laps;
    const yT = yBot(u) + 0.004;
    const n0 = torsoNormal(u, 0);
    const c = tpt(u, yT - 0.022, shell(u, yBot(u)) + 0.001);
    g.lathe(
      [
        [0, -0.003],
        [0.0235, -0.003],
        [0.025, 0],
        [0.0235, 0.003],
        [0, 0.003],
      ],
      10,
      { color: g.tone(PAL.bronze, 0.03), topColor: PAL.bronzeBright, materialType: MAT_BRONZE, pos: c, rot: aimY(n0), plumMask: 0.25, bevelBoost: 1.3 }
    );
    g.rivet([c[0] + n0[0] * 0.003, c[1] - 0.004, c[2] + n0[2] * 0.003], n0, 0.0068, { color: PAL.giltBright, materialType: MAT_BRONZE, plumMask: 0.1 });
  }
  focale(g, PAL.tyrian);

  // shoulders: a lion-headed bronze cap, and two tiers of hide strips with gilt fringed ends
  for (const [gs, side] of [
    [gL, 1],
    [gR, -1],
  ] as const) {
    shoulderLame(gs, side, { psi0: -0.6, psi1: 0.78, hang: 0.2, color: PAL.bronze, bright: PAL.gilt, mat: MAT_BRONZE, thickness: 0.006, nv: 6, crease: () => 0, edgeBevel: 0.8 });
    shoulderEdge(gs, side, 0.78, 0.2, 1.0, 0.005, PAL.gilt, PAL.giltBright, MAT_BRONZE);
    // the lion: a boss with brow, muzzle and a ring of mane, on the point of the shoulder
    const lion = domePoint(side, Math.PI / 2, 0.18, 1.0);
    gs.blob([lion[0], lion[1] + 0.004, lion[2]], [0.026, 0.014, 0.026], { color: PAL.gilt, topColor: PAL.giltBright, materialType: MAT_BRONZE, segs: 10, plumMask: 0.1 });
    gs.blob([lion[0], lion[1] + 0.014, lion[2] + 0.006], [0.012, 0.009, 0.014], { color: PAL.giltBright, materialType: MAT_BRONZE, segs: 8, plumMask: 0.1 });
    for (let k = 0; k < 9; k++) {
      const a = (k / 9) * Math.PI * 2;
      gs.blob([lion[0] + Math.cos(a) * 0.027, lion[1] + 0.002, lion[2] + Math.sin(a) * 0.027], [0.0085, 0.006, 0.0085], { color: gs.tone(PAL.bronze, 0.03), materialType: MAT_BRONZE, segs: 6, plumMask: 0.1 });
    }
    for (const ez of [-1, 1] as const) gs.rivet([lion[0] - side * 0.004, lion[1] + 0.016, lion[2] + 0.004 + ez * 0.009], [0, 1, 0.3], 0.0028, { color: PAL.blackened, plumMask: 0.1 });
    // strips: long tier under, short tier over
    const at = (u: number, y: number, off: number): V3 => {
      armPoint(u, y, off, tp);
      return [tp.x, tp.y, tp.z];
    };
    tabsRound(gs, at, armNormal, { count: 11, u0: 0, u1: 1, yTop: 0.02, len: 0.135, width: 0.034, off: 0.011, color: PAL.bone, edge: PAL.madder, mat: MAT_LEATHER, flare: 0.012, tip: PAL.gilt });
    tabsRound(gs, at, armNormal, { count: 10, u0: 0.05, u1: 1.05, yTop: 0.026, len: 0.085, width: 0.036, off: 0.018, color: PAL.madder, edge: PAL.gilt, mat: MAT_LEATHER, flare: 0.01, tip: PAL.gilt });
  }
}

// --- subarmalis -------------------------------------------------------------------------------------

function buildSubarmalis(g: GearSculptor, gL: GearSculptor, gR: GearSculptor): void {
  const LINEN = col(PAL.linen);
  const LINEN_B = col(PAL.boneBright);
  const LINEN_D = col(PAL.linenDark);
  const channels = 22;
  const yBot = -0.02;
  const topY = (u: number): number => 0.396 - 0.05 * Math.exp(-Math.pow(Math.min(u, 1 - u) / 0.07, 2)) - 0.02 * Math.exp(-Math.pow((u - 0.5) / 0.08, 2));
  const puff = (u: number, y: number): number => {
    // quilted in upright channels, the stitching drawn tight; a cross seam at the chest
    const c = Math.abs(Math.sin(u * Math.PI * channels));
    const cross = 1 - 0.75 * Math.exp(-Math.pow((y - 0.235) / 0.006, 2));
    return 0.006 * Math.pow(c, 0.55) * cross;
  };
  g.patch(
    channels * 3,
    12,
    (u, v, out) => {
      const y = lerp(yBot, topY(u), v);
      torsoPoint(u, y, 0.0105 + puff(u, y) - 0.004 * smoothstep(0.9, 1, v), out);
    },
    {
      color: PAL.linen,
      materialType: MAT_TEXTILE,
      closeU: true,
      thickness: 0.006,
      innerColor: PAL.linenShade,
      plumMask: 0.3,
      edgeBevel: 0.3,
      paint: (u, v) => {
        const y = lerp(yBot, topY(u), v);
        const c = Math.abs(Math.sin(u * Math.PI * channels));
        // sweat and handling darken the lower panels; each channel its own wash
        const k = Math.floor(u * channels);
        return LINEN.clone().lerp(LINEN_B, vnoise(k * 1.7, 3, 8) * 0.5 * c).lerp(LINEN_D, (1 - smoothstep(0, 0.35, c)) * 0.55 + smoothstep(0.12, -0.02, y) * 0.25);
      },
      crease: (u, v) => {
        const y = lerp(yBot, topY(u), v);
        const c = Math.abs(Math.sin(u * Math.PI * channels));
        return -0.6 * (1 - smoothstep(0, 0.3, c)) - 0.5 * Math.exp(-Math.pow((y - 0.235) / 0.006, 2));
      },
    }
  );
  // hide binding at neck, hem and down the front opening
  g.b.addConformalTorsoWrap({ color: PAL.leather, topColor: PAL.leatherLight, materialType: MAT_LEATHER, offsetOut: 0.0125, thickness: 0.008, segsS: 48, segsY: 2, yBotFn: (s) => topY(s) - 0.014, yTopFn: (s) => topY(s) + 0.003, plumMask: 0.2 });
  g.b.addConformalTorsoWrap({ color: PAL.leather, topColor: PAL.leatherLight, materialType: MAT_LEATHER, offsetOut: 0.0135, thickness: 0.008, segsS: 48, segsY: 2, yBotFn: () => yBot - 0.004, yTopFn: () => yBot + 0.014, plumMask: 0.25 });
  for (const sx of [-1, 1] as const) {
    const pts: V3[] = [];
    for (let i = 0; i <= 8; i++) pts.push(tpt(sx * 0.016, lerp(yBot + 0.012, topY(0.016) - 0.012, i / 8), 0.0185));
    g.ribbon(pts, [0, 0, 1], 0.016, 0.005, { color: PAL.leather, materialType: MAT_LEATHER, plumMask: 0.2, samples: 8, polyline: true });
  }
  // the lacing: a thong crossing between eyelets
  const laces = 6;
  for (let k = 0; k < laces; k++) {
    const y0 = lerp(0.03, 0.31, k / (laces - 1));
    for (const sx of [-1, 1] as const) {
      g.ring(tpt(sx * 0.016, y0, 0.0245), [0, 0, 1], 0.0048, 0.0018, { color: PAL.brass, materialType: MAT_BRONZE, plumMask: 0.1, sides: 4, segs: 8 });
    }
    if (k < laces - 1) {
      const y1 = lerp(0.03, 0.31, (k + 1) / (laces - 1));
      for (const sx of [-1, 1] as const) {
        const a = tpt(sx * 0.016, y0, 0.026);
        const b = tpt(-sx * 0.016, y1, 0.026);
        g.rod(a, b, 0.0024, 0.0024, { color: PAL.leatherDark, materialType: MAT_LEATHER, plumMask: 0.2, sides: 4 });
      }
    }
  }
  // tied off at the collar in a bow
  const bow = tpt(0, 0.325, 0.028);
  g.blob(bow, [0.007, 0.006, 0.005], { color: PAL.leatherLight, materialType: MAT_LEATHER, segs: 6, plumMask: 0.2 });
  for (const sx of [-1, 1] as const) {
    g.cord(
      [bow, [bow[0] + sx * 0.02, bow[1] + 0.008, bow[2] + 0.002], [bow[0] + sx * 0.024, bow[1] - 0.012, bow[2] + 0.003], [bow[0] + sx * 0.01, bow[1] - 0.034, bow[2] + 0.002]],
      0.0024,
      { color: PAL.leatherDark, materialType: MAT_LEATHER, segs: 8, sides: 4, plumMask: 0.2 }
    );
  }
  // a row of linen tabs at the hem, edged in hide
  tabsRound(g, (u, y, off) => tpt(u, y, off), (u) => torsoNormal(u, 0), { count: 24, u0: 0, u1: 1, yTop: yBot, len: 0.066, width: 0.04, off: 0.012, color: PAL.linen, edge: PAL.leather, mat: MAT_TEXTILE, flare: 0.008 });

  for (const [gs, side] of [
    [gL, 1],
    [gR, -1],
  ] as const) {
    // padded shoulder: a quilted cap and a short tier of tabs
    shoulderLame(gs, side, {
      psi0: -0.6,
      psi1: 0.85,
      hang: 0.26,
      color: PAL.linen,
      bright: PAL.boneBright,
      mat: MAT_TEXTILE,
      thickness: 0.007,
      inner: PAL.linenShade,
      nu: 16,
      nv: 12,
      relief: (_u, v) => 0.04 * Math.abs(Math.sin(v * Math.PI * 4)),
      crease: (_u, v) => -0.55 * (1 - smoothstep(0, 0.3, Math.abs(Math.sin(v * Math.PI * 4)))),
      edgeBevel: 0.3,
    });
    shoulderEdge(gs, side, 0.85, 0.26, 1.01, 0.0052, PAL.leather, PAL.leatherLight, MAT_LEATHER);
    const at = (u: number, y: number, off: number): V3 => {
      armPoint(u, y, off, tp);
      return [tp.x, tp.y, tp.z];
    };
    tabsRound(gs, at, armNormal, { count: 10, u0: 0, u1: 1, yTop: 0.018, len: 0.085, width: 0.038, off: 0.011, color: PAL.linen, edge: PAL.leather, mat: MAT_TEXTILE, flare: 0.009 });
    // the laced ox-hide strap that holds the shoulder down
    shoulderEdge(gs, side, -0.25, 0.26, 1.045, 0.0058, PAL.leather, PAL.leatherLight, MAT_LEATHER);
    for (const phi of [0.5, Math.PI - 0.5]) {
      gs.rivet(domePoint(side, phi, -0.25, 1.06), [0, 0.5, Math.cos(phi)], 0.0048, { color: PAL.brass, materialType: MAT_BRONZE, plumMask: 0.1 });
    }
  }
}

export function buildChestArmorGeometries(id: ChestArmorId): ChestArmorGeos {
  const b = new BoneGeometryBuilder(0.95);
  const bL = new BoneGeometryBuilder(1.12);
  const bR = new BoneGeometryBuilder(1.12);
  const seed = id.length * 13 + id.charCodeAt(7);
  const g = new GearSculptor(b, seed);
  const gL = new GearSculptor(bL, seed + 1);
  const gR = new GearSculptor(bR, seed + 2);
  switch (id) {
    case "lorica_segmentata":
      buildSegmentata(g, gL, gR);
      break;
    case "lorica_hamata":
      buildHamata(g, gL, gR);
      break;
    case "lorica_squamata":
      buildSquamata(g, gL, gR);
      break;
    case "lorica_musculata":
      buildMusculata(g, gL, gR);
      break;
    case "subarmalis":
      buildSubarmalis(g, gL, gR);
      break;
  }
  return {
    torso: finishGeometry(b, `Cuirass_${id}`),
    shoulderL: finishGeometry(bL, `ShoulderL_${id}`),
    shoulderR: finishGeometry(bR, `ShoulderR_${id}`),
  };
}
