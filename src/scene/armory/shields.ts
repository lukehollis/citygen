// Shields and the net, in left-hand space: the fist grips at the origin, the painted face looks out
// along +X, the tall axis is Z and the board curves round the arm in Y.
// A shield is built in "board space" (face apex at the origin, X out, Y across, Z up) and then set on
// the hand: stood off the fist so the knuckles sit in the boss, and turned a little about its tall axis
// so its rear edge clears the forearm, the way a scutum is carried angled across the left front.
import * as THREE from "three";
import type { OffHandId } from "@/components/rome-hud/combatCatalog";
import { BoneGeometryBuilder } from "../romanCharacterRig";
import {
  aimY,
  clamp,
  col,
  finishGeometry,
  GearSculptor,
  lerp,
  MAT_BRONZE,
  MAT_HAIR,
  MAT_LEATHER,
  MAT_METAL,
  MAT_ORGANIC,
  MAT_PAINT,
  MAT_WOOD_Z,
  PAL,
  smoothstep,
  toneHex,
  vnoise,
  type V3,
} from "./gearKit";

// --- painting helpers (all in metres on the developed face: x across, z up) --------------------------

function sdSeg(px: number, pz: number, ax: number, az: number, bx: number, bz: number): { d: number; t: number } {
  const vx = bx - ax;
  const vz = bz - az;
  const wx = px - ax;
  const wz = pz - az;
  const t = clamp((wx * vx + wz * vz) / (vx * vx + vz * vz || 1e-9), 0, 1);
  return { d: Math.hypot(wx - vx * t, wz - vz * t), t };
}

/** soft-edged coverage of a shape whose signed distance is d (negative inside) */
function cover(d: number, soft = 0.0045): number {
  return 1 - smoothstep(-soft, soft, d);
}

function inTriangle(px: number, pz: number, a: [number, number], b: [number, number], c: [number, number]): number {
  // signed distance approximation: min edge distance, negative inside
  const e = (p: [number, number], q: [number, number]) => (px - p[0]) * (q[1] - p[1]) - (pz - p[1]) * (q[0] - p[0]);
  const s1 = e(a, b);
  const s2 = e(b, c);
  const s3 = e(c, a);
  const inside = (s1 >= 0 && s2 >= 0 && s3 >= 0) || (s1 <= 0 && s2 <= 0 && s3 <= 0);
  const d = Math.min(sdSeg(px, pz, a[0], a[1], b[0], b[1]).d, sdSeg(px, pz, b[0], b[1], c[0], c[1]).d, sdSeg(px, pz, c[0], c[1], a[0], a[1]).d);
  return inside ? -d : d;
}

/** Map the unit square [-1,1]^2 onto a superellipse of exponent n (2 = ellipse, 6 = rounded rectangle). */
function squircle(xs: number, ys: number, n: number): [number, number] {
  const ax = Math.abs(xs);
  const ay = Math.abs(ys);
  const rInf = Math.max(ax, ay);
  if (rInf < 1e-6) return [0, 0];
  const rN = Math.pow(Math.pow(ax, n) + Math.pow(ay, n), 1 / n);
  const k = rInf / rN;
  return [xs * k, ys * k];
}

interface BoardShape {
  /** cylinder radius of the curve (Infinity = flat), or dome radius for a round shield */
  R: number;
  halfW: number; // half arc length across
  halfH: number; // half height
  n: number; // outline exponent
  thick: number;
  dome?: boolean;
}

/** A point on the board: (xm, zm) are metres on the developed face; depth is metres behind the face. */
function boardPoint(shape: BoardShape, xm: number, zm: number, depth: number, out: THREE.Vector3): THREE.Vector3 {
  if (shape.dome) {
    const r = Math.hypot(xm, zm);
    const Rc = shape.R;
    const sag = Rc - Math.sqrt(Math.max(1e-6, Rc * Rc - r * r));
    // push "depth" along the dome's inward normal (close enough to -X for a shallow cap)
    return out.set(-sag - depth, xm, zm);
  }
  const a = xm / shape.R;
  const rr = shape.R - depth;
  return out.set(rr * Math.cos(a) - shape.R, rr * Math.sin(a), zm);
}

function boardNormal(shape: BoardShape, xm: number, zm: number): V3 {
  if (shape.dome) {
    const Rc = shape.R;
    const nx = Math.sqrt(Math.max(1e-6, Rc * Rc - xm * xm - zm * zm)) / Rc;
    return [nx, xm / Rc, zm / Rc];
  }
  const a = xm / shape.R;
  return [Math.cos(a), Math.sin(a), 0];
}

/** Outline points of the board, counter-clockwise seen from the front, at `inset` metres inside the edge. */
function outline(shape: BoardShape, count: number, inset = 0): [number, number][] {
  const pts: [number, number][] = [];
  for (let i = 0; i < count; i++) {
    const t = (i / count) * 4;
    const side = Math.floor(t);
    const f = t - side;
    let xs = 0;
    let ys = 0;
    if (side === 0) [xs, ys] = [lerp(-1, 1, f), -1];
    else if (side === 1) [xs, ys] = [1, lerp(-1, 1, f)];
    else if (side === 2) [xs, ys] = [lerp(1, -1, f), 1];
    else [xs, ys] = [-1, lerp(1, -1, f)];
    const [mx, my] = squircle(xs, ys, shape.n);
    const kx = (shape.halfW - inset) / shape.halfW;
    const kz = (shape.halfH - inset) / shape.halfH;
    pts.push([mx * shape.halfW * kx, my * shape.halfH * kz]);
  }
  return pts;
}

interface FacePaint {
  /** colour at a point of the developed face; dEdge is metres in from the rim */
  paint: (xm: number, zm: number, dEdge: number) => THREE.Color;
  /** knock (positive: chipped paint) and shade (negative) */
  wear: (xm: number, zm: number, dEdge: number) => number;
}

function buildBoard(g: GearSculptor, shape: BoardShape, face: FacePaint, o: { nu: number; nv: number; backBase: string; plankW: number; rimColor: string; rimBright: string; nails: number }): void {
  const p = new THREE.Vector3();
  const facePoint = (u: number, v: number, depth: number, out: THREE.Vector3) => {
    const [mx, my] = squircle(u * 2 - 1, v * 2 - 1, shape.n);
    return boardPoint(shape, mx * shape.halfW, my * shape.halfH, depth, out);
  };
  const metres = (u: number, v: number): [number, number, number] => {
    const xs = u * 2 - 1;
    const ys = v * 2 - 1;
    const [mx, my] = squircle(xs, ys, shape.n);
    const dEdge = Math.min((1 - Math.abs(xs)) * shape.halfW, (1 - Math.abs(ys)) * shape.halfH);
    return [mx * shape.halfW, my * shape.halfH, dEdge];
  };
  // painted face
  g.patch(o.nu, o.nv, (u, v, out) => facePoint(u, v, 0, out), {
    color: PAL.madder,
    materialType: MAT_PAINT,
    plumMask: 0.25,
    brushStrength: 0.9,
    edgeBevel: 0.5,
    edgeWidth: 0.03,
    paint: (u, v) => {
      const [xm, zm, dEdge] = metres(u, v);
      return face.paint(xm, zm, dEdge);
    },
    crease: (u, v) => {
      const [xm, zm, dEdge] = metres(u, v);
      return face.wear(xm, zm, dEdge);
    },
  });
  // back: boards glued edge to edge, each its own tone, dark in the joints
  const backBase = col(o.backBase);
  const backDark = col(toneHex(o.backBase, -0.12));
  g.patch(Math.round(o.nu * 0.5), Math.round(o.nv * 0.36), (u, v, out) => facePoint(u, v, shape.thick, out), {
    color: o.backBase,
    materialType: MAT_WOOD_Z,
    flip: true,
    plumMask: 0.3,
    edgeBevel: 0.3,
    paint: (u, v) => {
      const [xm] = metres(u, v);
      const k = Math.floor((xm + 10) / o.plankW);
      const f = (xm + 10) / o.plankW - k;
      const tone = vnoise(k * 3.7, 1.3, 11);
      const c = backBase.clone().lerp(backDark, tone * 0.7);
      if (f < 0.09 || f > 0.91) c.multiplyScalar(0.62);
      return c;
    },
    crease: (u, v) => {
      const [, , dEdge] = metres(u, v);
      return -0.35 * (1 - smoothstep(0, 0.05, dEdge));
    },
  });
  // rim binding: rolled brass strip folded over the edge, in lengths that overlap
  const rimPts = outline(shape, 72);
  const loop: V3[] = [];
  for (const [xm, zm] of rimPts) {
    boardPoint(shape, xm, zm, shape.thick * 0.5, p);
    loop.push([p.x, p.y, p.z]);
  }
  const lengths = 4;
  const per = Math.floor(loop.length / lengths);
  for (let k = 0; k < lengths; k++) {
    const seg: V3[] = [];
    for (let i = -1; i <= per + 1; i++) seg.push(loop[(k * per + i + loop.length) % loop.length]);
    g.cord(seg, shape.thick * 0.5 + 0.0042, {
      color: g.tone(o.rimColor, 0.03),
      topColor: o.rimBright,
      materialType: MAT_BRONZE,
      segs: per + 2,
      sides: 5,
      plumMask: 0.25,
      bevelBoost: 1.25,
      bottomCreaseAO: 0.2,
    });
  }
  // the nails that hold the binding
  const nailPts = outline(shape, o.nails, 0.02);
  for (const [xm, zm] of nailPts) {
    boardPoint(shape, xm, zm, -0.0005, p);
    g.rivet([p.x, p.y, p.z], boardNormal(shape, xm, zm), 0.0052, { color: o.rimBright, materialType: MAT_BRONZE, plumMask: 0.1, height: 0.0032 });
  }
}

/** A strap or batten lying on the back of the board between two developed-face points. */
function backBatten(g: GearSculptor, shape: BoardShape, a: [number, number], b: [number, number], width: number, thick: number, color: string, mat: number): void {
  const n = 10;
  const pts: V3[] = [];
  const p = new THREE.Vector3();
  for (let i = 0; i <= n; i++) {
    const xm = lerp(a[0], b[0], i / n);
    const zm = lerp(a[1], b[1], i / n);
    boardPoint(shape, xm, zm, shape.thick, p);
    pts.push([p.x, p.y, p.z]);
  }
  g.ribbon(
    pts,
    (t) => {
      const nn = boardNormal(shape, lerp(a[0], b[0], t), lerp(a[1], b[1], t));
      return [-nn[0], -nn[1], -nn[2]];
    },
    width,
    thick,
    { color, materialType: mat, plumMask: 0.3, samples: n, polyline: true }
  );
}

/** The grip behind the boss: a bar gripped in the fist, bound in hide, on two iron brackets to the board. */
function gripBar(g: GearSculptor, shape: BoardShape, standoff: number, halfSpan: number, gripY = 0): void {
  const x = -(shape.thick + standoff);
  g.cord(
    [
      [x, gripY - halfSpan, 0],
      [x, gripY, 0],
      [x, gripY + halfSpan, 0],
    ],
    0.0135,
    { color: PAL.oak, materialType: MAT_WOOD_Z, segs: 6, sides: 8, plumMask: 0.2 }
  );
  const turns = 6;
  for (let i = 0; i < turns; i++) {
    const y = lerp(gripY - halfSpan * 0.65, gripY + halfSpan * 0.65, i / (turns - 1));
    g.ring([x, y, 0], [0, 1, 0], 0.0145, 0.0042, { color: g.tone(PAL.leather, 0.04), materialType: MAT_LEATHER, plumMask: 0.2, sides: 5, segs: 10 });
  }
  const p = new THREE.Vector3();
  for (const sy of [-1, 1] as const) {
    const by = clamp(gripY + sy * (halfSpan + 0.032), -shape.halfW * 0.8, shape.halfW * 0.8);
    boardPoint(shape, by, 0, shape.thick, p);
    // Step cleanly outward from the grip ends (past the outer face of the hand) before angling onto the curved board
    const elbowX = x + standoff * 0.48;
    const endY = gripY + sy * halfSpan;
    g.rod([x, endY, 0], [elbowX, endY, 0], 0.0075, 0.0085, { color: PAL.iron, topColor: PAL.ironBright, materialType: MAT_METAL, plumMask: 0.2, sides: 6 });
    g.rod([elbowX, endY, 0], [p.x, p.y, p.z], 0.008, 0.0095, { color: PAL.iron, topColor: PAL.ironBright, materialType: MAT_METAL, plumMask: 0.2, sides: 6 });
    g.rivet([p.x - 0.001, p.y, p.z], [-1, 0, 0], 0.0105, { color: PAL.iron, materialType: MAT_METAL, plumMask: 0.2, height: 0.005 });
  }
}

/** Set a board-space build on the hand: grip to the fist origin, board stood cleanly clear of forearm and upper arm. */
function mountOnHand(geo: THREE.BufferGeometry, gripX: number, yaw: number, lift: number, gripY = 0, handOutX = 0): THREE.BufferGeometry {
  const m = new THREE.Matrix4()
    .makeTranslation(handOutX, 0, 0)
    .multiply(new THREE.Matrix4().makeRotationZ(yaw))
    .multiply(new THREE.Matrix4().makeTranslation(-gripX, -gripY, lift));
  geo.applyMatrix4(m);
  geo.computeBoundingBox();
  geo.computeBoundingSphere();
  return geo;
}

// --- the legionary scutum ---------------------------------------------------------------------------

function buildScutumImperial(): THREE.BufferGeometry {
  const b = new BoneGeometryBuilder(0.72);
  const g = new GearSculptor(b, 101);
  const shape: BoardShape = { R: 0.42, halfW: 0.25, halfH: 0.4, n: 7, thick: 0.013 };
  const MADDER = col(PAL.madder);
  const MADDER_D = col(PAL.madderDark);
  const MADDER_B = col(PAL.madderBright);
  const OCHRE = col(PAL.weld);
  const OCHRE_D = col(toneHex(PAL.saffron, -0.08));
  const CREAM = col(PAL.boneBright);

  const emblem = (xm: number, zm: number): { m: number; shade: number; hi: number } => {
    let m = 0;
    let shade = 0;
    let hi = 0;
    const ax = Math.abs(xm);
    const az = Math.abs(zm);
    // four wings, each a fan of four feathers swept back from the boss plate
    for (let k = 0; k < 3; k++) {
      const th = 0.16 + 0.42 * k;
      const dx = Math.sin(th);
      const dz = Math.cos(th);
      const len = 0.225 - 0.045 * k;
      const s = sdSeg(ax, az, 0.09 + dx * 0.024, 0.088 + dz * 0.024, 0.09 + dx * len, 0.088 + dz * len);
      const r = lerp(0.024, 0.0115, s.t);
      const c = cover(s.d - r);
      if (c > m) {
        m = c;
        // each feather is lit on its upper side and has a quill line
        shade = smoothstep(0.2, 1, s.d / r) * 0.55;
        hi = (1 - smoothstep(0.0, 0.3, s.d / r)) * 0.5;
      }
    }
    // the thunderbolt: a twisted shaft above and below the boss, ending in a barbed head
    const zig = 0.011 * Math.sin((az - 0.115) * 62);
    const sShaft = az > 0.108 && az < 0.3 ? Math.abs(xm * Math.sign(zm || 1) - zig) - 0.0085 : 1;
    const cS = cover(sShaft);
    if (cS > m) {
      m = cS;
      shade = 0.15;
      hi = 0.2;
    }
    const cHead = cover(inTriangle(ax, az, [0, 0.365], [0.036, 0.292], [0, 0.305]));
    if (cHead > m) {
      m = cHead;
      shade = 0.1;
      hi = 0.3;
    }
    // a short lightning dart to each side, between the wings
    const dart = sdSeg(ax, az, 0.118, 0.0, 0.2, 0.0);
    const cD = cover(dart.d - lerp(0.009, 0.003, dart.t));
    if (cD > m) {
      m = cD;
      shade = 0.2;
      hi = 0.1;
    }
    return { m, shade, hi };
  };

  const face: FacePaint = {
    paint: (xm, zm, dEdge) => {
      const slow = vnoise(xm * 7 + 3, zm * 5, 4);
      const c = MADDER.clone().lerp(MADDER_D, slow * 0.4 + smoothstep(-0.12, -0.4, zm) * 0.3).lerp(MADDER_B, smoothstep(0.55, 0.95, vnoise(xm * 11, zm * 3.5, 9)) * 0.35);
      // two ruled border lines, painted by hand so they waver
      const wav = (vnoise(xm * 22, zm * 22, 2) - 0.5) * 0.004;
      const l1 = cover(Math.abs(dEdge - 0.042 + wav) - 0.007, 0.003);
      c.lerp(OCHRE, l1);
      const e = emblem(xm, zm);
      if (e.m > 0) {
        const o = OCHRE.clone().lerp(OCHRE_D, e.shade).lerp(CREAM, e.hi * 0.45);
        c.lerp(o, e.m);
      }
      return c;
    },
    wear: (xm, zm, dEdge) => {
      const rim = (1 - smoothstep(0.0, 0.05, dEdge)) * 0.7;
      const foot = smoothstep(-0.2, -0.4, zm) * 0.4;
      const scuff = smoothstep(0.7, 0.92, vnoise(xm * 13 + 5, zm * 8, 21)) * 0.55;
      // dirt gathers round the boss plate
      const plate = Math.max(Math.abs(xm), Math.abs(zm));
      const grime = -0.5 * (1 - smoothstep(0.0, 0.016, Math.abs(plate - 0.1)));
      return clamp(rim + foot + scuff, 0, 0.95) + grime;
    },
  };
  buildBoard(g, shape, face, { nu: 48, nv: 78, backBase: PAL.ash, plankW: 0.052, rimColor: PAL.brass, rimBright: PAL.brassBright, nails: 34 });

  // boss plate: a square of brass bent to the board, its border punched, an iron dome riveted through
  const p = new THREE.Vector3();
  const plateHalf = 0.098;
  g.patch(
    10,
    10,
    (u, v, out) => boardPoint(shape, lerp(-plateHalf, plateHalf, u), lerp(-plateHalf, plateHalf, v), -0.0045, out),
    {
      color: PAL.brass,
      topColor: PAL.brassBright,
      materialType: MAT_BRONZE,
      thickness: 0.0045,
      plumMask: 0.2,
      edgeWidth: 0.1,
      edgeBevel: 1.0,
      crease: (u, v) => {
        const d = Math.min(u, 1 - u, v, 1 - v);
        // an engraved line inside the border, and the shadow where the dome's flange sits
        const line = 1 - smoothstep(0.0, 0.035, Math.abs(d - 0.13));
        const r = Math.hypot(u - 0.5, v - 0.5);
        return -0.6 * line - 0.5 * (1 - smoothstep(0.0, 0.04, Math.abs(r - 0.4)));
      },
    }
  );
  g.lathe(
    [
      [0.083, 0.0],
      [0.08, 0.006],
      [0.07, 0.008],
      [0.066, 0.018],
      [0.057, 0.04],
      [0.04, 0.056],
      [0.02, 0.064],
      [0, 0.066],
    ],
    18,
    { color: PAL.iron, topColor: PAL.ironBright, bottomColor: PAL.ironDark, materialType: MAT_METAL, pos: [0.0045, 0, 0], rot: aimY([1, 0, 0]), plumMask: 0.15, bevelBoost: 1.2, bottomCreaseAO: 0.5 }
  );
  for (const [xm, zm] of [
    [-0.082, -0.082],
    [0.082, -0.082],
    [-0.082, 0.082],
    [0.082, 0.082],
    [0, -0.086],
    [0, 0.086],
    [-0.086, 0],
    [0.086, 0],
  ] as const) {
    boardPoint(shape, xm, zm, -0.0045, p);
    g.rivet([p.x, p.y, p.z], boardNormal(shape, xm, zm), 0.0075, { color: PAL.brassBright, materialType: MAT_BRONZE, plumMask: 0.1 });
  }
  // back: framing strips, the grip, and a hide carrying strap looped from the top bar
  for (const zm of [-0.27, 0.27]) backBatten(g, shape, [-0.22, zm], [0.22, zm], 0.03, 0.009, PAL.oak, MAT_WOOD_Z);
  for (const xm of [-0.14, 0.14]) backBatten(g, shape, [xm, -0.36], [xm, 0.36], 0.026, 0.008, toneHex(PAL.oak, 0.03), MAT_WOOD_Z);
  for (const zm of [-0.075, 0.075]) backBatten(g, shape, [-0.14, zm], [0.14, zm], 0.024, 0.008, PAL.oakDark, MAT_WOOD_Z);
  gripBar(g, shape, 0.064, 0.026, 0.065);
  return mountOnHand(finishGeometry(b, "OffHand_scutum_imperial"), -(shape.thick + 0.064), -0.44, 0.03, 0.065, 0.056);
}

// --- the praetorian's oval shield -------------------------------------------------------------------

function buildScutumPraetorian(): THREE.BufferGeometry {
  const b = new BoneGeometryBuilder(0.72);
  const g = new GearSculptor(b, 202);
  const shape: BoardShape = { R: 0.46, halfW: 0.255, halfH: 0.43, n: 2.2, thick: 0.013 };
  const FIELD = col("#7b2924");
  const FIELD_D = col("#531a17");
  const GOLD = col(PAL.gilt);
  const GOLD_D = col(PAL.brassDark);
  const GOLD_B = col(PAL.giltBright);

  /** a scorpion, head up, about 19 cm long, centred at (0, cz) */
  const scorpion = (xm: number, zmIn: number, cz: number, flip: number): number => {
    const zm = (zmIn - cz) * flip;
    const ax = Math.abs(xm);
    let m = 0;
    // body: three plump segments tapering to the tail
    for (const [z, rx, rz] of [
      [0.03, 0.022, 0.024],
      [0.0, 0.019, 0.02],
      [-0.026, 0.014, 0.016],
    ] as const) {
      m = Math.max(m, cover((Math.hypot(xm / rx, (zm - z) / rz) - 1) * rx));
    }
    // tail: beads curling over to one side, ending in the sting
    const tail: [number, number, number][] = [
      [0.0, -0.046, 0.0095],
      [0.004, -0.062, 0.0085],
      [0.013, -0.075, 0.008],
      [0.026, -0.08, 0.0075],
      [0.037, -0.072, 0.007],
      [0.041, -0.058, 0.0065],
    ];
    for (const [tx, tz, r] of tail) m = Math.max(m, cover(Math.hypot(xm - tx, zm - tz) - r));
    m = Math.max(m, cover(inTriangle(xm, zm, [0.036, -0.052], [0.046, -0.052], [0.034, -0.034])));
    // claws: two arms reaching forward, each with an open pincer
    const arm = sdSeg(ax, zm, 0.016, 0.044, 0.04, 0.066);
    m = Math.max(m, cover(arm.d - 0.0055));
    const p1 = sdSeg(ax, zm, 0.04, 0.066, 0.05, 0.094);
    m = Math.max(m, cover(p1.d - lerp(0.0085, 0.003, p1.t)));
    const p2 = sdSeg(ax, zm, 0.04, 0.066, 0.03, 0.09);
    m = Math.max(m, cover(p2.d - lerp(0.006, 0.0025, p2.t)));
    // four legs a side
    for (let k = 0; k < 4; k++) {
      const z0 = 0.026 - k * 0.014;
      const leg = sdSeg(ax, zm, 0.016, z0, 0.046, z0 - 0.012 - k * 0.004);
      m = Math.max(m, cover(leg.d - 0.0032));
    }
    return m;
  };

  const face: FacePaint = {
    paint: (xm, zm, dEdge) => {
      const slow = vnoise(xm * 6 + 1, zm * 5, 14);
      const c = FIELD.clone().lerp(FIELD_D, slow * 0.45 + smoothstep(-0.15, -0.42, zm) * 0.3);
      // gilt border
      const wav = (vnoise(xm * 22, zm * 22, 6) - 0.5) * 0.004;
      c.lerp(GOLD, cover(Math.abs(dEdge - 0.034 + wav) - 0.006));
      // laurel wreath round the boss: leaves in pairs along a ring
      const r = Math.hypot(xm, zm);
      const ang = Math.atan2(zm, xm);
      const ringD = Math.abs(r - 0.135);
      if (ringD < 0.04) {
        const leaves = 22;
        const f = ((ang / (Math.PI * 2)) * leaves + 100) % 1;
        // each leaf: a pointed oval leaning along the ring, one outside and one inside
        const along = (f - 0.5) * ((Math.PI * 2 * 0.135) / leaves);
        const across = r - 0.135;
        for (const side of [-1, 1] as const) {
          const lx = along - 0.002;
          const lz = across - side * 0.012 - along * 0.35 * side;
          const d = Math.hypot(lx / 0.017, lz / 0.0075) - 1;
          const m = cover(d * 0.0075, 0.0035);
          c.lerp(side > 0 ? GOLD : GOLD_B, m);
        }
        c.lerp(GOLD_D, cover(ringD - 0.0025) * 0.8);
      }
      // scorpions above and below
      const sc = Math.max(scorpion(xm, zm, 0.275, 1), scorpion(xm, zm, -0.275, -1));
      c.lerp(GOLD.clone().lerp(GOLD_B, vnoise(xm * 60, zm * 60, 3) * 0.5), sc);
      // stars to either side of each scorpion
      for (const sz of [-1, 1] as const) {
        for (const sx of [-1, 1] as const) {
          const dx = xm - sx * 0.105;
          const dz = zm - sz * 0.215;
          const rr = Math.hypot(dx, dz);
          const a2 = Math.atan2(dz, dx);
          const star = rr - (0.011 + 0.008 * Math.pow(Math.abs(Math.cos(a2 * 3)), 3));
          c.lerp(GOLD_B, cover(star, 0.003));
        }
      }
      return c;
    },
    wear: (xm, zm, dEdge) => {
      const rim = (1 - smoothstep(0.0, 0.05, dEdge)) * 0.6;
      const foot = smoothstep(-0.25, -0.43, zm) * 0.35;
      const scuff = smoothstep(0.74, 0.93, vnoise(xm * 12 + 9, zm * 8, 33)) * 0.45;
      const r = Math.hypot(xm, zm);
      const grime = -0.5 * (1 - smoothstep(0.0, 0.014, Math.abs(r - 0.092)));
      return clamp(rim + foot + scuff, 0, 0.9) + grime;
    },
  };
  buildBoard(g, shape, face, { nu: 44, nv: 74, backBase: PAL.oak, plankW: 0.055, rimColor: PAL.gilt, rimBright: PAL.giltBright, nails: 30 });

  // round gilt boss on a flanged plate, a rosette punched round it
  const p = new THREE.Vector3();
  g.lathe(
    [
      [0.094, 0.0],
      [0.094, 0.004],
      [0.078, 0.006],
      [0.072, 0.012],
      [0.064, 0.034],
      [0.046, 0.052],
      [0.022, 0.062],
      [0.008, 0.064],
      [0.006, 0.07],
      [0, 0.072],
    ],
    20,
    { color: PAL.gilt, topColor: PAL.giltBright, bottomColor: PAL.brassDark, materialType: MAT_BRONZE, pos: [-0.004, 0, 0], rot: aimY([1, 0, 0]), plumMask: 0.15, bevelBoost: 1.2, bottomCreaseAO: 0.55 }
  );
  for (let k = 0; k < 10; k++) {
    const a = (k / 10) * Math.PI * 2;
    const xm = Math.cos(a) * 0.084;
    const zm = Math.sin(a) * 0.084;
    boardPoint(shape, xm, zm, 0, p);
    g.rivet([p.x + 0.003, p.y, p.z], boardNormal(shape, xm, zm), 0.006, { color: PAL.giltBright, materialType: MAT_BRONZE, plumMask: 0.1 });
  }
  for (const zm of [-0.29, 0.29]) backBatten(g, shape, [-0.18, zm], [0.18, zm], 0.03, 0.009, PAL.oakDark, MAT_WOOD_Z);
  for (const xm of [-0.13, 0.13]) backBatten(g, shape, [xm, -0.36], [xm, 0.36], 0.026, 0.008, PAL.walnut, MAT_WOOD_Z);
  for (const zm of [-0.075, 0.075]) backBatten(g, shape, [-0.13, zm], [0.13, zm], 0.024, 0.008, PAL.walnut, MAT_WOOD_Z);
  gripBar(g, shape, 0.064, 0.026, 0.065);
  return mountOnHand(finishGeometry(b, "OffHand_scutum_praetorian"), -(shape.thick + 0.064), -0.42, 0.03, 0.065, 0.056);
}

// --- the gladiator's round parma --------------------------------------------------------------------

function buildParma(): THREE.BufferGeometry {
  const b = new BoneGeometryBuilder(0.72);
  const g = new GearSculptor(b, 303);
  const R = 0.25;
  const shape: BoardShape = { R: 0.72, halfW: R, halfH: R, n: 2, thick: 0.012, dome: true };
  const WOAD = col(PAL.woad);
  const WOAD_D = col(PAL.woadDark);
  const WOAD_B = col(PAL.woadBright);
  const OCHRE = col(PAL.weld);
  const CREAM = col(PAL.boneBright);
  const face: FacePaint = {
    paint: (xm, zm) => {
      const r = Math.hypot(xm, zm);
      const a = Math.atan2(zm, xm);
      const slow = vnoise(xm * 8, zm * 8, 5);
      const c = WOAD.clone().lerp(WOAD_D, slow * 0.5).lerp(WOAD_B, smoothstep(0.6, 0.95, vnoise(xm * 15, zm * 15, 8)) * 0.3);
      // a sun of twelve tapering rays between two painted rings
      const rays = 12;
      const f = Math.abs((((a / (Math.PI * 2)) * rays + 100.5) % 1) - 0.5);
      const rayHalf = lerp(0.022, 0.002, clamp((r - 0.085) / 0.105, 0, 1));
      const ray = r > 0.082 && r < 0.192 ? cover(f * ((Math.PI * 2 * r) / rays) - rayHalf, 0.0035) : 0;
      c.lerp(OCHRE, ray);
      const wav = (vnoise(a * 9, r * 40, 4) - 0.5) * 0.003;
      c.lerp(OCHRE, cover(Math.abs(r - 0.206 + wav) - 0.006));
      c.lerp(CREAM, cover(Math.abs(r - 0.222 + wav) - 0.0025) * 0.9);
      c.lerp(OCHRE, cover(Math.abs(r - 0.078) - 0.0045));
      return c;
    },
    wear: (xm, zm) => {
      const r = Math.hypot(xm, zm);
      const rim = smoothstep(0.19, 0.245, r) * 0.6;
      const scuff = smoothstep(0.7, 0.92, vnoise(xm * 14 + 2, zm * 14, 41)) * 0.5;
      const grime = -0.5 * (1 - smoothstep(0.0, 0.014, Math.abs(r - 0.07)));
      return clamp(rim + scuff, 0, 0.9) + grime;
    },
  };
  buildBoard(g, shape, face, { nu: 44, nv: 44, backBase: PAL.ash, plankW: 0.062, rimColor: PAL.bronze, rimBright: PAL.bronzeBright, nails: 20 });
  // bronze boss, turned with a step and a small button, and a flange of eight petals
  g.lathe(
    [
      [0.068, 0.0],
      [0.066, 0.005],
      [0.056, 0.007],
      [0.052, 0.014],
      [0.046, 0.034],
      [0.03, 0.048],
      [0.012, 0.054],
      [0.011, 0.062],
      [0.006, 0.066],
      [0, 0.067],
    ],
    18,
    { color: PAL.bronze, topColor: PAL.bronzeBright, bottomColor: PAL.bronzeDark, materialType: MAT_BRONZE, pos: [-0.001, 0, 0], rot: aimY([1, 0, 0]), plumMask: 0.15, bevelBoost: 1.2, bottomCreaseAO: 0.55 }
  );
  const p = new THREE.Vector3();
  for (let k = 0; k < 8; k++) {
    const a = (k / 8) * Math.PI * 2 + 0.2;
    const xm = Math.cos(a) * 0.06;
    const zm = Math.sin(a) * 0.06;
    boardPoint(shape, xm, zm, 0, p);
    g.rivet([p.x + 0.004, p.y, p.z], boardNormal(shape, xm, zm), 0.0055, { color: PAL.bronzeBright, materialType: MAT_BRONZE, plumMask: 0.1 });
  }
  // back: a cross of battens and a hide arm loop beside the grip
  backBatten(g, shape, [-0.2, 0], [-0.085, 0], 0.026, 0.008, PAL.oak, MAT_WOOD_Z);
  backBatten(g, shape, [0.085, 0], [0.2, 0], 0.026, 0.008, PAL.oak, MAT_WOOD_Z);
  backBatten(g, shape, [0, -0.2], [0, -0.07], 0.026, 0.008, PAL.oakDark, MAT_WOOD_Z);
  backBatten(g, shape, [0, 0.07], [0, 0.2], 0.026, 0.008, PAL.oakDark, MAT_WOOD_Z);
  gripBar(g, shape, 0.058, 0.026, 0.065);
  return mountOnHand(finishGeometry(b, "OffHand_parma_gladiator"), -(shape.thick + 0.058), -0.34, 0.0, 0.065, 0.054);
}

// --- the retiarius' net -----------------------------------------------------------------------------

function buildNet(): THREE.BufferGeometry {
  const b = new BoneGeometryBuilder(0.6);
  const g = new GearSculptor(b, 404);
  // The net hangs gathered from the fist (down the arm's line, -Y): a long bag of knotted hemp, its
  // mouth weighted with lead, the casting line coiled at the wrist.
  const L = 0.56;
  const top = -0.06;
  const env = (t: number): number => 0.02 + 0.15 * Math.pow(clamp(t, 0, 1), 1.15) * (1 - 0.1 * smoothstep(0.86, 1, t));
  const M = 10;
  const twist = 2.5;
  const cordAt = (k: number, dir: number, t: number, out: V3): V3 => {
    const a = (k / M) * Math.PI * 2 + dir * twist * t + (dir > 0 ? 0 : Math.PI / M);
    // the bag sags and is never round
    const r = env(t) * (1 + 0.12 * Math.sin(a * 2 + 1.3) * t);
    out[0] = Math.cos(a) * r + 0.012 * t;
    out[1] = top - L * t;
    out[2] = Math.sin(a) * r * 0.82 - 0.02 * t * t;
    return out;
  };
  for (const dir of [1, -1] as const) {
    for (let k = 0; k < M; k++) {
      const pts: V3[] = [];
      for (let i = 0; i <= 12; i++) pts.push(cordAt(k, dir, i / 12, [0, 0, 0]));
      g.cord(pts, 0.0042, { color: g.tone(PAL.hemp, 0.05), bottomColor: PAL.hempDark, materialType: MAT_ORGANIC, segs: 14, sides: 4, plumMask: 0.25 });
    }
  }
  // the hem rope round the mouth, and the lead weights sewn to it
  const hem: V3[] = [];
  const hemN = 28;
  for (let i = 0; i <= hemN + 2; i++) {
    const a = (i / hemN) * Math.PI * 2;
    const r = env(1) * (1 + 0.12 * Math.sin(a * 2 + 1.3));
    hem.push([Math.cos(a) * r + 0.012, top - L + 0.008 * Math.sin(a * 3), Math.sin(a) * r * 0.82 - 0.02]);
  }
  g.cord(hem, 0.0068, { color: PAL.hempDark, topColor: PAL.hemp, materialType: MAT_ORGANIC, segs: 60, sides: 6, plumMask: 0.3 });
  for (let k = 0; k < 9; k++) {
    const a = (k / 9) * Math.PI * 2 + 0.3;
    const r = env(1) * (1 + 0.12 * Math.sin(a * 2 + 1.3));
    const x = Math.cos(a) * r + 0.012;
    const z = Math.sin(a) * r * 0.82 - 0.02;
    const y = top - L + 0.008 * Math.sin(a * 3);
    g.cord(
      [
        [x, y, z],
        [x * 1.04, y - 0.022, z * 1.04],
      ],
      0.003,
      { color: PAL.hempDark, materialType: MAT_ORGANIC, segs: 3, sides: 4, plumMask: 0.2 }
    );
    g.lathe(
      [
        [0, -0.02],
        [0.012, -0.015],
        [0.0145, -0.004],
        [0.009, 0.008],
        [0, 0.011],
      ],
      6,
      { color: g.tone(PAL.lead, 0.04), topColor: PAL.ironBright, materialType: MAT_METAL, pos: [x * 1.04, y - 0.03, z * 1.04], plumMask: 0.3, bevelBoost: 0.8 }
    );
  }
  // the gathered neck held cleanly in the fist (y <= +0.025 so it never cuts up into the forearm), whipped with a thong
  g.cord(
    [
      [0.015, 0.024, 0],
      [0.012, -0.008, 0],
      [0.004, -0.068, 0],
    ],
    (t) => lerp(0.016, 0.023, t),
    { color: PAL.hemp, bottomColor: PAL.hempDark, materialType: MAT_ORGANIC, segs: 6, sides: 8, plumMask: 0.2 }
  );
  for (let i = 0; i < 4; i++) {
    g.ring([0.006, -0.052 - i * 0.0075, 0], [0, 1, 0], 0.024, 0.0042, { color: g.tone(PAL.leather, 0.04), materialType: MAT_LEATHER, plumMask: 0.2, sides: 5, segs: 12 });
  }
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2;
    g.cord(
      [
        [0.028 + Math.cos(a) * 0.008, 0.014, Math.sin(a) * 0.008],
        [0.056 + Math.cos(a) * 0.012, 0.018, Math.sin(a) * 0.014],
        [0.076 + Math.cos(a) * 0.015, 0.006 - g.rnd() * 0.018, Math.sin(a) * 0.018],
      ],
      (t) => lerp(0.005, 0.003, t),
      { color: g.tone(PAL.hemp, 0.05), materialType: MAT_HAIR, segs: 5, sides: 4, plumMask: 0.2 }
    );
  }
  // the casting line: three coils hanging cleanly outside the outer face of the fist (+X >= 0.072)
  for (let i = 0; i < 3; i++) {
    g.ring([0.088 + i * 0.011, -0.078 - i * 0.008, -0.018 - i * 0.004], [1.0, 0.14, 0.22 - i * 0.12], 0.064 - i * 0.005, 0.0058, {
      color: g.tone(PAL.hempDark, 0.04),
      materialType: MAT_ORGANIC,
      plumMask: 0.3,
      sides: 6,
      segs: 22,
      scale: [1, 1.35, 1],
    });
  }
  return finishGeometry(b, "OffHand_retiarius_net");
}

export function buildOffHandGeometry(id: OffHandId): THREE.BufferGeometry {
  switch (id) {
    case "scutum_imperial":
      return buildScutumImperial();
    case "scutum_praetorian":
      return buildScutumPraetorian();
    case "parma_gladiator":
      return buildParma();
    case "retiarius_net":
      return buildNet();
  }
}
