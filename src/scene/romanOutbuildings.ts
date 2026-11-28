import * as THREE from "three";
import {
  APIARIUM_BOX,
  COMPITUM_SHRINE_SPOT,
  FABRICA_BOX,
  GRAIN_SILO_SPOT,
  HORREUM_BOX,
  PISTRINUM_FURNUS_BOX,
  PLAUSTRUM_CART_BOX,
  TORCULARIUM_BOX,
} from "./farmEstateLayout";
import { clamp01, mulberry32, sampleGladeField } from "./noise";
import type { AtmosphereState } from "./skyAndLighting";
import { createSoftPuffTexture } from "./textures";
import type { VillaAnchors } from "./villaEnhancer";

export interface RomanOutbuildingsSystem {
  group: THREE.Group;
  update: (elapsed: number, windStrength: number, atmo: AtmosphereState) => void;
  dispose: () => void;
}

/**
 * Per-piece metadata packed into `aObMeta` (vec4) for Tiny Glade procedural shaders:
 * - x: pieceHash in [0, 1) — decorrelates 3D FBM grain across adjacent blocks, tiles & planks
 * - y: floor(subType) + clamp(gradT, 0.002, 0.998) — rock/clay/wood subtype + vertical/slope gradient
 * - z: edgeMask in [0, 1] — chiseled arris bevel highlight & mortar-joint tuck
 * - w: localGroundY — world Y of ground/terrace beneath piece for #3b263e plum contact darkening
 */
interface PieceMeta {
  hash: number;
  subType: number;
  gradT?: number;
  edgeMask?: number;
  groundY: number;
}

type ProfileRing = [radius: number, relY: number, edgeMask: number];

type LatheColorFn = (
  uFrac: number,
  vFrac: number,
  worldX: number,
  worldY: number,
  worldZ: number,
  out: THREE.Color
) => void;

const GLSL_OUTBUILDING_NOISE = /* glsl */ `
  float obHash3(vec3 p) {
    p = fract(p * 0.3183099 + vec3(0.11, 0.23, 0.37));
    p *= 17.0;
    return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
  }

  float obNoise3(vec3 x) {
    vec3 i = floor(x);
    vec3 f = fract(x);
    f = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(
        mix(obHash3(i + vec3(0.0, 0.0, 0.0)), obHash3(i + vec3(1.0, 0.0, 0.0)), f.x),
        mix(obHash3(i + vec3(0.0, 1.0, 0.0)), obHash3(i + vec3(1.0, 1.0, 0.0)), f.x),
        f.y
      ),
      mix(
        mix(obHash3(i + vec3(0.0, 0.0, 1.0)), obHash3(i + vec3(1.0, 0.0, 1.0)), f.x),
        mix(obHash3(i + vec3(0.0, 1.0, 1.0)), obHash3(i + vec3(1.0, 1.0, 1.0)), f.x),
        f.y
      ),
      f.z
    );
  }

  float obFbm3(vec3 p) {
    float s = 0.0;
    s += 0.53 * obNoise3(p);
    s += 0.28 * obNoise3(p * 2.07 + 3.17);
    s += 0.19 * obNoise3(p * 4.31 + 7.53);
    return s;
  }

  float obHash2(vec2 p) {
    p = fract(p * vec2(127.1, 311.7));
    p += dot(p, p + 34.23);
    return fract(p.x * p.y);
  }

  float obNoise2(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(obHash2(i), obHash2(i + vec2(1.0, 0.0)), f.x),
      mix(obHash2(i + vec2(0.0, 1.0)), obHash2(i + vec2(1.0, 1.0)), f.x),
      f.y
    );
  }

  vec3 obSrgb(float r, float g, float b) {
    return pow(vec3(r, g, b) / 255.0, vec3(2.2));
  }
`;

function packSubGrad(subType: number, gradT: number): number {
  return Math.floor(subType) + Math.max(0.002, Math.min(0.998, gradT));
}

function maxGroundInBox(
  minX: number,
  maxX: number,
  minZ: number,
  maxZ: number,
  steps = 4
): { minY: number; maxY: number } {
  let minY = Infinity;
  let maxY = -Infinity;
  for (let ix = 0; ix <= steps; ix++) {
    const x = minX + ((maxX - minX) * ix) / steps;
    for (let iz = 0; iz <= steps; iz++) {
      const z = minZ + ((maxZ - minZ) * iz) / steps;
      const h = sampleGladeField(x, z).height;
      if (h < minY) minY = h;
      if (h > maxY) maxY = h;
    }
  }
  return { minY, maxY };
}

/**
 * High-speed static BufferGeometry accumulator with vertex colors, UVs, and `aObMeta` (vec4)
 * for chiseled chamfered ashlar masonry, sagging terracotta roofs, pegged oak joinery,
 * radial brick voussoirs, lathe vessels, and twisted swept tubes.
 */
class OutbuildingBatch {
  private pos: number[] = [];
  private norm: number[] = [];
  private col: number[] = [];
  private uv: number[] = [];
  private meta: number[] = [];
  private idx: number[] = [];

  private readonly tmpA = new THREE.Vector3();
  private readonly tmpB = new THREE.Vector3();
  private readonly tmpN = new THREE.Vector3();
  private readonly tmpV = new THREE.Vector3();
  private readonly tmpC = new THREE.Color();
  private readonly mat4 = new THREE.Matrix4();
  private readonly normMat = new THREE.Matrix3();
  private readonly quat = new THREE.Quaternion();
  private readonly euler = new THREE.Euler();
  private readonly scaleV = new THREE.Vector3();
  private readonly transV = new THREE.Vector3();

  get vertexCount(): number {
    return this.pos.length / 3;
  }

  pushVertex(
    px: number,
    py: number,
    pz: number,
    nx: number,
    ny: number,
    nz: number,
    c: THREE.Color,
    u: number,
    v: number,
    pieceHash: number,
    subType: number,
    gradT: number,
    edgeMask: number,
    groundY: number
  ): number {
    const id = this.pos.length / 3;
    this.pos.push(px, py, pz);
    this.norm.push(nx, ny, nz);
    this.col.push(c.r, c.g, c.b);
    this.uv.push(u, v);
    this.meta.push(
      pieceHash,
      packSubGrad(subType, gradT),
      clamp01(edgeMask),
      groundY
    );
    return id;
  }

  pushIndex3(a: number, b: number, c: number): void {
    this.idx.push(a, b, c);
  }

  addTri(
    p0: THREE.Vector3,
    p1: THREE.Vector3,
    p2: THREE.Vector3,
    c0: THREE.Color,
    c1: THREE.Color,
    c2: THREE.Color,
    meta: PieceMeta,
    e0 = 0.25,
    e1 = 0.25,
    e2 = 0.25
  ): void {
    this.tmpA.subVectors(p1, p0);
    this.tmpB.subVectors(p2, p0);
    this.tmpN.crossVectors(this.tmpA, this.tmpB);
    if (this.tmpN.lengthSq() > 1e-12) {
      this.tmpN.normalize();
    } else {
      this.tmpN.set(0, 1, 0);
    }
    const gT = meta.gradT ?? 0.5;
    const i0 = this.pushVertex(
      p0.x,
      p0.y,
      p0.z,
      this.tmpN.x,
      this.tmpN.y,
      this.tmpN.z,
      c0,
      0,
      0,
      meta.hash,
      meta.subType,
      gT,
      e0,
      meta.groundY
    );
    const i1 = this.pushVertex(
      p1.x,
      p1.y,
      p1.z,
      this.tmpN.x,
      this.tmpN.y,
      this.tmpN.z,
      c1,
      1,
      0,
      meta.hash,
      meta.subType,
      gT,
      e1,
      meta.groundY
    );
    const i2 = this.pushVertex(
      p2.x,
      p2.y,
      p2.z,
      this.tmpN.x,
      this.tmpN.y,
      this.tmpN.z,
      c2,
      0.5,
      1,
      meta.hash,
      meta.subType,
      gT,
      e2,
      meta.groundY
    );
    this.idx.push(i0, i1, i2);
  }

  addQuad(
    p0: THREE.Vector3,
    p1: THREE.Vector3,
    p2: THREE.Vector3,
    p3: THREE.Vector3,
    c0: THREE.Color,
    c1: THREE.Color,
    c2: THREE.Color,
    c3: THREE.Color,
    meta: PieceMeta,
    edgeMask = 0.2,
    gradBottom = meta.gradT ?? 0.25,
    gradTop = meta.gradT ?? 0.75
  ): void {
    this.tmpA.subVectors(p1, p0);
    this.tmpB.subVectors(p3, p0);
    this.tmpN.crossVectors(this.tmpA, this.tmpB);
    if (this.tmpN.lengthSq() > 1e-12) {
      this.tmpN.normalize();
    } else {
      this.tmpN.set(0, 1, 0);
    }
    const i0 = this.pushVertex(
      p0.x,
      p0.y,
      p0.z,
      this.tmpN.x,
      this.tmpN.y,
      this.tmpN.z,
      c0,
      0,
      0,
      meta.hash,
      meta.subType,
      gradBottom,
      edgeMask,
      meta.groundY
    );
    const i1 = this.pushVertex(
      p1.x,
      p1.y,
      p1.z,
      this.tmpN.x,
      this.tmpN.y,
      this.tmpN.z,
      c1,
      1,
      0,
      meta.hash,
      meta.subType,
      gradBottom,
      edgeMask,
      meta.groundY
    );
    const i2 = this.pushVertex(
      p2.x,
      p2.y,
      p2.z,
      this.tmpN.x,
      this.tmpN.y,
      this.tmpN.z,
      c2,
      1,
      1,
      meta.hash,
      meta.subType,
      gradTop,
      edgeMask,
      meta.groundY
    );
    const i3 = this.pushVertex(
      p3.x,
      p3.y,
      p3.z,
      this.tmpN.x,
      this.tmpN.y,
      this.tmpN.z,
      c3,
      0,
      1,
      meta.hash,
      meta.subType,
      gradTop,
      edgeMask,
      meta.groundY
    );
    this.idx.push(i0, i1, i2, i0, i2, i3);
  }

  /**
   * Oriented sharp/edge-masked rectangular box for slats, boards, frames, and bricks.
   */
  addBox(
    cx: number,
    cy: number,
    cz: number,
    sx: number,
    sy: number,
    sz: number,
    yaw: number,
    pitch: number,
    roll: number,
    colBottom: THREE.Color,
    colTop: THREE.Color,
    meta: PieceMeta
  ): void {
    this.euler.set(pitch, yaw, roll, "YXZ");
    this.quat.setFromEuler(this.euler);
    this.transV.set(cx, cy, cz);
    this.scaleV.set(sx, sy, sz);
    this.mat4.compose(this.transV, this.quat, this.scaleV);
    this.normMat.getNormalMatrix(this.mat4);

    const pAttr = SHARED_BOX_GEO.getAttribute("position") as THREE.BufferAttribute;
    const nAttr = SHARED_BOX_GEO.getAttribute("normal") as THREE.BufferAttribute;
    const uAttr = SHARED_BOX_GEO.getAttribute("uv") as THREE.BufferAttribute;
    const index = SHARED_BOX_GEO.getIndex();
    const base = this.vertexCount;
    const edge = meta.edgeMask ?? 0.68;

    for (let i = 0; i < pAttr.count; i++) {
      const lx = pAttr.getX(i);
      const ly = pAttr.getY(i);
      const lz = pAttr.getZ(i);
      this.tmpV.set(lx, ly, lz).applyMatrix4(this.mat4);
      this.tmpN
        .set(nAttr.getX(i), nAttr.getY(i), nAttr.getZ(i))
        .applyMatrix3(this.normMat)
        .normalize();
      const tY = clamp01(ly + 0.5);
      this.tmpC.copy(colBottom).lerp(colTop, tY);
      const gT =
        meta.gradT !== undefined ? meta.gradT : 0.12 + 0.82 * tY;
      this.pushVertex(
        this.tmpV.x,
        this.tmpV.y,
        this.tmpV.z,
        this.tmpN.x,
        this.tmpN.y,
        this.tmpN.z,
        this.tmpC,
        uAttr.getX(i),
        uAttr.getY(i),
        meta.hash,
        meta.subType,
        gT,
        edge,
        meta.groundY
      );
    }
    if (index) {
      const arr = index.array;
      for (let k = 0; k < arr.length; k++) {
        this.idx.push(base + arr[k]);
      }
    }
  }

  /**
   * Genuine 3D chamfered/beveled ashlar block or heavy dressed beam (8-point octagonal plan
   * lofted across 4 height levels = crisp 45-deg side & top/bottom bevels that catch sunlight!).
   */
  addChamferedBlock(
    cx: number,
    cy: number,
    cz: number,
    sx: number,
    sy: number,
    sz: number,
    yaw: number,
    pitch: number,
    roll: number,
    bevel: number,
    colBottom: THREE.Color,
    colTop: THREE.Color,
    meta: PieceMeta
  ): void {
    const hx = sx * 0.5;
    const hy = sy * 0.5;
    const hz = sz * 0.5;
    const b = Math.min(bevel, hx * 0.36, hy * 0.36, hz * 0.36);
    if (b < 0.002) {
      this.addBox(cx, cy, cz, sx, sy, sz, yaw, pitch, roll, colBottom, colTop, meta);
      return;
    }

    this.euler.set(pitch, yaw, roll, "YXZ");
    this.quat.setFromEuler(this.euler);
    this.transV.set(cx, cy, cz);
    this.scaleV.set(1, 1, 1);
    this.mat4.compose(this.transV, this.quat, this.scaleV);
    this.normMat.getNormalMatrix(this.mat4);

    // Counter-clockwise octagonal perimeter in (x, z) so side quads face outward:
    const makeOct = (ihx: number, ihz: number, ib: number): [number, number][] => [
      [ihx - ib, ihz],
      [ihx, ihz - ib],
      [ihx, -ihz + ib],
      [ihx - ib, -ihz],
      [-ihx + ib, -ihz],
      [-ihx, -ihz + ib],
      [-ihx, ihz - ib],
      [-ihx + ib, ihz],
    ];

    const levels: { y: number; shrink: number; edge: number }[] = [
      { y: -hy, shrink: b, edge: 0.92 },
      { y: -hy + b, shrink: 0, edge: 0.86 },
      { y: hy - b, shrink: 0, edge: 0.86 },
      { y: hy, shrink: b, edge: 0.94 },
    ];

    const ringVerts: THREE.Vector3[][] = [];
    for (let lv = 0; lv < levels.length; lv++) {
      const sh = levels[lv].shrink;
      const oct = makeOct(
        Math.max(0.002, hx - sh),
        Math.max(0.002, hz - sh),
        Math.max(0.001, b * (sh > 0 ? 0.65 : 1.0))
      );
      const row: THREE.Vector3[] = [];
      for (let k = 0; k < 8; k++) {
        const v = new THREE.Vector3(oct[k][0], levels[lv].y, oct[k][1]).applyMatrix4(
          this.mat4
        );
        row.push(v);
      }
      ringVerts.push(row);
    }

    const cRows: THREE.Color[] = levels.map((lv) =>
      colBottom.clone().lerp(colTop, clamp01((lv.y + hy) / Math.max(0.001, sy)))
    );

    for (let lv = 0; lv < 3; lv++) {
      const g0 =
        meta.gradT !== undefined
          ? meta.gradT
          : clamp01((levels[lv].y + hy) / Math.max(0.001, sy));
      const g1 =
        meta.gradT !== undefined
          ? meta.gradT
          : clamp01((levels[lv + 1].y + hy) / Math.max(0.001, sy));
      for (let k = 0; k < 8; k++) {
        const kn = (k + 1) % 8;
        const isCornerChamfer = k % 2 === 0;
        const eVal =
          lv !== 1 || isCornerChamfer ? 0.94 : meta.edgeMask ?? 0.24;
        this.addQuad(
          ringVerts[lv][k],
          ringVerts[lv][kn],
          ringVerts[lv + 1][kn],
          ringVerts[lv + 1][k],
          cRows[lv],
          cRows[lv],
          cRows[lv + 1],
          cRows[lv + 1],
          meta,
          eVal,
          g0,
          g1
        );
      }
    }

    // Top & bottom octagonal caps
    const topCenter = new THREE.Vector3(0, hy, 0).applyMatrix4(this.mat4);
    const botCenter = new THREE.Vector3(0, -hy, 0).applyMatrix4(this.mat4);
    const topMeta: PieceMeta = {
      ...meta,
      gradT: meta.gradT ?? 0.94,
    };
    const botMeta: PieceMeta = {
      ...meta,
      gradT: meta.gradT ?? 0.06,
    };
    for (let k = 0; k < 8; k++) {
      const kn = (k + 1) % 8;
      this.addTri(
        topCenter,
        ringVerts[3][k],
        ringVerts[3][kn],
        cRows[3],
        cRows[3],
        cRows[3],
        topMeta,
        0.08,
        0.92,
        0.92
      );
      this.addTri(
        botCenter,
        ringVerts[0][kn],
        ringVerts[0][k],
        cRows[0],
        cRows[0],
        cRows[0],
        botMeta,
        0.08,
        0.92,
        0.92
      );
    }
  }

  /**
   * Sculpted spheroid / boulder / olive / loaf base with custom per-vertex deformation & color.
   */
  addSpheroid(
    cx: number,
    cy: number,
    cz: number,
    rx: number,
    ry: number,
    rz: number,
    yaw: number,
    colBottom: THREE.Color,
    colTop: THREE.Color,
    meta: PieceMeta,
    detail: "low" | "med" = "low",
    deformFn?: (lx: number, ly: number, lz: number, out: THREE.Vector3) => void
  ): void {
    const src = detail === "med" ? SHARED_SPHERE_MED : SHARED_SPHERE_LOW;
    this.euler.set(0, yaw, 0);
    this.quat.setFromEuler(this.euler);
    this.transV.set(cx, cy, cz);
    this.scaleV.set(rx, ry, rz);
    this.mat4.compose(this.transV, this.quat, this.scaleV);
    this.normMat.getNormalMatrix(this.mat4);

    const pAttr = src.getAttribute("position") as THREE.BufferAttribute;
    const nAttr = src.getAttribute("normal") as THREE.BufferAttribute;
    const uAttr = src.getAttribute("uv") as THREE.BufferAttribute;
    const index = src.getIndex();
    const base = this.vertexCount;
    const dVec = new THREE.Vector3();

    for (let i = 0; i < pAttr.count; i++) {
      const lx = pAttr.getX(i);
      const ly = pAttr.getY(i);
      const lz = pAttr.getZ(i);
      if (deformFn) {
        deformFn(lx, ly, lz, dVec);
      } else {
        dVec.set(lx, ly, lz);
      }
      this.tmpV.copy(dVec).applyMatrix4(this.mat4);
      this.tmpN
        .set(nAttr.getX(i), nAttr.getY(i), nAttr.getZ(i))
        .applyMatrix3(this.normMat)
        .normalize();
      const tY = clamp01(ly * 0.5 + 0.5);
      this.tmpC.copy(colBottom).lerp(colTop, tY);
      this.pushVertex(
        this.tmpV.x,
        this.tmpV.y,
        this.tmpV.z,
        this.tmpN.x,
        this.tmpN.y,
        this.tmpN.z,
        this.tmpC,
        uAttr.getX(i),
        uAttr.getY(i),
        meta.hash,
        meta.subType,
        meta.gradT ?? tY,
        meta.edgeMask ?? 0.22,
        meta.groundY
      );
    }
    if (index) {
      const arr = index.array;
      for (let k = 0; k < arr.length; k++) {
        this.idx.push(base + arr[k]);
      }
    }
  }

  /**
   * Revolving 3D lathe profile (for amphorae, silos, trapetum basins, mola asinaria hourglass stones,
   * modius tubs, loaves, patera bowls, and columns) with optional radial lobe sculpting.
   */
  addLatheProfile(
    cx: number,
    baseY: number,
    cz: number,
    pitchX: number,
    yawY: number,
    rollZ: number,
    profile: ProfileRing[],
    radialSegs: number,
    colorFn: LatheColorFn,
    meta: PieceMeta,
    radialModFn?: (angle: number, vFrac: number) => { rScale: number; yAdd: number }
  ): void {
    if (profile.length < 2) return;
    this.euler.set(pitchX, yawY, rollZ, "YXZ");
    this.quat.setFromEuler(this.euler);
    this.transV.set(cx, baseY, cz);
    this.scaleV.set(1, 1, 1);
    this.mat4.compose(this.transV, this.quat, this.scaleV);
    this.normMat.getNormalMatrix(this.mat4);

    const nRings = profile.length;
    const ringIndices: number[][] = [];
    const localP = new THREE.Vector3();
    const localN = new THREE.Vector3();

    for (let ir = 0; ir < nRings; ir++) {
      const [rBase, yRel, eMask] = profile[ir];
      const vFrac = ir / (nRings - 1);

      // Estimate profile slope dr/dy for smooth surface normals
      const prev = profile[Math.max(0, ir - 1)];
      const next = profile[Math.min(nRings - 1, ir + 1)];
      const dr = next[0] - prev[0];
      const dy = next[1] - prev[1];
      // Outward normal in meridian plane: (dy, -dr)
      let nrMerid = dy;
      let nyMerid = -dr;
      const mLen = Math.hypot(nrMerid, nyMerid);
      if (mLen > 1e-6) {
        nrMerid /= mLen;
        nyMerid /= mLen;
      } else {
        nrMerid = 0;
        nyMerid = yRel >= prev[1] ? 1 : -1;
      }

      const row: number[] = [];
      for (let is = 0; is <= radialSegs; is++) {
        const uFrac = is / radialSegs;
        const ang = uFrac * Math.PI * 2;
        const mod = radialModFn ? radialModFn(ang, vFrac) : { rScale: 1, yAdd: 0 };
        const r = Math.max(0, rBase * mod.rScale);
        const y = yRel + mod.yAdd;

        const ca = Math.cos(ang);
        const sa = Math.sin(ang);
        localP.set(ca * r, y, sa * r).applyMatrix4(this.mat4);
        if (rBase < 0.0005) {
          localN.set(0, ir === 0 ? -1 : 1, 0).applyMatrix3(this.normMat).normalize();
        } else {
          localN
            .set(ca * nrMerid, nyMerid, sa * nrMerid)
            .applyMatrix3(this.normMat)
            .normalize();
        }
        colorFn(uFrac, vFrac, localP.x, localP.y, localP.z, this.tmpC);
        row.push(
          this.pushVertex(
            localP.x,
            localP.y,
            localP.z,
            localN.x,
            localN.y,
            localN.z,
            this.tmpC,
            uFrac,
            vFrac,
            meta.hash,
            meta.subType,
            meta.gradT ?? vFrac,
            eMask,
            meta.groundY
          )
        );
      }
      ringIndices.push(row);
    }

    for (let ir = 0; ir < nRings - 1; ir++) {
      const r0 = ringIndices[ir];
      const r1 = ringIndices[ir + 1];
      for (let is = 0; is < radialSegs; is++) {
        // Right-handed outward winding (+Y x +Z = +X at ang = 0):
        this.idx.push(r0[is], r1[is], r1[is + 1]);
        this.idx.push(r0[is], r1[is + 1], r0[is + 1]);
      }
    }
  }

  /**
   * Twist-free parallel-transport 3D tube along an arbitrary curve.
   */
  addTube(
    points: THREE.Vector3[],
    radii: number[],
    radialSegs: number,
    colorAtT: (t: number, ang: number, out: THREE.Color) => void,
    meta: PieceMeta,
    capEnds = true
  ): void {
    const nPts = points.length;
    if (nPts < 2) return;

    const tangent = new THREE.Vector3();
    const normal = new THREE.Vector3();
    const binormal = new THREE.Vector3();
    const prevNormal = new THREE.Vector3(0, 1, 0);
    const ptCol = new THREE.Color();
    const ringBases: number[] = [];

    for (let i = 0; i < nPts; i++) {
      if (i === 0) {
        tangent.subVectors(points[1], points[0]).normalize();
      } else if (i === nPts - 1) {
        tangent.subVectors(points[nPts - 1], points[nPts - 2]).normalize();
      } else {
        tangent.subVectors(points[i + 1], points[i - 1]).normalize();
      }

      if (i === 0) {
        const ref =
          Math.abs(tangent.y) < 0.88
            ? new THREE.Vector3(0, 1, 0)
            : new THREE.Vector3(1, 0, 0);
        normal.crossVectors(tangent, ref).normalize();
      } else {
        normal
          .copy(prevNormal)
          .addScaledVector(tangent, -prevNormal.dot(tangent));
        if (normal.lengthSq() < 1e-6) {
          normal.set(1, 0, 0);
        } else {
          normal.normalize();
        }
      }
      prevNormal.copy(normal);
      binormal.crossVectors(tangent, normal).normalize();

      const r = radii[Math.min(i, radii.length - 1)];
      const t = i / (nPts - 1);
      ringBases.push(this.vertexCount);

      for (let s = 0; s < radialSegs; s++) {
        const ang = (s / radialSegs) * Math.PI * 2;
        const ca = Math.cos(ang);
        const sa = Math.sin(ang);
        const nx = normal.x * ca + binormal.x * sa;
        const ny = normal.y * ca + binormal.y * sa;
        const nz = normal.z * ca + binormal.z * sa;
        colorAtT(t, ang, ptCol);
        this.pushVertex(
          points[i].x + nx * r,
          points[i].y + ny * r,
          points[i].z + nz * r,
          nx,
          ny,
          nz,
          ptCol,
          s / radialSegs,
          t,
          meta.hash,
          meta.subType,
          meta.gradT ?? t,
          meta.edgeMask ?? 0.35,
          meta.groundY
        );
      }
    }

    for (let i = 0; i < nPts - 1; i++) {
      const r0 = ringBases[i];
      const r1 = ringBases[i + 1];
      for (let s = 0; s < radialSegs; s++) {
        const sn = (s + 1) % radialSegs;
        this.idx.push(r0 + s, r0 + sn, r1 + sn);
        this.idx.push(r0 + s, r1 + sn, r1 + s);
      }
    }

    if (capEnds) {
      if (radii[0] > 0.0012) {
        tangent.subVectors(points[0], points[1]).normalize();
        colorAtT(0, 0, ptCol);
        const cStart = this.pushVertex(
          points[0].x,
          points[0].y,
          points[0].z,
          tangent.x,
          tangent.y,
          tangent.z,
          ptCol,
          0.5,
          0,
          meta.hash,
          meta.subType,
          meta.gradT ?? 0,
          0.7,
          meta.groundY
        );
        const r0 = ringBases[0];
        for (let s = 0; s < radialSegs; s++) {
          const sn = (s + 1) % radialSegs;
          this.idx.push(cStart, r0 + sn, r0 + s);
        }
      }
      if (radii[radii.length - 1] > 0.0012) {
        tangent.subVectors(points[nPts - 1], points[nPts - 2]).normalize();
        colorAtT(1, 0, ptCol);
        const cEnd = this.pushVertex(
          points[nPts - 1].x,
          points[nPts - 1].y,
          points[nPts - 1].z,
          tangent.x,
          tangent.y,
          tangent.z,
          ptCol,
          0.5,
          1,
          meta.hash,
          meta.subType,
          meta.gradT ?? 1,
          0.7,
          meta.groundY
        );
        const rLast = ringBases[nPts - 1];
        for (let s = 0; s < radialSegs; s++) {
          const sn = (s + 1) % radialSegs;
          this.idx.push(cEnd, rLast + s, rLast + sn);
        }
      }
    }
  }

  addPoleBetween(
    ax: number,
    ay: number,
    az: number,
    bx: number,
    by: number,
    bz: number,
    rBottom: number,
    rTop: number,
    segs: number,
    colBottom: THREE.Color,
    colTop: THREE.Color,
    meta: PieceMeta,
    capEnds = true
  ): void {
    this.addTube(
      [new THREE.Vector3(ax, ay, az), new THREE.Vector3(bx, by, bz)],
      [rBottom, rTop],
      segs,
      (t, _ang, out) => out.copy(colBottom).lerp(colTop, t),
      meta,
      capEnds
    );
  }

  build(): THREE.BufferGeometry {
    const geo = new THREE.BufferGeometry();
    if (this.pos.length === 0) {
      geo.setAttribute(
        "position",
        new THREE.BufferAttribute(
          new Float32Array([0, -100, 0, 0, -100, 0, 0, -100, 0]),
          3
        )
      );
      geo.setAttribute(
        "normal",
        new THREE.BufferAttribute(new Float32Array([0, 1, 0, 0, 1, 0, 0, 1, 0]), 3)
      );
      geo.setAttribute(
        "color",
        new THREE.BufferAttribute(
          new Float32Array([0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5]),
          3
        )
      );
      geo.setAttribute(
        "uv",
        new THREE.BufferAttribute(new Float32Array([0, 0, 1, 0, 0, 1]), 2)
      );
      geo.setAttribute(
        "aObMeta",
        new THREE.BufferAttribute(new Float32Array(12), 4)
      );
      return geo;
    }

    geo.setAttribute(
      "position",
      new THREE.BufferAttribute(new Float32Array(this.pos), 3)
    );
    geo.setAttribute(
      "normal",
      new THREE.BufferAttribute(new Float32Array(this.norm), 3)
    );
    geo.setAttribute(
      "color",
      new THREE.BufferAttribute(new Float32Array(this.col), 3)
    );
    geo.setAttribute(
      "uv",
      new THREE.BufferAttribute(new Float32Array(this.uv), 2)
    );
    geo.setAttribute(
      "aObMeta",
      new THREE.BufferAttribute(new Float32Array(this.meta), 4)
    );

    const use32 = this.pos.length / 3 > 65530;
    geo.setIndex(
      new THREE.BufferAttribute(
        use32 ? new Uint32Array(this.idx) : new Uint16Array(this.idx),
        1
      )
    );
    geo.computeBoundingSphere();
    return geo;
  }
}

const SHARED_BOX_GEO = new THREE.BoxGeometry(1, 1, 1);
const SHARED_SPHERE_LOW = new THREE.SphereGeometry(1, 8, 6);
const SHARED_SPHERE_MED = new THREE.SphereGeometry(1, 13, 10);

/**
 * Palette constants tuned to Tiny Glade's warm matte Campanian gouache aesthetic.
 */
const PAL = {
  // Campanian stones & mortars
  tufaDark: new THREE.Color("#8a735c"),
  tufaWarm: new THREE.Color("#a88c6f"),
  limestoneShadow: new THREE.Color("#b49e80"),
  limestoneSun: new THREE.Color("#d4c0a1"),
  travertineBase: new THREE.Color("#c2af92"),
  travertineCream: new THREE.Color("#ddd0b8"),
  mortarSand: new THREE.Color("#b9aa92"),
  mortarDark: new THREE.Color("#93846e"),
  basaltDark: new THREE.Color("#424044"),
  basaltMid: new THREE.Color("#58555b"),
  basaltDust: new THREE.Color("#736e72"),
  brickDeep: new THREE.Color("#9e4e38"),
  brickWarm: new THREE.Color("#ba6347"),
  brickToasted: new THREE.Color("#c97654"),

  // Roman Intonaco limewash & Pompeian rubrica dado
  plasterCreamLow: new THREE.Color("#d5c09d"),
  plasterCreamHigh: new THREE.Color("#ead8ba"),
  plasterOchre: new THREE.Color("#dfc190"),
  pompeianRedLow: new THREE.Color("#8d352a"),
  pompeianRedHigh: new THREE.Color("#a84335"),

  // Kiln-baked terracotta tiles & vessels
  terraRusset: new THREE.Color("#aa5239"),
  terraApricot: new THREE.Color("#ca6f4b"),
  terraOchre: new THREE.Color("#d58357"),
  terraSienna: new THREE.Color("#964530"),
  amphoraClayLow: new THREE.Color("#b56a49"),
  amphoraClayHigh: new THREE.Color("#d18862"),

  // Aged oak, ash, cedar & boxwood
  oakDark: new THREE.Color("#533b27"),
  oakMid: new THREE.Color("#6e4f35"),
  oakLight: new THREE.Color("#886546"),
  ashWood: new THREE.Color("#9f805c"),
  boxwoodGold: new THREE.Color("#b58d55"),
  wickerDark: new THREE.Color("#7b5a38"),
  wickerGold: new THREE.Color("#a57d4e"),
  corkBark: new THREE.Color("#6b4c32"),
  charcoalBlack: new THREE.Color("#1f1b1c"),

  // Forged wrought iron & Roman bronze
  ironDark: new THREE.Color("#2d2c31"),
  ironBurnished: new THREE.Color("#48464e"),
  bronzeShadow: new THREE.Color("#6f522c"),
  bronzeGold: new THREE.Color("#9e7940"),

  // Grain, burlap, flour, olives, bread & festoons
  burlapLow: new THREE.Color("#9c805c"),
  burlapHigh: new THREE.Color("#bda078"),
  hempRope: new THREE.Color("#b6986a"),
  wheatGold: new THREE.Color("#d9a648"),
  wheatBright: new THREE.Color("#ebc062"),
  strawPale: new THREE.Color("#d6b56b"),
  flourCream: new THREE.Color("#ede4d2"),
  olivePurple: new THREE.Color("#2e2130"),
  oliveRipe: new THREE.Color("#495329"),
  breadCrustLow: new THREE.Color("#9e5c2b"),
  breadCrustHigh: new THREE.Color("#cc843e"),
  breadScore: new THREE.Color("#733e1b"),
  shavingGold: new THREE.Color("#dfbe82"),
  laurelDeep: new THREE.Color("#3b5929"),
  laurelLit: new THREE.Color("#567a38"),
  ribbonCrimson: new THREE.Color("#9e3329"),
  ribbonSaffron: new THREE.Color("#d99838"),

  // Dove-grey river stone & deep recessed mortar core
  riverStoneShadow: new THREE.Color("#9c968d"),
  riverStoneSun: new THREE.Color("#bbb5ab"),
  tufaRoseLow: new THREE.Color("#9b7c63"),
  tufaRoseHigh: new THREE.Color("#bc9b7d"),
  mortarCoreDeep: new THREE.Color("#6b5d4d"),

  // 3D velvety bryophyte moss cushions
  mossDeepBase: new THREE.Color("#2a4a1b"),
  mossMidVelvet: new THREE.Color("#4e7828"),
  mossSunCrown: new THREE.Color("#6d9b34"),
};

// 6-swatch Campanian kiln-fired roof mosaic palette matching the hero Domus:
// 35% warm honey / apricot-ochre, 40% sunlit terracotta / coral-clay, 25% toasted russet-sienna
const KILN_ROOF_SWATCHES = {
  honeyOchreA: new THREE.Color("#e29c5e"),
  honeyOchreB: new THREE.Color("#da8950"),
  coralClayA: new THREE.Color("#d17046"),
  coralClayB: new THREE.Color("#c8613e"),
  russetSiennaA: new THREE.Color("#b5513a"),
  russetSiennaB: new THREE.Color("#bd6545"),
} as const;

function pickKilnTileColors(rng: () => number): {
  cLow: THREE.Color;
  cHigh: THREE.Color;
  hash: number;
} {
  const roll = rng();
  const base =
    roll < 0.175
      ? KILN_ROOF_SWATCHES.honeyOchreA
      : roll < 0.35
      ? KILN_ROOF_SWATCHES.honeyOchreB
      : roll < 0.55
      ? KILN_ROOF_SWATCHES.coralClayA
      : roll < 0.75
      ? KILN_ROOF_SWATCHES.coralClayB
      : roll < 0.875
      ? KILN_ROOF_SWATCHES.russetSiennaB
      : KILN_ROOF_SWATCHES.russetSiennaA;
  // Subtle ±6% shade-to-lit gradient within each discrete kiln-fired tile
  const cLow = base.clone().multiplyScalar(0.94);
  const cHigh = base.clone().multiplyScalar(1.06);
  cHigh.r = Math.min(1, cHigh.r);
  cHigh.g = Math.min(1, cHigh.g);
  cHigh.b = Math.min(1, cHigh.b);
  return { cLow, cHigh, hash: rng() };
}

function pickQuarryStoneColors(
  subType: 0 | 1 | 2 | 3,
  rng: () => number
): { cBot: THREE.Color; cTop: THREE.Color } {
  const jit = (rng() - 0.5) * 0.06;
  let baseLow: THREE.Color;
  let baseHigh: THREE.Color;
  if (subType === 0) {
    baseLow = PAL.limestoneShadow;
    baseHigh = PAL.limestoneSun;
  } else if (subType === 1) {
    baseLow = PAL.riverStoneShadow;
    baseHigh = PAL.riverStoneSun;
  } else if (subType === 2) {
    baseLow = PAL.tufaRoseLow;
    baseHigh = PAL.tufaRoseHigh;
  } else {
    baseLow = PAL.travertineBase;
    baseHigh = PAL.travertineCream;
  }
  const cBot = baseLow.clone().offsetHSL(jit * 0.15, jit * 0.3, jit * 0.45);
  const cTop = baseHigh.clone().offsetHSL(jit * 0.15, jit * 0.3, jit * 0.45);
  return { cBot, cTop };
}

interface SharedOutbuildingUniforms {
  uTime: { value: number };
  uWind: { value: number };
  uSunDir: { value: THREE.Vector3 };
  uSunColor: { value: THREE.Color };
  uSkyTop: { value: THREE.Color };
  uSkyHorizon: { value: THREE.Color };
  uSunIntensity: { value: number };
  uEstateOrigin: { value: THREE.Vector2 };
  uForgeFlueTop: { value: THREE.Vector3 };
  uFurnusFlueTop: { value: THREE.Vector3 };
  uFurnusMouth: { value: THREE.Vector3 };
}

/**
 * Creates a matte Tiny Glade gouache MeshStandardMaterial (`roughness: 0.87-0.95`,
 * soft wrapped sunlight, `#3b263e` plum ground-contact darkening, 3D FBM grain,
 * screen-space micro-bump, and `gl_FragColor.a = 0.88` for plush ContactAO crevices).
 */
function createTinyGladeArchMaterial(
  matKind: 1 | 2 | 3 | 4 | 5 | 6 | 7,
  roughness: number,
  metalness: number,
  uniforms: SharedOutbuildingUniforms,
  doubleSided = false
): THREE.MeshStandardMaterial {
  const mat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness,
    metalness,
    envMapIntensity: matKind === 6 ? 0.68 : matKind === 5 ? 0.48 : 0.54,
    side: doubleSided ? THREE.DoubleSide : THREE.FrontSide,
  });

  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = uniforms.uTime;
    shader.uniforms.uWind = uniforms.uWind;
    shader.uniforms.uSunDir = uniforms.uSunDir;
    shader.uniforms.uSunColor = uniforms.uSunColor;
    shader.uniforms.uSkyTop = uniforms.uSkyTop;
    shader.uniforms.uMatKind = { value: matKind };
    shader.uniforms.uEstateOrigin = uniforms.uEstateOrigin;
    shader.uniforms.uForgeFlueTop = uniforms.uForgeFlueTop;
    shader.uniforms.uFurnusFlueTop = uniforms.uFurnusFlueTop;
    shader.uniforms.uFurnusMouth = uniforms.uFurnusMouth;

    shader.vertexShader = shader.vertexShader
      .replace(
        "#include <common>",
        /* glsl */ `
        #include <common>
        attribute vec4 aObMeta;
        varying vec3 vObWorldPos;
        varying vec3 vObWorldNormal;
        varying vec4 vObMeta;
        `
      )
      .replace(
        "#include <worldpos_vertex>",
        /* glsl */ `
        #include <worldpos_vertex>
        vObMeta = aObMeta;
        vObWorldPos = (modelMatrix * vec4(transformed, 1.0)).xyz;
        vObWorldNormal = normalize(mat3(modelMatrix) * objectNormal);
        `
      );

    shader.fragmentShader = shader.fragmentShader
      .replace(
        "#include <common>",
        /* glsl */ `
        #include <common>
        varying vec3 vObWorldPos;
        varying vec3 vObWorldNormal;
        varying vec4 vObMeta;
        uniform int uMatKind;
        uniform vec3 uSunDir;
        uniform vec3 uSunColor;
        uniform vec3 uSkyTop;
        uniform vec2 uEstateOrigin;
        uniform vec3 uForgeFlueTop;
        uniform vec3 uFurnusFlueTop;
        uniform vec3 uFurnusMouth;
        ${GLSL_OUTBUILDING_NOISE}
        `
      )
      .replace(
        "#include <color_fragment>",
        /* glsl */ `
        #include <color_fragment>
        float obSurfH = 0.0;
        float obBump = 0.0;
        float obRoughDelta = 0.0;

        float pieceHash = vObMeta.x;
        int subType = int(floor(vObMeta.y + 0.0005));
        float gradT = fract(vObMeta.y);
        float edgeMask = clamp(vObMeta.z, 0.0, 1.0);
        float localGroundY = vObMeta.w;
        float relY = vObWorldPos.y - localGroundY;

        vec3 pieceOff = vec3(
          pieceHash * 29.41 + uEstateOrigin.x * 0.13,
          fract(pieceHash * 7.31) * 19.17,
          fract(pieceHash * 13.73) * 41.29 + uEstateOrigin.y * 0.13
        );
        vec3 pPiece = vObWorldPos + pieceOff;

        float fMacro = obFbm3(vObWorldPos * 0.92);
        float fMeso = obFbm3(pPiece * 5.4);
        float fFine = obNoise3(pPiece * 36.0);
        float fSand = obNoise3(pPiece * 140.0);

        // Hearth-soot patina near Blacksmith forge flue, Furnus chimney flue & arched oven mouth!
        float dForge = length(vObWorldPos - uForgeFlueTop);
        float dFurnus = length(vObWorldPos - uFurnusFlueTop);
        float sootDist = min(dForge, dFurnus);
        float flueSoot = 1.0 - smoothstep(0.12, 0.72, sootDist - (fMeso - 0.5) * 0.22);
        vec3 mDiff = vObWorldPos - uFurnusMouth;
        float dMouth = length(mDiff * vec3(1.25, 0.82, 1.12));
        float mouthRise = smoothstep(-0.08, 0.12, mDiff.y);
        float mouthSoot = (1.0 - smoothstep(0.10, 0.44, dMouth - (fMeso - 0.5) * 0.16)) * (0.45 + 0.55 * mouthRise);
        float sootMask = max(flueSoot, mouthSoot * 0.92);

        if (uMatKind == 1) {
          // 1. Roman Intonaco Limewash Plaster & Pompeian Dado
          float washA = obFbm3(vObWorldPos * vec3(1.25, 1.75, 1.25));
          float washB = obFbm3(vObWorldPos * vec3(4.2, 5.8, 4.2) + 3.7);
          diffuseColor.rgb *= (1.0 + (washA - 0.5) * 0.10 + (washB - 0.5) * 0.06);

          float eaveShade = smoothstep(0.75, 0.98, gradT);
          diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(0.91, 0.85, 0.78), eaveShade * 0.34);

          float dampRise = 1.0 - smoothstep(0.03, 0.38, relY - (fMacro - 0.5) * 0.14);
          diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(0.72, 0.74, 0.58), dampRise * 0.36);

          float tideLine = exp(-pow((relY - (0.40 + (fMacro - 0.5) * 0.14)) / 0.025, 2.0));
          diffuseColor.rgb = mix(diffuseColor.rgb, obSrgb(235.0, 229.0, 214.0), tideLine * smoothstep(0.42, 0.78, washB) * 0.32);

          obSurfH = washB * 0.55 + fSand * 0.45;
          obBump = 0.0035;
          obRoughDelta = (washB - 0.5) * 0.04;
        } else if (uMatKind == 2) {
          // 2. Multi-Rock Ashlar (Limestone, River Stone, Tufa, Travertine), Basalt, Roman Brick & Mortar
          if (subType == 6) {
            // Recessed sandy pozzolana lime mortar core
            float mGrit = (fFine - 0.5) * 0.14 + (fSand - 0.5) * 0.12;
            diffuseColor.rgb *= (0.86 + mGrit);
            obSurfH = fFine * 0.55 + fSand * 0.45;
            obBump = 0.009;
            obRoughDelta += 0.06;
          } else {
            float h2 = fract(pieceHash * 17.37);
            vec3 qTint = vec3(
              1.0 + (pieceHash - 0.5) * 0.12,
              1.0 + (pieceHash - 0.5) * 0.09 + (h2 - 0.5) * 0.05,
              1.0 + (pieceHash - 0.5) * 0.07 - (h2 - 0.5) * 0.05
            );
            diffuseColor.rgb *= qTint;
            diffuseColor.rgb *= (1.0 + (fMeso - 0.5) * 0.12 + (fFine - 0.5) * 0.07 + (fSand - 0.5) * 0.05);

            float relief = fMeso * 0.40 + fFine * 0.35 + fSand * 0.25;

            if (subType == 0) {
              // Honey Oolitic Limestone: calcite hairline veins
              float vArg = dot(pPiece, normalize(vec3(0.74, 0.44, 0.50))) * 9.2 + fMeso * 3.4;
              float vein = pow(clamp(1.0 - abs(sin(vArg)), 0.0, 1.0), 20.0);
              diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.92, 0.88, 0.78), vein * 0.26);
              relief += vein * 0.16;
            } else if (subType == 1) {
              // Dove-Grey Apennine River Stone: silky water-worn clouding + fine dark mica pinpoints
              float mica = smoothstep(0.79, 0.93, fSand);
              diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * 0.68, mica * 0.32);
              float silken = sin(pPiece.x * 6.0 + pPiece.z * 5.0 + fMeso * 3.2) * 0.5 + 0.5;
              diffuseColor.rgb *= (0.95 + 0.10 * silken);
            } else if (subType == 2) {
              // Campanian Rose-Ochre Volcanic Tufa: warm pumice clasts & dark augite specks
              float clast = smoothstep(0.62, 0.85, obFbm3(pPiece * vec3(7.5, 15.0, 7.5)));
              diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(1.10, 0.98, 0.86), clast * 0.28);
              float augite = smoothstep(0.78, 0.92, obNoise3(pPiece * 52.0));
              diffuseColor.rgb *= (1.0 - augite * 0.22);
              relief += clast * 0.22;
            } else if (subType == 3) {
              // Ivory Tiburtine Travertine: fine horizontal sedimentary bedding laminae
              float strata = sin(vObWorldPos.y * 54.0 + pieceHash * 12.0 + fMeso * 3.6) * 0.5 + 0.5;
              float thinSeam = smoothstep(0.78, 0.96, strata);
              diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(0.84, 0.80, 0.73), thinSeam * 0.26);
              relief -= thinSeam * 0.22;
            } else if (subType == 4) {
              // Porous Vesuvian Leucitite / Millstone Lava (Trapetum, Mola Asinaria & Basalt Pads)
              float vesicle = smoothstep(0.66, 0.88, obNoise3(pPiece * 46.0));
              float leucite = smoothstep(0.80, 0.94, fSand);
              diffuseColor.rgb *= (1.0 - vesicle * 0.28);
              diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.62, 0.60, 0.58), leucite * 0.24);
              relief -= vesicle * 0.38;
            } else if (subType == 5) {
              // Kiln-fired Roman Brick (Lateres)
              float kiln = (1.0 - edgeMask) * smoothstep(0.35, 0.78, fMeso);
              diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(0.80, 0.70, 0.65), kiln * 0.28);
            }

            // Chiseled Tiny Glade pale bevel arris highlight + mortar joint tuck
            float bevelWear = pow(edgeMask, 1.65) * (0.48 + 0.52 * fMeso) * (1.0 - smoothstep(0.93, 1.0, edgeMask));
            vec3 dustRim = mix(diffuseColor.rgb * 1.20, vec3(0.92, 0.86, 0.74), 0.34);
            diffuseColor.rgb = mix(diffuseColor.rgb, dustRim, bevelWear * 0.50);
            float jointTuck = smoothstep(0.91, 1.0, edgeMask);
            diffuseColor.rgb *= (1.0 - jointTuck * 0.14);

            // Flat flagstone cobble polish & mossy crack tuck
            float isFlatPad = (1.0 - smoothstep(0.04, 0.11, abs(relY))) * smoothstep(0.62, 0.90, vObWorldNormal.y);
            if (isFlatPad > 0.01) {
              float borderCrack = smoothstep(0.72, 0.96, edgeMask) * isFlatPad;
              float moss = smoothstep(0.42, 0.76, fMacro * 0.6 + fMeso * 0.4);
              vec3 crackCol = mix(obSrgb(78.0, 62.0, 44.0), obSrgb(70.0, 106.0, 39.0), moss);
              diffuseColor.rgb = mix(diffuseColor.rgb, crackCol, borderCrack * (0.34 + 0.40 * moss));
              obRoughDelta -= (1.0 - edgeMask) * isFlatPad * 0.08;
            } else {
              // Damp base moss & golden/sage lichen flecks on vertical/sloped stone
              float baseMoss = (1.0 - smoothstep(0.03, 0.38, relY + (fMacro - 0.45) * 0.24)) * smoothstep(0.48, 0.78, fMeso);
              diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.32, 0.45, 0.21), clamp(baseMoss, 0.0, 0.44));
              float lich = smoothstep(0.76, 0.90, obFbm3(pPiece * 9.0 + 4.1)) * smoothstep(0.30, 0.75, vObWorldNormal.y);
              diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.72, 0.64, 0.34), lich * 0.28);
            }

            obSurfH = relief;
            obBump = 0.0085;
            obRoughDelta += (fFine - 0.5) * 0.05;
          }
        } else if (uMatKind == 3) {
          // 3. 6-Swatch Kiln-Baked Roman Terracotta Roof Mosaic, Amphorae & Lamps
          float h2 = fract(pieceHash * 19.37);
          float h3 = fract(pieceHash * 53.11);
          vec3 kilnShift = mix(vec3(0.86, 0.77, 0.70), vec3(1.16, 1.09, 0.96), pieceHash);
          kilnShift = mix(kilnShift, vec3(1.10, 0.94, 0.76), (h2 - 0.5) * 0.44);
          diffuseColor.rgb *= kilnShift;

          float eavesDark = 1.0 - smoothstep(0.0, 0.30, gradT + (fMacro - 0.5) * 0.14);
          diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(0.78, 0.71, 0.65), eavesDark * 0.34);

          float ridgeSun = smoothstep(0.58, 0.98, gradT + (fMacro - 0.5) * 0.14);
          diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(1.08, 1.01, 0.92), ridgeSun * 0.20);

          diffuseColor.rgb *= (1.0 + (fMeso - 0.5) * 0.12 + (fFine - 0.5) * 0.06 + (fSand - 0.5) * 0.04);

          float lipWear = pow(edgeMask, 1.70) * (0.45 + 0.55 * fMeso);
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.92, 0.74, 0.56), lipWear * 0.30);

          // Subtle ochre & pale-sage crustose roof lichen rosettes + damp eaves moss
          float isRoofTile = smoothstep(1.15, 1.55, vObWorldPos.y);
          if (isRoofTile > 0.01) {
            vec3 lCell = floor(pPiece * 6.4);
            vec3 lFrac = fract(pPiece * 6.4) - 0.5;
            float lSpawn = step(0.68, obHash3(lCell + 17.3)) * step(0.38, h3);
            if (lSpawn > 0.5) {
              vec3 cJit = (vec3(obHash3(lCell), obHash3(lCell + 5.7), obHash3(lCell + 11.9)) - 0.5) * 0.22;
              float rMax = 0.16 + 0.18 * obHash3(lCell + 3.1);
              float dLic = length(lFrac - cJit) + (fFine - 0.5) * 0.06;
              float rosette = (1.0 - smoothstep(rMax * 0.78, rMax, dLic)) * isRoofTile * smoothstep(0.25, 0.75, vObWorldNormal.y);
              float outerRim = smoothstep(0.62, 0.88, clamp(dLic / max(rMax, 0.01), 0.0, 1.0));
              vec3 sageRosette = mix(obSrgb(154.0, 164.0, 136.0), obSrgb(192.0, 200.0, 174.0), outerRim);
              vec3 ochreRosette = mix(obSrgb(194.0, 150.0, 56.0), obSrgb(222.0, 182.0, 78.0), outerRim);
              diffuseColor.rgb = mix(diffuseColor.rgb, mix(sageRosette, ochreRosette, step(0.46, h2)), rosette * 0.46);
            }
            float eavesMoss = eavesDark * smoothstep(0.56, 0.84, fMeso) * isRoofTile * 0.28;
            diffuseColor.rgb = mix(diffuseColor.rgb, obSrgb(68.0, 102.0, 38.0), eavesMoss);
          }

          float isVessel = 1.0 - smoothstep(0.85, 1.15, relY);
          float saltBloom = isVessel * (1.0 - smoothstep(0.04, 0.36, relY)) * smoothstep(0.42, 0.78, fMeso);
          diffuseColor.rgb = mix(diffuseColor.rgb, obSrgb(224.0, 213.0, 194.0), saltBloom * 0.32);

          obSurfH = fMeso * 0.4 + fFine * 0.35 + fSand * 0.25;
          obBump = 0.0075;
        } else if (uMatKind == 4) {
          // 4. Aged Oak, Ash, Cedar, Boxwood & Woven Osier Wicker
          vec3 wCoord = pPiece * vec3(13.0, 2.6, 13.0);
          float grain = sin((pPiece.x + pPiece.z + obFbm3(wCoord * 0.45) * 0.32) * 34.0) * 0.5 + 0.5;
          float fiber = obNoise3(pPiece * vec3(42.0, 7.0, 42.0));
          diffuseColor.rgb *= (0.90 + 0.17 * grain + (fiber - 0.5) * 0.07 + (pieceHash - 0.5) * 0.08);

          if (subType == 2) {
            // Woven wicker / cork-bark beehives & baskets: circumferential rib modulation
            float rib = sin(vObWorldPos.y * 95.0 + vObWorldPos.x * 55.0 + fMeso * 2.5) * 0.5 + 0.5;
            diffuseColor.rgb *= (0.91 + 0.18 * rib);
            grain = mix(grain, rib, 0.55);
          }

          float sunSilver = smoothstep(0.48, 0.90, vObWorldNormal.y) * smoothstep(0.45, 0.84, fMacro * 0.5 + grain * 0.5) * 0.38;
          diffuseColor.rgb = mix(diffuseColor.rgb, obSrgb(164.0, 156.0, 142.0), sunSilver * 0.52);

          float arris = pow(edgeMask, 1.8) * 0.20;
          diffuseColor.rgb *= (1.0 + arris);

          obSurfH = grain * 0.62 + fiber * 0.38;
          obBump = 0.012;
          obRoughDelta = (1.0 - grain) * 0.05;
        } else if (uMatKind == 5) {
          // 5. 3D Velvety Bryophyte Moss Cushions (#2a4a1b base -> #7ba93c grazing rim!)
          float spore = obNoise3(pPiece * 165.0);
          float tuft = obFbm3(pPiece * 26.0);
          vec3 mossBase = obSrgb(42.0, 74.0, 27.0);   // #2a4a1b deep forest-moss shadow
          vec3 mossMid = obSrgb(76.0, 116.0, 39.0);   // lush bryophyte body
          vec3 mossCrown = obSrgb(106.0, 148.0, 50.0);// warm sunlit moss dome
          vec3 bodyCol = mix(mossMid, mossCrown, clamp(tuft * 0.68 + pieceHash * 0.32, 0.0, 1.0));
          bodyCol *= (0.90 + 0.20 * spore);
          float lift = smoothstep(0.04, 0.76, gradT + (tuft - 0.5) * 0.18);
          diffuseColor.rgb = mix(mossBase, bodyCol, lift);

          obSurfH = spore * 0.68 + tuft * 0.32;
          obBump = 0.012;
          obRoughDelta = 0.05;
        } else if (uMatKind == 6) {
          // 6. Forged Wrought Iron & Cast Roman Bronze
          float peen = obFbm3(pPiece * 28.0);
          diffuseColor.rgb *= (0.88 + 0.22 * peen);
          float rustMask = smoothstep(0.50, 0.84, fMeso * 0.65 + fFine * 0.35) * (1.0 - edgeMask * 0.55);
          if (subType == 1) {
            // Bronze patina: subtle warm verdigris in recesses
            diffuseColor.rgb = mix(diffuseColor.rgb, obSrgb(86.0, 136.0, 114.0), rustMask * 0.30);
          } else {
            // Wrought iron: warm oxidized rust-umber in crevices
            diffuseColor.rgb = mix(diffuseColor.rgb, obSrgb(142.0, 68.0, 32.0), rustMask * 0.44);
          }
          float ironEdge = pow(edgeMask, 2.0) * 0.32;
          diffuseColor.rgb += vec3(0.035) * ironEdge;
          obSurfH = peen;
          obBump = 0.009;
          obRoughDelta = rustMask * 0.20 - ironEdge * 0.12;
        } else {
          // 7. Burlap Sacks, Esparto Fisci, Emmer Grain, Bread Crust & Garland Wool
          float weave = sin(pPiece.x * 110.0) * sin(pPiece.z * 110.0 + pPiece.y * 80.0) * 0.5 + 0.5;
          diffuseColor.rgb *= (0.92 + 0.14 * fMeso + (weave - 0.5) * 0.08 + (pieceHash - 0.5) * 0.06);
          obSurfH = weave * 0.5 + fFine * 0.5;
          obBump = 0.008;
        }

        if (sootMask > 0.005 && uMatKind != 5) {
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.16, 0.13, 0.12), sootMask * 0.68);
          obRoughDelta += sootMask * 0.08;
        }

        // Signature Tiny Glade #3b263e velvety plum ground-contact darkening near localGroundY!
        float isVertContact = 1.0 - smoothstep(0.68, 0.95, abs(vObWorldNormal.y));
        float contactProx = (1.0 - smoothstep(-0.02, 0.34, relY)) * step(-0.08, relY);
        float contactScale = uMatKind == 5 ? 0.20 : 1.0;
        vec3 plumContact = obSrgb(59.0, 38.0, 62.0); // #3b263e
        diffuseColor.rgb = mix(
          diffuseColor.rgb,
          mix(diffuseColor.rgb * 0.56, plumContact, 0.45),
          contactProx * (0.34 + 0.26 * isVertContact) * contactScale
        );
        `
      )
      .replace(
        "#include <roughnessmap_fragment>",
        /* glsl */ `
        #include <roughnessmap_fragment>
        roughnessFactor = clamp(roughnessFactor + obRoughDelta, 0.44, 0.99);
        `
      )
      .replace(
        "#include <normal_fragment_maps>",
        /* glsl */ `
        #include <normal_fragment_maps>
        if (obBump > 0.0005) {
          vec2 dST = vec2(dFdx(obSurfH), dFdy(obSurfH));
          vec3 sigX = dFdx(vViewPosition);
          vec3 sigY = dFdy(vViewPosition);
          vec3 r1 = cross(sigY, normal);
          vec3 r2 = cross(normal, sigX);
          float det = dot(sigX, r1);
          if (abs(det) > 1e-7) {
            vec3 surfGrad = sign(det) * (dST.x * r1 + dST.y * r2);
            normal = normalize(abs(det) * normal - obBump * surfGrad);
          }
        }
        if (uMatKind == 5) {
          // Grazing sunlit chartreuse-gold (#7ba93c) bryophyte velvet rim!
          float rimBase = clamp(1.0 - abs(dot(normal, normalize(vViewPosition))), 1e-5, 1.0);
          float bryoRim = pow(rimBase, 1.65);
          float sunCrown = clamp(dot(normalize(vObWorldNormal), normalize(uSunDir)) * 0.45 + 0.55, 0.25, 1.0);
          diffuseColor.rgb = mix(diffuseColor.rgb, obSrgb(123.0, 169.0, 60.0), bryoRim * (0.56 + 0.28 * sunCrown));
        }
        `
      )
      .replace(
        "#include <dithering_fragment>",
        /* glsl */ `
        #include <dithering_fragment>
        // Soft painterly wrapped sunlight lift + cool sky-plum shadow tint
        float wrapNdl = clamp(dot(normalize(vObWorldNormal), normalize(uSunDir)) * 0.5 + 0.5, 0.0, 1.0);
        gl_FragColor.rgb += uSunColor * pow(wrapNdl, 1.7) * 0.032;
        gl_FragColor.rgb = mix(gl_FragColor.rgb, gl_FragColor.rgb * (vec3(0.92, 0.90, 0.98) + uSkyTop * 0.14), (1.0 - wrapNdl) * 0.14);
        // Solid architectural alpha = 0.88 so ContactAOShader renders plush plum crevice AO!
        gl_FragColor.a = 0.88;
        `
      );
  };

  return mat;
}

/**
 * Custom gleaming olive-oil & cool quench-water meniscus shader (basinKind 0 = golden-green
 * Campanian extra-virgin olive oil in the Torcularium lacus & ara; 1 = dark-olive amurca lees;
 * 2 = cool smithy quench-bucket water).
 */
function createOutbuildingLiquidMaterial(
  uniforms: SharedOutbuildingUniforms
): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: true,
    uniforms: {
      uTime: uniforms.uTime,
      uSkyTop: uniforms.uSkyTop,
      uSkyHorizon: uniforms.uSkyHorizon,
      uSunColor: uniforms.uSunColor,
      uSunIntensity: uniforms.uSunIntensity,
    },
    vertexShader: /* glsl */ `
      varying vec3 vWorldPos;
      varying float vKind;
      varying float vEdge;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        vKind = uv.x;
        vEdge = uv.y;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform vec3 uSkyTop;
      uniform vec3 uSkyHorizon;
      uniform vec3 uSunColor;
      uniform float uSunIntensity;
      varying vec3 vWorldPos;
      varying float vKind;
      varying float vEdge;
      ${GLSL_OUTBUILDING_NOISE}

      void main() {
        vec3 V = normalize(cameraPosition - vWorldPos);
        float fresnel = pow(1.0 - clamp(V.y, 0.0, 1.0), 2.2);
        float dayBright = clamp(uSunIntensity / 3.1, 0.25, 1.10);

        vec3 deepCol;
        vec3 shallowCol;
        vec3 meniscusTint;
        if (vKind < 0.5) {
          // Gleaming golden-green Campanian olive oil (oleum viride)!
          deepCol = vec3(0.24, 0.27, 0.05) * dayBright;
          shallowCol = vec3(0.56, 0.52, 0.11) * dayBright;
          meniscusTint = vec3(0.92, 0.84, 0.36);
        } else if (vKind < 1.5) {
          // Settling vat first chamber: rich amber-olive emulsion
          deepCol = vec3(0.18, 0.16, 0.05) * dayBright;
          shallowCol = vec3(0.40, 0.36, 0.09) * dayBright;
          meniscusTint = vec3(0.78, 0.70, 0.30);
        } else {
          // Blacksmith's oak quench-bucket water
          deepCol = vec3(0.08, 0.18, 0.21) * dayBright;
          shallowCol = vec3(0.16, 0.33, 0.36) * dayBright;
          meniscusTint = vec3(0.72, 0.86, 0.86);
        }

        vec3 col = mix(deepCol, shallowCol, smoothstep(0.18, 0.88, vEdge));
        vec3 skyRef = mix(uSkyTop, uSkyHorizon, 0.58) * 0.55;
        col = mix(col, skyRef, clamp(0.14 + fresnel * 0.32, 0.10, 0.46));

        float shimmer = obNoise2(vWorldPos.xz * 14.0 + vec2(uTime * 0.09, -uTime * 0.06));
        float spec = smoothstep(0.66, 0.86, shimmer) * (1.0 - smoothstep(0.84, 0.98, vEdge));
        col += mix(meniscusTint, uSunColor, 0.4) * spec * 0.24 * dayBright;

        float meniscus = smoothstep(0.86, 0.97, vEdge);
        col = mix(col, meniscusTint * (0.45 + 0.55 * dayBright), meniscus * 0.62);

        gl_FragColor = vec4(col, 0.94);
      }
    `,
  });
}

/**
 * Builds a named Flagstone paved pad (`Torcularium_Flagstone_Pad`, `Fabrica_Flagstone_Pad`,
 * `Pistrinum_Flagstone_Pad`) with a recessed `-0.28 m` stone skirt into `sampleGladeField`
 * and individual chiseled polygonal/coursed flagstones on top so villager sandals snap at 0.1mm!
 */
function createNamedFlagstonePadMesh(
  name: string,
  material: THREE.Material,
  minX: number,
  maxX: number,
  minZ: number,
  maxZ: number,
  levelMinX: number,
  levelMaxX: number,
  levelMinZ: number,
  levelMaxZ: number,
  levelTopY: number,
  skirtDepth: number,
  useBasalt: boolean,
  rng: () => number
): THREE.Mesh {
  const batch = new OutbuildingBatch();

  const surfaceYAt = (x: number, z: number): number => {
    const terrainY = sampleGladeField(x, z).height + 0.024;
    // Distance outside the level interior core box
    const dx =
      x < levelMinX ? levelMinX - x : x > levelMaxX ? x - levelMaxX : 0;
    const dz =
      z < levelMinZ ? levelMinZ - z : z > levelMaxZ ? z - levelMaxZ : 0;
    const rampDist = Math.hypot(dx, dz);
    const maxSpan = Math.max(
      0.22,
      levelMinX - minX,
      maxX - levelMaxX,
      levelMinZ - minZ,
      maxZ - levelMaxZ
    );
    const t = clamp01(rampDist / maxSpan);
    const smooth = t * t * (3 - 2 * t);
    return THREE.MathUtils.lerp(levelTopY, Math.max(terrainY, levelTopY - 0.14), smooth);
  };

  // 1. Continuous recessed mortar/stone bed + -0.28m perimeter skirt (zero gaps or floating edges!)
  const nx = Math.max(5, Math.round((maxX - minX) / 0.38));
  const nz = Math.max(5, Math.round((maxZ - minZ) / 0.38));
  const topIds: number[][] = [];
  const cBedTop = useBasalt ? PAL.basaltDark : PAL.mortarDark;
  const cBedSkirt = useBasalt ? PAL.basaltDark : PAL.tufaDark;

  for (let iz = 0; iz <= nz; iz++) {
    const z = minZ + ((maxZ - minZ) * iz) / nz;
    const row: number[] = [];
    for (let ix = 0; ix <= nx; ix++) {
      const x = minX + ((maxX - minX) * ix) / nx;
      const gY = sampleGladeField(x, z).height;
      const sY = surfaceYAt(x, z) - 0.012;
      row.push(
        batch.pushVertex(
          x,
          sY,
          z,
          0,
          1,
          0,
          cBedTop,
          ix / nx,
          iz / nz,
          0.37,
          useBasalt ? 4 : 6,
          0.04,
          0.95,
          gY
        )
      );
    }
    topIds.push(row);
  }
  for (let iz = 0; iz < nz; iz++) {
    for (let ix = 0; ix < nx; ix++) {
      // Counter-clockwise from +Y (+X right, +Z down -> v00, v01(z+1), v11, v10(x+1))
      batch.pushIndex3(
        topIds[iz][ix],
        topIds[iz + 1][ix],
        topIds[iz + 1][ix + 1]
      );
      batch.pushIndex3(
        topIds[iz][ix],
        topIds[iz + 1][ix + 1],
        topIds[iz][ix + 1]
      );
    }
  }

  // Perimeter stone plinth skirt plunging -skirtDepth below sampleGladeField(x, z).height
  const perimPts: [number, number][] = [];
  for (let ix = 0; ix < nx; ix++) perimPts.push([minX + ((maxX - minX) * ix) / nx, maxZ]);
  for (let iz = nz; iz > 0; iz--) perimPts.push([maxX, minZ + ((maxZ - minZ) * iz) / nz]);
  for (let ix = nx; ix > 0; ix--) perimPts.push([minX + ((maxX - minX) * ix) / nx, minZ]);
  for (let iz = 0; iz < nz; iz++) perimPts.push([minX, minZ + ((maxZ - minZ) * iz) / nz]);

  for (let p = 0; p < perimPts.length; p++) {
    const [x0, z0] = perimPts[p];
    const [x1, z1] = perimPts[(p + 1) % perimPts.length];
    const g0 = sampleGladeField(x0, z0).height;
    const g1 = sampleGladeField(x1, z1).height;
    const yTop0 = surfaceYAt(x0, z0) - 0.008;
    const yTop1 = surfaceYAt(x1, z1) - 0.008;
    const yBot0 = Math.min(g0, yTop0) - skirtDepth;
    const yBot1 = Math.min(g1, yTop1) - skirtDepth;

    batch.addQuad(
      new THREE.Vector3(x0, yBot0, z0),
      new THREE.Vector3(x1, yBot1, z1),
      new THREE.Vector3(x1, yTop1, z1),
      new THREE.Vector3(x0, yTop0, z0),
      cBedSkirt,
      cBedSkirt,
      cBedTop,
      cBedTop,
      { hash: rng(), subType: useBasalt ? 4 : 2, groundY: 0.5 * (g0 + g1) },
      0.72,
      0.02,
      0.22
    );
  }

  // 2. Individual sculpted chiseled flagstones laid in staggered courses across the pad!
  const cols = Math.max(4, Math.round((maxX - minX) / 0.46));
  const rows = Math.max(4, Math.round((maxZ - minZ) / 0.44));
  const cellZ = (maxZ - minZ) / rows;
  const cSlabA = useBasalt ? PAL.basaltMid : PAL.limestoneShadow;
  const cSlabB = useBasalt ? PAL.basaltDust : PAL.limestoneSun;
  const cSlabC = useBasalt ? PAL.basaltDark : PAL.travertineBase;

  for (let r = 0; r < rows; r++) {
    const zc = minZ + (r + 0.5) * cellZ;
    const rowShift = (r % 2) * 0.22;
    for (let c = 0; c < cols; c++) {
      const wNom = (maxX - minX) / cols;
      const xcRaw = minX + (c + 0.5) * wNom + (r % 2 === 1 && c < cols - 1 ? rowShift * 0.45 : 0);
      const sw = wNom * (0.86 + rng() * 0.08);
      const sd = cellZ * (0.86 + rng() * 0.08);
      const xc = THREE.MathUtils.clamp(xcRaw, minX + sw * 0.52, maxX - sw * 0.52);
      const gY = sampleGladeField(xc, zc).height;

      const y00 = surfaceYAt(xc - sw * 0.45, zc - sd * 0.45);
      const y10 = surfaceYAt(xc + sw * 0.45, zc - sd * 0.45);
      const y01 = surfaceYAt(xc - sw * 0.45, zc + sd * 0.45);
      const y11 = surfaceYAt(xc + sw * 0.45, zc + sd * 0.45);
      const yc = 0.25 * (y00 + y10 + y01 + y11);
      const pitch = Math.atan2(y00 + y10 - (y01 + y11), sd * 1.8) * 0.5;
      const roll = Math.atan2(y00 + y01 - (y10 + y11), sw * 1.8) * 0.5;

      const tintMix = rng();
      const topCol = cSlabA.clone().lerp(cSlabB, tintMix);
      const botCol = cSlabC.clone().lerp(cSlabA, tintMix * 0.5);

      batch.addChamferedBlock(
        xc,
        yc - 0.016 + (rng() - 0.5) * 0.003,
        zc,
        sw,
        0.042,
        sd,
        (rng() - 0.5) * 0.05,
        pitch,
        roll,
        0.012,
        botCol,
        topCol,
        {
          hash: rng(),
          subType: useBasalt ? 4 : ([0, 1, 2, 3] as const)[Math.floor(rng() * 4)],
          gradT: 0.05,
          edgeMask: 0.22,
          groundY: gY,
        }
      );
    }
  }

  const mesh = new THREE.Mesh(batch.build(), material);
  mesh.name = name;
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

/**
 * Adds a radial arch of wedge-shaped Roman brick or stone voussoirs (with proud central keystone).
 * Default orientation (yaw = 0) faces along +Z; set `yaw = -Math.PI/2` for West (-X), `+Math.PI/2` for East (+X).
 */
function addRadialArchVoussoirs(
  batch: OutbuildingBatch,
  cx: number,
  springY: number,
  cz: number,
  yaw: number,
  innerR: number,
  outerR: number,
  depth: number,
  voussoirCount: number,
  colInner: THREE.Color,
  colOuter: THREE.Color,
  subType: number,
  groundY: number,
  rng: () => number
): void {
  const n = voussoirCount % 2 === 1 ? voussoirCount : voussoirCount + 1;
  const keyIdx = Math.floor(n / 2);
  const ca = Math.cos(yaw);
  const sa = Math.sin(yaw);

  for (let i = 0; i < n; i++) {
    const a0 = Math.PI - ((i + 0.07) / n) * Math.PI;
    const a1 = Math.PI - ((i + 0.93) / n) * Math.PI;
    const aMid = 0.5 * (a0 + a1);
    const isKey = i === keyIdx;

    const rMid = 0.5 * (innerR + (outerR + (isKey ? 0.025 : 0)));
    const thickRad = outerR + (isKey ? 0.025 : 0) - innerR;
    const chordW = rMid * Math.abs(a0 - a1) * 0.96;
    const dPiece = depth + (isKey ? 0.022 : (rng() - 0.5) * 0.008);

    // Local arch lies in XY plane (X = horizontal span, Y = rise, Z = depth along facing)
    const lx = Math.cos(aMid) * rMid;
    const ly = Math.sin(aMid) * rMid;
    const wx = cx + lx * ca;
    const wy = springY + ly;
    const wz = cz - lx * sa;

    batch.addChamferedBlock(
      wx,
      wy,
      wz,
      chordW,
      thickRad,
      dPiece,
      yaw,
      0,
      aMid - Math.PI * 0.5,
      0.008,
      colInner,
      colOuter,
      {
        hash: rng(),
        subType,
        gradT: clamp01(0.35 + 0.45 * Math.sin(aMid)),
        edgeMask: 0.4,
        groundY,
      }
    );
  }
}

/**
 * Adds a plump half-round Roman *imbrex* cover tile (`rBottom = 0.045`, `rTop = 0.039`,
 * `7` radial segs) with a flared stepped lower overlap lip that casts crisp miniature shadows!
 */
function addSteppedImbrex(
  terraBatch: OutbuildingBatch,
  ax: number,
  ay: number,
  az: number,
  bx: number,
  by: number,
  bz: number,
  radScale: number,
  cLow: THREE.Color,
  cHigh: THREE.Color,
  meta: PieceMeta
): void {
  const p0 = new THREE.Vector3(ax, ay, az);
  const p3 = new THREE.Vector3(bx, by, bz);
  const p1 = p0.clone().lerp(p3, 0.14);
  const p2 = p0.clone().lerp(p3, 0.62);
  // Step up the lower flared overlap mouth slightly so each imbrex overlaps the course below cleanly!
  p0.y += 0.008 * radScale;
  p1.y += 0.007 * radScale;
  terraBatch.addTube(
    [p0, p1, p2, p3],
    [
      0.047 * radScale,
      0.045 * radScale,
      0.042 * radScale,
      0.039 * radScale,
    ],
    7,
    (t, _ang, out) => {
      out.copy(cLow).lerp(cHigh, t);
      if (t < 0.16) out.multiplyScalar(1.04);
    },
    meta,
    true
  );
}

/**
 * Adds a coursed stacked multi-rock ashlar masonry pier over a recessed dark pozzolana
 * mortar core (`subType` cycling across 0 honey limestone, 1 dove-grey river stone,
 * 2 rose-ochre tufa, 3 ivory travertine with ±9mm XZ jitter & ±0.02 rad yaw jitter).
 */
function addCoursedAshlarPier(
  stoneBatch: OutbuildingBatch,
  px: number,
  baseY: number,
  pz: number,
  shaftH: number,
  courseCount: number,
  nomW: number,
  nomD: number,
  bevel: number,
  groundY: number,
  rng: () => number,
  startSub = 0
): void {
  // Narrower dark recessed mortar core so horizontal mortar joints read clearly without sky leaks!
  stoneBatch.addBox(
    px,
    baseY + shaftH * 0.5,
    pz,
    Math.max(0.08, nomW - 0.056),
    Math.max(0.06, shaftH - 0.02),
    Math.max(0.08, nomD - 0.056),
    0,
    0,
    0,
    PAL.mortarCoreDeep,
    PAL.mortarDark,
    { hash: rng(), subType: 6, gradT: 0.45, edgeMask: 0.95, groundY }
  );

  const mortarGap = 0.008;
  const weights: number[] = [];
  let wSum = 0;
  for (let i = 0; i < courseCount; i++) {
    const w = 0.86 + rng() * 0.28;
    weights.push(w);
    wSum += w;
  }

  const netStoneH = Math.max(0.1, shaftH - mortarGap * (courseCount - 1));
  let curY = baseY;
  let prevSub = (startSub + 3) % 4;
  for (let i = 0; i < courseCount; i++) {
    const sy = (weights[i] / wSum) * netStoneH;
    const cy = curY + sy * 0.5;
    let sub = ((startSub + i + (rng() < 0.35 ? 1 : 0)) % 4) as 0 | 1 | 2 | 3;
    if (sub === prevSub) sub = ((sub + 1) % 4) as 0 | 1 | 2 | 3;
    prevSub = sub;

    const sx = nomW * (0.96 + rng() * 0.08);
    const sz = nomD * (0.96 + rng() * 0.08);
    const jx = (rng() - 0.5) * 0.018; // ±9 mm XZ jitter
    const jz = (rng() - 0.5) * 0.018;
    const jYaw = (rng() - 0.5) * 0.04; // ±0.02 rad yaw jitter
    const { cBot, cTop } = pickQuarryStoneColors(sub, rng);

    stoneBatch.addChamferedBlock(
      px + jx,
      cy,
      pz + jz,
      sx,
      sy,
      sz,
      jYaw,
      0,
      0,
      bevel,
      cBot,
      cTop,
      {
        hash: rng(),
        subType: sub,
        gradT: clamp01((cy - baseY) / Math.max(0.2, shaftH)),
        edgeMask: 0.32,
        groundY,
      }
    );
    curY += sy + mortarGap;
  }
}

/**
 * Crowns an ashlar pier or heavy timber post with a splayed carved oak *pulvinus* bolster
 * corbel and mortised chamfered diagonal oak knee-braces + visible boxwood treenail pegs!
 */
function addOakPulvinusAndBraces(
  timberBatch: OutbuildingBatch,
  px: number,
  plateBottomY: number,
  pz: number,
  plateAlongX: boolean,
  braceSignPrimary: number,
  braceSignCross: number,
  groundY: number,
  rng: () => number
): void {
  const yaw = plateAlongX ? 0 : Math.PI * 0.5;
  // 1. Two-tier splayed carved oak *pulvinus* bolster corbel directly beneath the eaves plate
  timberBatch.addChamferedBlock(
    px,
    plateBottomY - 0.032,
    pz,
    0.62,
    0.064,
    0.19,
    yaw,
    0,
    0,
    0.014,
    PAL.oakDark,
    PAL.oakLight,
    { hash: rng(), subType: 0, gradT: 0.88, groundY }
  );
  timberBatch.addChamferedBlock(
    px,
    plateBottomY - 0.082,
    pz,
    0.42,
    0.052,
    0.17,
    yaw,
    0,
    0,
    0.012,
    PAL.oakDark,
    PAL.oakMid,
    { hash: rng(), subType: 0, gradT: 0.84, groundY }
  );

  // 2. Mortised chamfered diagonal oak knee-braces supporting the eaves plate + cross-tie!
  const addMortisedBrace = (dx: number, dz: number, dropY: number, reach: number) => {
    const ax = px + dx * 0.06;
    const ay = plateBottomY - dropY;
    const az = pz + dz * 0.06;
    const bx = px + dx * reach;
    const by = plateBottomY - 0.02;
    const bz = pz + dz * reach;
    const mx = 0.5 * (ax + bx);
    const my = 0.5 * (ay + by);
    const mz = 0.5 * (az + bz);
    const len = Math.hypot(bx - ax, by - ay, bz - az);
    const bYaw = Math.atan2(bx - ax, bz - az);
    const horiz = Math.hypot(bx - ax, bz - az);
    const bPitch = -Math.atan2(by - ay, Math.max(1e-4, horiz));
    timberBatch.addChamferedBlock(
      mx,
      my,
      mz,
      0.072,
      0.082,
      len + 0.04,
      bYaw,
      bPitch,
      0,
      0.01,
      PAL.oakDark,
      PAL.oakMid,
      { hash: rng(), subType: 0, gradT: 0.84, groundY }
    );
    // Visible pegged oak/boxwood mortise treenails at top & bottom joints!
    const perpX = Math.cos(bYaw);
    const perpZ = -Math.sin(bYaw);
    for (const [tx, ty, tz] of [
      [ax + (bx - ax) * 0.14, ay + (by - ay) * 0.14, az + (bz - az) * 0.14],
      [ax + (bx - ax) * 0.86, ay + (by - ay) * 0.86, az + (bz - az) * 0.86],
    ]) {
      timberBatch.addPoleBetween(
        tx - perpX * 0.046,
        ty,
        tz - perpZ * 0.046,
        tx + perpX * 0.046,
        ty,
        tz + perpZ * 0.046,
        0.011,
        0.011,
        5,
        PAL.ashWood,
        PAL.boxwoodGold,
        { hash: rng(), subType: 0, gradT: 0.86, groundY }
      );
    }
  };

  if (plateAlongX) {
    if (braceSignPrimary !== 0) {
      addMortisedBrace(braceSignPrimary, 0, 0.44, 0.42);
    } else {
      addMortisedBrace(-1, 0, 0.40, 0.38);
      addMortisedBrace(1, 0, 0.40, 0.38);
    }
    if (braceSignCross !== 0) {
      addMortisedBrace(0, braceSignCross, 0.42, 0.38);
    }
  } else {
    if (braceSignPrimary !== 0) {
      addMortisedBrace(0, braceSignPrimary, 0.44, 0.40);
    } else {
      addMortisedBrace(0, -1, 0.38, 0.36);
      addMortisedBrace(0, 1, 0.38, 0.36);
    }
    if (braceSignCross !== 0) {
      addMortisedBrace(braceSignCross, 0, 0.40, 0.36);
    }
  }
}

/**
 * Adds a plump multi-lobe 3D bryophyte moss pillow cluster (`Outbuildings_Moss_Cushions`)
 * hugging roof eaves, stone step curbs, pier plinths, dwarf walls & shrine pediments!
 */
function addMossCushionCluster(
  mossBatch: OutbuildingBatch,
  cx: number,
  cy: number,
  cz: number,
  scale: number,
  groundY: number,
  rng: () => number,
  slopeOffsetY = 0
): void {
  const lobeCount = 3 + (rng() < 0.45 ? 1 : 0);
  const clusterHash = rng();
  const baseYaw = rng() * Math.PI * 2;
  for (let k = 0; k < lobeCount; k++) {
    const isCore = k === 0;
    const ang = baseYaw + (k / Math.max(1, lobeCount - 1)) * Math.PI * 2 + (rng() - 0.5) * 0.5;
    const dist = isCore ? 0 : (0.065 + rng() * 0.045) * scale;
    const lx = cx + Math.cos(ang) * dist;
    const lz = cz + Math.sin(ang) * dist;
    const ly = cy + (isCore ? 0.012 : 0.004) * scale + Math.sin(ang) * slopeOffsetY * 0.08;
    const rx = (isCore ? 0.115 : 0.072 + rng() * 0.026) * scale;
    const ry = (isCore ? 0.052 : 0.036 + rng() * 0.014) * scale;
    const rz = (isCore ? 0.098 : 0.066 + rng() * 0.024) * scale;
    const phase = rng() * 6.28;

    mossBatch.addSpheroid(
      lx,
      ly,
      lz,
      rx,
      ry,
      rz,
      ang,
      PAL.mossDeepBase,
      k % 2 === 0 ? PAL.mossSunCrown : PAL.mossMidVelvet,
      {
        hash: fract01(clusterHash + k * 0.23),
        subType: 0,
        edgeMask: 0.18,
        groundY,
      },
      "low",
      (vx, vy, vz, out) => {
        // Flat hugging underside + plump billowing bryophyte dome hummocks on top!
        const dome =
          vy > 0
            ? 1.0 + 0.18 * Math.sin(vx * 3.4 + phase) * Math.cos(vz * 3.1 - phase)
            : 0.42;
        const scallop = 1.0 + 0.10 * Math.sin(Math.atan2(vz, vx) * 3.0 + phase);
        out.set(vx * scallop, vy * dome, vz * scallop);
      }
    );
  }
}

function fract01(v: number): number {
  return v - Math.floor(v);
}

/**
 * Adds a Tiny Glade sagging double-pitched Roman *tegulae* & *imbrices* gable roof
 * with 6-swatch Campanian kiln mosaic, plump stepped 7-seg *imbrices*, mid-ridge sag,
 * and concave eaves bell-kick (`0.048..0.055 m` at `sFrac -> 0`)!
 */
function addEastWestSaggingGableRoof(
  terraBatch: OutbuildingBatch,
  timberBatch: OutbuildingBatch,
  minX: number,
  maxX: number,
  cz: number,
  halfSpanZ: number,
  eavesY: number,
  ridgeRise: number,
  overhangX: number,
  overhangZ: number,
  sagAmp: number,
  groundY: number,
  rng: () => number,
  bellKickAmp = 0.052
): void {
  const x0 = minX - overhangX;
  const x1 = maxX + overhangX;
  const roofLenX = x1 - x0;
  const slopeHalfZ = halfSpanZ + overhangZ;
  const pitchAngle = Math.atan2(ridgeRise, halfSpanZ);
  const slopeLen = Math.hypot(slopeHalfZ, ridgeRise);

  const sagFactorAt = (x: number): number => {
    const u = clamp01((x - x0) / roofLenX);
    return Math.sin(u * Math.PI);
  };
  const ridgeYAt = (x: number): number =>
    eavesY + ridgeRise - sagAmp * sagFactorAt(x);
  const eaveBotYAt = (x: number): number =>
    eavesY - (overhangZ / halfSpanZ) * ridgeRise - sagAmp * 0.24 * sagFactorAt(x);

  // 1. Dark oak timber roof deck, ridge purlin, projecting rafter tails & gable bargeboards
  const rafterCount = Math.max(5, Math.round(roofLenX / 0.46) + 1);
  for (let i = 0; i < rafterCount; i++) {
    const u = i / (rafterCount - 1);
    const rx = x0 + 0.08 + (roofLenX - 0.16) * u;
    const rTopY = ridgeYAt(rx) - 0.035;
    const rBotY = eaveBotYAt(rx) - 0.035;
    for (const side of [-1, 1]) {
      const midZ = cz + side * slopeHalfZ * 0.5;
      const midY = 0.5 * (rTopY + rBotY);
      timberBatch.addBox(
        rx,
        midY,
        midZ,
        0.065,
        0.075,
        slopeLen + 0.06,
        0,
        side * pitchAngle,
        0,
        PAL.oakDark,
        PAL.oakMid,
        { hash: rng(), subType: 0, gradT: 0.72, groundY }
      );
    }
  }

  // Ridge purlin with projecting gable ends
  const purlinSegs = 6;
  const purlinPts: THREE.Vector3[] = [];
  const purlinRadii: number[] = [];
  for (let s = 0; s <= purlinSegs; s++) {
    const px = x0 - 0.05 + ((roofLenX + 0.1) * s) / purlinSegs;
    purlinPts.push(new THREE.Vector3(px, ridgeYAt(px) - 0.055, cz));
    purlinRadii.push(0.062);
  }
  timberBatch.addTube(
    purlinPts,
    purlinRadii,
    6,
    (_t, _a, out) => out.copy(PAL.oakDark),
    { hash: rng(), subType: 0, gradT: 0.9, groundY }
  );

  // Under-tile dark oak boarding slabs so zero sky light leaks between curved tegulae
  const deckSegs = 6;
  for (let s = 0; s < deckSegs; s++) {
    const xa = x0 + 0.04 + ((roofLenX - 0.08) * s) / deckSegs;
    const xb = x0 + 0.04 + ((roofLenX - 0.08) * (s + 1)) / deckSegs;
    const xm = 0.5 * (xa + xb);
    const rY = ridgeYAt(xm) - 0.022;
    const eY = eaveBotYAt(xm) - 0.016;
    for (const side of [-1, 1]) {
      timberBatch.addBox(
        xm,
        0.5 * (rY + eY),
        cz + side * slopeHalfZ * 0.5,
        xb - xa + 0.01,
        0.028,
        slopeLen * 0.98,
        0,
        side * pitchAngle,
        0,
        PAL.oakDark,
        PAL.oakDark,
        { hash: rng(), subType: 0, gradT: 0.75, groundY }
      );
    }
  }

  // Chamfered gable bargeboards at West (x0) and East (x1) ends
  for (const gx of [x0 + 0.035, x1 - 0.035]) {
    const rY = ridgeYAt(gx) - 0.01;
    const eY = eaveBotYAt(gx) - 0.01;
    for (const side of [-1, 1]) {
      timberBatch.addChamferedBlock(
        gx,
        0.5 * (rY + eY),
        cz + side * slopeHalfZ * 0.5,
        0.055,
        0.095,
        slopeLen + 0.05,
        0,
        side * pitchAngle,
        0,
        0.01,
        PAL.oakDark,
        PAL.oakLight,
        { hash: rng(), subType: 0, gradT: 0.85, groundY }
      );
    }
  }

  // 2. Individual overlapping 6-swatch Roman *tegulae* pan tiles + plump 7-seg stepped *imbrices*!
  const cols = Math.max(6, Math.round(roofLenX / 0.31));
  const rows = Math.max(4, Math.round(slopeLen / 0.33));
  const tileW = roofLenX / cols;
  const rowStep = slopeLen / rows;

  for (const side of [-1, 1]) {
    for (let r = 0; r < rows; r++) {
      // r = 0 at eaves -> r = rows - 1 at ridge
      const sFrac = (r + 0.5) / rows;
      const gradT = clamp01(sFrac);
      // Authentic Tiny Glade concave eaves bell-kick (0.048..0.055m at sFrac -> 0)
      const kick = Math.pow(1 - sFrac, 2.35) * bellKickAmp;

      for (let c = 0; c < cols; c++) {
        const tx = x0 + (c + 0.5) * tileW;
        const rTopY = ridgeYAt(tx);
        const eBotY = eaveBotYAt(tx);
        const zPos = cz + side * slopeHalfZ * (1 - sFrac);
        const yPos =
          THREE.MathUtils.lerp(eBotY, rTopY, sFrac) +
          kick +
          r * 0.0085 +
          0.022;

        const tilePitch =
          side * (pitchAngle - Math.pow(1 - sFrac, 1.5) * 0.095) +
          (rng() - 0.5) * 0.026;
        const tileRoll = (rng() - 0.5) * 0.024;
        const tegSw = pickKilnTileColors(rng);

        // Flat *tegula* pan
        terraBatch.addChamferedBlock(
          tx,
          yPos,
          zPos,
          tileW * 0.93,
          0.027,
          rowStep * 1.13,
          (rng() - 0.5) * 0.022,
          tilePitch,
          tileRoll,
          0.006,
          tegSw.cLow,
          tegSw.cHigh,
          { hash: tegSw.hash, subType: 0, gradT, edgeMask: 0.44, groundY }
        );

        // Plump half-round *imbrex* cover tile along seam between adjacent tegulae
        if (c < cols - 1) {
          const ix = tx + tileW * 0.5;
          const sFracBot = Math.max(0, (r - 0.06) / rows);
          const sFracTop = Math.min(1, (r + 1.04) / rows);
          const kickBot = Math.pow(1 - sFracBot, 2.35) * bellKickAmp;
          const kickTop = Math.pow(1 - sFracTop, 2.35) * bellKickAmp;
          const rTopI = ridgeYAt(ix);
          const eBotI = eaveBotYAt(ix);
          const z0 = cz + side * slopeHalfZ * (1 - sFracBot);
          const z1 = cz + side * slopeHalfZ * (1 - sFracTop);
          const y0 =
            THREE.MathUtils.lerp(eBotI, rTopI, sFracBot) +
            kickBot +
            r * 0.0085 +
            0.030;
          const y1 =
            THREE.MathUtils.lerp(eBotI, rTopI, sFracTop) +
            kickTop +
            r * 0.0085 +
            0.032;
          const imbSw = pickKilnTileColors(rng);
          addSteppedImbrex(
            terraBatch,
            ix,
            y0,
            z0,
            ix,
            y1,
            z1,
            1.0,
            imbSw.cLow,
            imbSw.cHigh,
            { hash: imbSw.hash, subType: 0, gradT, edgeMask: 0.66, groundY }
          );
        }
      }
    }
  }

  // 3. Overlapping plump half-round *imbrices* cresting the sagging ridge!
  const ridgeTileCount = Math.max(7, Math.round(roofLenX / 0.27));
  const rStepX = roofLenX / ridgeTileCount;
  for (let i = 0; i < ridgeTileCount; i++) {
    const rxA = x0 + i * rStepX;
    const rxB = rxA + rStepX * 1.14;
    const ryA = ridgeYAt(rxA) + 0.048;
    const ryB = ridgeYAt(rxB) + 0.048;
    const rSw = pickKilnTileColors(rng);
    addSteppedImbrex(
      terraBatch,
      rxA,
      ryA,
      cz,
      rxB,
      ryB,
      cz,
      1.22,
      rSw.cLow,
      rSw.cHigh,
      { hash: rSw.hash, subType: 0, gradT: 0.97, edgeMask: 0.70, groundY }
    );
  }
}

/**
 * Adds a sculpted Roman terracotta *amphora* (either pointed Dressel-20/2-4 transport amphora
 * on a 3-legged pegged oak stand, or flat-footed globular *amphora olearia*).
 */
function addRomanAmphora(
  terraBatch: OutbuildingBatch,
  timberBatch: OutbuildingBatch,
  goodsBatch: OutbuildingBatch,
  cx: number,
  groundY: number,
  cz: number,
  scale: number,
  globularOilStyle: boolean,
  withWoodStand: boolean,
  tiltPitch: number,
  yaw: number,
  rng: () => number
): void {
  const standLift = withWoodStand ? 0.095 * scale : 0.0;
  const baseY = groundY + standLift;
  const hash = rng();

  const profile: ProfileRing[] = globularOilStyle
    ? [
        [0.0, 0.0, 0.5],
        [0.065 * scale, 0.02 * scale, 0.85],
        [0.145 * scale, 0.14 * scale, 0.2],
        [0.185 * scale, 0.28 * scale, 0.15],
        [0.165 * scale, 0.42 * scale, 0.2],
        [0.068 * scale, 0.52 * scale, 0.4],
        [0.058 * scale, 0.62 * scale, 0.35],
        [0.086 * scale, 0.66 * scale, 0.92],
        [0.048 * scale, 0.665 * scale, 0.6],
      ]
    : [
        [0.008 * scale, 0.0, 0.9],
        [0.028 * scale, 0.08 * scale, 0.5],
        [0.115 * scale, 0.26 * scale, 0.2],
        [0.155 * scale, 0.46 * scale, 0.15],
        [0.148 * scale, 0.58 * scale, 0.3],
        [0.056 * scale, 0.68 * scale, 0.4],
        [0.052 * scale, 0.80 * scale, 0.35],
        [0.078 * scale, 0.84 * scale, 0.92],
        [0.044 * scale, 0.845 * scale, 0.6],
      ];

  terraBatch.addLatheProfile(
    cx,
    baseY,
    cz,
    tiltPitch,
    yaw,
    0,
    profile,
    12,
    (_u, v, _wx, _wy, _wz, out) => {
      out.copy(PAL.amphoraClayLow).lerp(PAL.amphoraClayHigh, v);
    },
    { hash, subType: 1, gradT: 0.25, groundY }
  );

  // Cork & pine-pitch stopper
  const topH = globularOilStyle ? 0.665 * scale : 0.845 * scale;
  const sinP = Math.sin(tiltPitch);
  const cosP = Math.cos(tiltPitch);
  const sinY = Math.sin(yaw);
  const cosY = Math.cos(yaw);
  const neckTopX = cx + sinY * sinP * topH;
  const neckTopY = baseY + cosP * topH;
  const neckTopZ = cz + cosY * sinP * topH;

  goodsBatch.addSpheroid(
    neckTopX,
    neckTopY + 0.012 * scale,
    neckTopZ,
    0.042 * scale,
    0.028 * scale,
    0.042 * scale,
    yaw,
    PAL.corkBark,
    PAL.burlapLow,
    { hash: rng(), subType: 0, gradT: 0.4, groundY }
  );

  // Twin curved terracotta loop handles (*ansae*)
  const hY0 = globularOilStyle ? 0.44 * scale : 0.59 * scale;
  const hY1 = globularOilStyle ? 0.61 * scale : 0.78 * scale;
  const hR0 = globularOilStyle ? 0.14 * scale : 0.125 * scale;
  const hR1 = globularOilStyle ? 0.058 * scale : 0.054 * scale;
  const sideX = cosY;
  const sideZ = -sinY;

  for (const s of [-1, 1]) {
    const pts = [
      new THREE.Vector3(
        cx + sideX * s * hR0 + sinY * sinP * hY0,
        baseY + cosP * hY0,
        cz + sideZ * s * hR0 + cosY * sinP * hY0
      ),
      new THREE.Vector3(
        cx + sideX * s * (hR0 + 0.042 * scale) + sinY * sinP * (0.5 * (hY0 + hY1)),
        baseY + cosP * (0.55 * hY1 + 0.45 * hY0),
        cz + sideZ * s * (hR0 + 0.042 * scale) + cosY * sinP * (0.5 * (hY0 + hY1))
      ),
      new THREE.Vector3(
        cx + sideX * s * hR1 + sinY * sinP * hY1,
        baseY + cosP * hY1,
        cz + sideZ * s * hR1 + cosY * sinP * hY1
      ),
    ];
    terraBatch.addTube(
      pts,
      [0.016 * scale, 0.018 * scale, 0.015 * scale],
      5,
      (_t, _a, out) => out.copy(PAL.amphoraClayHigh),
      { hash, subType: 1, gradT: 0.35, groundY },
      false
    );
  }

  // Optional 3-legged wooden *incitega* amphora stand
  if (withWoodStand) {
    const ringY = groundY + 0.22 * scale;
    const ringR = 0.135 * scale;
    const ringPts: THREE.Vector3[] = [];
    const ringRad: number[] = [];
    for (let k = 0; k <= 10; k++) {
      const a = (k / 10) * Math.PI * 2;
      ringPts.push(
        new THREE.Vector3(cx + Math.cos(a) * ringR, ringY, cz + Math.sin(a) * ringR)
      );
      ringRad.push(0.018 * scale);
    }
    timberBatch.addTube(
      ringPts,
      ringRad,
      5,
      (_t, _a, out) => out.copy(PAL.oakMid),
      { hash: rng(), subType: 0, gradT: 0.25, groundY },
      false
    );
    for (let k = 0; k < 3; k++) {
      const a = yaw + (k / 3) * Math.PI * 2;
      timberBatch.addPoleBetween(
        cx + Math.cos(a) * (ringR + 0.045 * scale),
        groundY - 0.03,
        cz + Math.sin(a) * (ringR + 0.045 * scale),
        cx + Math.cos(a) * ringR,
        ringY + 0.02 * scale,
        cz + Math.sin(a) * ringR,
        0.02 * scale,
        0.017 * scale,
        5,
        PAL.oakDark,
        PAL.oakLight,
        { hash: rng(), subType: 0, gradT: 0.2, groundY }
      );
    }
  }
}

/**
 * Adds a plump pinched-neck Roman burlap grain sack with hemp tie-cord & tied top ruffle.
 */
function addBurlapGrainSack(
  goodsBatch: OutbuildingBatch,
  cx: number,
  baseY: number,
  cz: number,
  scale: number,
  leanPitch: number,
  yaw: number,
  groundY: number,
  rng: () => number
): void {
  const h = rng();
  // Plump belly pinched near top neck + flared ruffled mouth
  const profile: ProfileRing[] = [
    [0.0, 0.0, 0.4],
    [0.155 * scale, 0.03 * scale, 0.5],
    [0.195 * scale, 0.14 * scale, 0.2],
    [0.180 * scale, 0.28 * scale, 0.2],
    [0.125 * scale, 0.39 * scale, 0.35],
    [0.056 * scale, 0.45 * scale, 0.75],
    [0.092 * scale, 0.52 * scale, 0.85],
    [0.035 * scale, 0.535 * scale, 0.5],
  ];

  goodsBatch.addLatheProfile(
    cx,
    baseY,
    cz,
    leanPitch,
    yaw,
    0,
    profile,
    11,
    (_u, v, _wx, _wy, _wz, out) => {
      if (v > 0.80 && v < 0.88) {
        out.copy(PAL.hempRope);
      } else {
        out.copy(PAL.burlapLow).lerp(PAL.burlapHigh, v * 0.85);
      }
    },
    { hash: h, subType: 0, gradT: 0.3, groundY },
    (ang, vFrac) => ({
      rScale:
        1.0 +
        0.11 * Math.cos(ang * 2.0) * (1.0 - vFrac * 0.5) +
        (vFrac > 0.84 ? 0.16 * Math.sin(ang * 5.0) : 0.0),
      yAdd: 0,
    })
  );
}

/**
 * Adds a woven willow agricultural basket (*corbis*) filled with golden emmer grain or dark olives.
 */
function addWovenProduceBasket(
  timberBatch: OutbuildingBatch,
  goodsBatch: OutbuildingBatch,
  cx: number,
  baseY: number,
  cz: number,
  radius: number,
  height: number,
  fillKind: "wheat" | "olives",
  groundY: number,
  rng: () => number
): void {
  const profile: ProfileRing[] = [
    [0.0, 0.0, 0.5],
    [radius * 0.72, 0.015, 0.8],
    [radius * 0.88, height * 0.45, 0.3],
    [radius, height * 0.92, 0.4],
    [radius * 1.07, height, 0.92],
    [radius * 0.93, height * 0.98, 0.6],
  ];
  timberBatch.addLatheProfile(
    cx,
    baseY,
    cz,
    0,
    rng() * Math.PI,
    0,
    profile,
    12,
    (_u, v, _wx, _wy, _wz, out) => {
      out.copy(PAL.wickerDark).lerp(PAL.wickerGold, v);
    },
    { hash: rng(), subType: 2, gradT: 0.3, groundY }
  );

  if (fillKind === "wheat") {
    goodsBatch.addSpheroid(
      cx,
      baseY + height * 0.86,
      cz,
      radius * 0.9,
      height * 0.38,
      radius * 0.9,
      rng() * 3,
      PAL.wheatGold,
      PAL.wheatBright,
      { hash: rng(), subType: 1, gradT: 0.65, groundY }
    );
  } else {
    goodsBatch.addSpheroid(
      cx,
      baseY + height * 0.84,
      cz,
      radius * 0.88,
      height * 0.34,
      radius * 0.88,
      rng() * 3,
      PAL.olivePurple,
      PAL.oliveRipe,
      { hash: rng(), subType: 2, gradT: 0.6, groundY }
    );
    for (let k = 0; k < 7; k++) {
      const a = (k / 7) * Math.PI * 2 + rng() * 0.4;
      const rr = radius * (0.22 + rng() * 0.48);
      goodsBatch.addSpheroid(
        cx + Math.cos(a) * rr,
        baseY + height * 0.98 + rng() * 0.015,
        cz + Math.sin(a) * rr,
        0.022,
        0.018,
        0.018,
        a,
        PAL.olivePurple,
        k % 2 === 0 ? PAL.olivePurple : PAL.oliveRipe,
        { hash: rng(), subType: 2, gradT: 0.7, groundY }
      );
    }
  }
}

/**
 * Adds a plump 8-wedge-scored golden-crust Pompeian *panis quadratus* round loaf
 * (attested from the 81 loaves found in the oven of Modestus in Pompeii!).
 */
function addPanisQuadratusLoaf(
  goodsBatch: OutbuildingBatch,
  cx: number,
  baseY: number,
  cz: number,
  radius: number,
  height: number,
  yaw: number,
  groundY: number,
  rng: () => number
): void {
  const h = rng();
  const profile: ProfileRing[] = [
    [0.0, 0.0, 0.3],
    [radius * 0.84, height * 0.08, 0.5],
    [radius * 0.98, height * 0.34, 0.35],
    // Authentic horizontal string-belt indentation (*cingulum*) around mid-waist!
    [radius * 0.90, height * 0.48, 0.82],
    [radius * 1.0, height * 0.68, 0.35],
    [radius * 0.72, height * 0.92, 0.3],
    [radius * 0.22, height * 0.98, 0.45],
    [0.0, height * 0.94, 0.6],
  ];

  goodsBatch.addLatheProfile(
    cx,
    baseY,
    cz,
    0,
    yaw,
    0,
    profile,
    24,
    (u, v, _wx, _wy, _wz, out) => {
      const ang = u * Math.PI * 2;
      const wedgeCrease = Math.pow(Math.abs(Math.cos(ang * 4.0)), 6.0);
      const beltCrease = Math.exp(-Math.pow((v - 0.48) / 0.07, 2.0));
      out.copy(PAL.breadCrustLow).lerp(PAL.breadCrustHigh, clamp01(v * 1.15));
      if (v > 0.35) {
        out.lerp(PAL.breadScore, wedgeCrease * 0.62);
      }
      out.lerp(PAL.flourCream, beltCrease * 0.28 + (v > 0.78 ? 0.14 : 0.0));
    },
    { hash: h, subType: 3, gradT: 0.6, groundY },
    (ang, vFrac) => {
      // 8 plump radial wedge lobes across the upper crown!
      const lobe =
        vFrac > 0.32
          ? 1.0 + 0.065 * Math.abs(Math.sin(ang * 4.0)) - 0.04 * Math.pow(Math.abs(Math.cos(ang * 4.0)), 4.0)
          : 1.0;
      const topCrease =
        vFrac > 0.55 ? -0.008 * Math.pow(Math.abs(Math.cos(ang * 4.0)), 4.0) * height * 8.0 : 0.0;
      return { rScale: lobe, yAdd: topCrease };
    }
  );
}

/**
 * Creates a miniature 3D sunlit Italian honeybee (*Apis mellifera ligustica*) geometry:
 * golden-ochre & umber banded abdomen + fuzzy thorax + twin translucent cream wings!
 */
function createHoneybeeGeometry(): THREE.BufferGeometry {
  const batch = new OutbuildingBatch();
  const cGold = new THREE.Color("#e4a730");
  const cUmber = new THREE.Color("#3b2618");
  const cWing = new THREE.Color("#f6f0de");

  // Thorax + head + banded abdomen along Z
  batch.addSpheroid(0, 0, 0.012, 0.009, 0.008, 0.01, 0, cUmber, cGold, {
    hash: 0.2,
    subType: 0,
    groundY: 0,
  });
  batch.addSpheroid(0, 0.001, 0.023, 0.006, 0.006, 0.006, 0, cUmber, cUmber, {
    hash: 0.4,
    subType: 0,
    groundY: 0,
  });
  batch.addSpheroid(0, -0.001, -0.008, 0.010, 0.009, 0.015, 0, cUmber, cGold, {
    hash: 0.6,
    subType: 0,
    groundY: 0,
  });
  // Translucent tilted wings
  for (const s of [-1, 1]) {
    batch.addBox(
      s * 0.013,
      0.007,
      0.006,
      0.020,
      0.0018,
      0.009,
      s * -0.25,
      0.15,
      s * 0.28,
      cWing,
      cWing,
      { hash: 0.8, subType: 1, groundY: 0 }
    );
  }
  return batch.build();
}

export function createRomanOutbuildings(
  scene: THREE.Scene,
  anchors: VillaAnchors
): RomanOutbuildingsSystem {
  const group = new THREE.Group();
  group.name = "RomanEstateOutbuildings";

  const rng = mulberry32(0x7c4a91e3);
  const disposables: { dispose: () => void }[] = [];

  const sharedUniforms: SharedOutbuildingUniforms = {
    uTime: { value: 0 },
    uWind: { value: 1 },
    uSunDir: { value: new THREE.Vector3(-0.62, 0.31, -0.72).normalize() },
    uSunColor: { value: new THREE.Color("#ff9d52") },
    uSkyTop: { value: new THREE.Color("#5b599c") },
    uSkyHorizon: { value: new THREE.Color("#f0959e") },
    uSunIntensity: { value: 3.0 },
    uEstateOrigin: {
      value: new THREE.Vector2(
        anchors.villaFootprintCenter[0],
        anchors.villaFootprintCenter[2]
      ),
    },
    uForgeFlueTop: { value: new THREE.Vector3(-7.50, 2.75, -4.04) },
    uFurnusFlueTop: {
      value: new THREE.Vector3(
        PISTRINUM_FURNUS_BOX.cx + 0.20,
        1.55,
        PISTRINUM_FURNUS_BOX.cz + 0.08
      ),
    },
    uFurnusMouth: {
      value: new THREE.Vector3(
        PISTRINUM_FURNUS_BOX.cx + 0.12,
        1.02,
        PISTRINUM_FURNUS_BOX.cz + 0.08
      ),
    },
  };

  // Shared Tiny Glade architectural materials (ultra-lean draw-call budget!)
  const plasterMat = createTinyGladeArchMaterial(1, 0.90, 0.0, sharedUniforms);
  const stoneMat = createTinyGladeArchMaterial(2, 0.89, 0.0, sharedUniforms);
  const terracottaMat = createTinyGladeArchMaterial(3, 0.87, 0.0, sharedUniforms);
  const timberMat = createTinyGladeArchMaterial(4, 0.89, 0.0, sharedUniforms, true);
  const mossMat = createTinyGladeArchMaterial(5, 0.95, 0.0, sharedUniforms);
  const ironMat = createTinyGladeArchMaterial(6, 0.64, 0.58, sharedUniforms);
  const goodsMat = createTinyGladeArchMaterial(7, 0.92, 0.0, sharedUniforms, true);
  const liquidMat = createOutbuildingLiquidMaterial(sharedUniforms);

  // Cozy non-blooming glowing embers & hearth coals (luminance strictly < 0.85 < 0.95 bloom threshold!)
  // gl_FragColor.a = 0.25 guards glowing hearth coals from ContactAOShader #3b263e plum darkening!
  const forgeEmberMat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    color: new THREE.Color("#6b2810"),
    emissive: new THREE.Color("#dd5b16"),
    emissiveIntensity: 0.52,
    roughness: 0.78,
    metalness: 0.0,
  });
  const furnusCoalMat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    color: new THREE.Color("#732c12"),
    emissive: new THREE.Color("#e2681c"),
    emissiveIntensity: 0.45,
    roughness: 0.76,
    metalness: 0.0,
  });
  for (const coalMat of [forgeEmberMat, furnusCoalMat]) {
    coalMat.onBeforeCompile = (shader) => {
      shader.fragmentShader = shader.fragmentShader.replace(
        "#include <dithering_fragment>",
        "#include <dithering_fragment>\ngl_FragColor.a = 0.25;"
      );
    };
  }

  disposables.push(
    plasterMat,
    stoneMat,
    terracottaMat,
    timberMat,
    mossMat,
    ironMat,
    goodsMat,
    liquidMat,
    forgeEmberMat,
    furnusCoalMat
  );

  // Master static geometry accumulators across all 7 outbuildings
  const stoneBatch = new OutbuildingBatch();
  const plasterBatch = new OutbuildingBatch();
  const terraBatch = new OutbuildingBatch();
  const timberBatch = new OutbuildingBatch();
  const mossBatch = new OutbuildingBatch();
  const ironBatch = new OutbuildingBatch();
  const goodsBatch = new OutbuildingBatch();
  const liquidBatch = new OutbuildingBatch();
  const forgeEmberBatch = new OutbuildingBatch();
  const furnusCoalBatch = new OutbuildingBatch();

  // ==========================================================================
  // 1. HORREUM — Raised Roman Granary & Storehouse on 8 Suspensurae Piers
  //    (HORREUM_BOX: cx=-14.30, cz=-10.55, minX=-15.65..maxX=-12.95, minZ=-12.15..maxZ=-8.95)
  // ==========================================================================
  const horG = maxGroundInBox(
    HORREUM_BOX.minX,
    HORREUM_BOX.maxX,
    HORREUM_BOX.minZ,
    HORREUM_BOX.maxZ
  );
  // Elevated +0.48m above the highest corner ground so air circulates visibly under ALL 8 piers!
  const horFloorY = horG.maxY + 0.48;
  const horWallH = 2.04;
  const horEavesY = horFloorY + horWallH;
  const horHalfX = (HORREUM_BOX.maxX - HORREUM_BOX.minX) * 0.5; // 1.35 m
  const horHalfZ = (HORREUM_BOX.maxZ - HORREUM_BOX.minZ) * 0.5; // 1.60 m

  // 1A. Sub-floor shaded gravel bed skirt + 8 plump chamfered tufa *suspensurae* dwarf stone piers
  const pierXs = [HORREUM_BOX.minX + 0.24, HORREUM_BOX.maxX - 0.24];
  const pierZs = [
    HORREUM_BOX.minZ + 0.26,
    HORREUM_BOX.minZ + 1.15,
    HORREUM_BOX.maxZ - 1.15,
    HORREUM_BOX.maxZ - 0.26,
  ];
  const sleeperBottomY = horFloorY - 0.13;

  for (let ix = 0; ix < pierXs.length; ix++) {
    const px = pierXs[ix];
    for (let iz = 0; iz < pierZs.length; iz++) {
      const pz = pierZs[iz];
      const gY = sampleGladeField(px, pz).height;
      const plinthTopY = gY + 0.05;
      // Stepped wider plinth shoe plunging -0.30m into soil
      stoneBatch.addChamferedBlock(
        px,
        0.5 * (plinthTopY + (gY - 0.30)),
        pz,
        0.45,
        plinthTopY - (gY - 0.30),
        0.45,
        0,
        0,
        0,
        0.024,
        PAL.tufaDark,
        PAL.tufaWarm,
        { hash: rng(), subType: 2, gradT: 0.08, groundY: gY }
      );
      // Coursed stacked multi-rock *suspensurae* pier shaft over dark recessed mortar core!
      const capBottomY = sleeperBottomY - 0.075;
      const shaftH = Math.max(0.24, capBottomY - plinthTopY);
      const courses = Math.max(2, Math.round(shaftH / 0.16));
      addCoursedAshlarPier(
        stoneBatch,
        px,
        plinthTopY,
        pz,
        shaftH,
        courses,
        0.34,
        0.34,
        0.022,
        gY,
        rng,
        (ix * 2 + iz) % 4
      );
      // Wide dressed limestone/travertine impost cap supporting the oak sleeper beams
      stoneBatch.addChamferedBlock(
        px,
        sleeperBottomY - 0.038,
        pz,
        0.42,
        0.076,
        0.42,
        0,
        0,
        0,
        0.018,
        PAL.limestoneShadow,
        PAL.travertineCream,
        { hash: rng(), subType: 3, gradT: 0.28, groundY: gY }
      );
    }
  }

  // 4 Transverse oak sleeper beams (*trabes*) + longitudinal joists (*tigna*) + planked floor deck
  for (const pz of pierZs) {
    timberBatch.addChamferedBlock(
      HORREUM_BOX.cx,
      horFloorY - 0.085,
      pz,
      horHalfX * 2.0 + 0.06,
      0.11,
      0.16,
      0,
      0,
      0,
      0.014,
      PAL.oakDark,
      PAL.oakMid,
      { hash: rng(), subType: 0, gradT: 0.25, groundY: horG.maxY }
    );
  }
  for (let j = 0; j < 6; j++) {
    const jx = HORREUM_BOX.minX + 0.16 + ((horHalfX * 2 - 0.32) * j) / 5;
    timberBatch.addBox(
      jx,
      horFloorY - 0.025,
      HORREUM_BOX.cz,
      0.08,
      0.06,
      horHalfZ * 2.0 + 0.04,
      0,
      0,
      0,
      PAL.oakDark,
      PAL.oakMid,
      { hash: rng(), subType: 0, gradT: 0.28, groundY: horG.maxY }
    );
  }
  // Moulded stone floor sill cornice around horreum perimeter
  stoneBatch.addChamferedBlock(
    HORREUM_BOX.cx,
    horFloorY + 0.045,
    HORREUM_BOX.cz,
    horHalfX * 2.0 + 0.08,
    0.095,
    horHalfZ * 2.0 + 0.08,
    0,
    0,
    0,
    0.02,
    PAL.limestoneShadow,
    PAL.limestoneSun,
    { hash: rng(), subType: 0, gradT: 0.3, groundY: horG.maxY }
  );

  // 1B. Cream-ochre Roman *intonaco* limewash walls + Pompeian-red lower dado band!
  const dadoH = 0.54;
  plasterBatch.addChamferedBlock(
    HORREUM_BOX.cx,
    horFloorY + 0.09 + dadoH * 0.5,
    HORREUM_BOX.cz,
    horHalfX * 2.0 - 0.04,
    dadoH,
    horHalfZ * 2.0 - 0.04,
    0,
    0,
    0,
    0.018,
    PAL.pompeianRedLow,
    PAL.pompeianRedHigh,
    { hash: rng(), subType: 0, gradT: 0.22, groundY: horFloorY }
  );
  plasterBatch.addChamferedBlock(
    HORREUM_BOX.cx,
    horFloorY + 0.09 + dadoH + (horWallH - 0.09 - dadoH) * 0.5,
    HORREUM_BOX.cz,
    horHalfX * 2.0 - 0.05,
    horWallH - 0.09 - dadoH,
    horHalfZ * 2.0 - 0.05,
    0,
    0,
    0,
    0.018,
    PAL.plasterCreamLow,
    PAL.plasterCreamHigh,
    { hash: rng(), subType: 0, gradT: 0.65, groundY: horFloorY }
  );

  // East & West triangular plastered gable tympana (ridge runs East-West along X!)
  const horRidgeRise = 0.98;
  for (const gx of [HORREUM_BOX.minX + 0.12, HORREUM_BOX.maxX - 0.12]) {
    const signX = gx > HORREUM_BOX.cx ? 1 : -1;
    const pL = new THREE.Vector3(gx + signX * 0.09, horEavesY - 0.02, HORREUM_BOX.minZ + 0.05);
    const pR = new THREE.Vector3(gx + signX * 0.09, horEavesY - 0.02, HORREUM_BOX.maxZ - 0.05);
    const pApex = new THREE.Vector3(gx + signX * 0.09, horEavesY + horRidgeRise - 0.02, HORREUM_BOX.cz);
    if (signX > 0) {
      plasterBatch.addTri(
        pR,
        pL,
        pApex,
        PAL.plasterCreamLow,
        PAL.plasterCreamLow,
        PAL.plasterOchre,
        { hash: rng(), subType: 0, gradT: 0.9, groundY: horFloorY }
      );
    } else {
      plasterBatch.addTri(
        pL,
        pR,
        pApex,
        PAL.plasterCreamLow,
        PAL.plasterCreamLow,
        PAL.plasterOchre,
        { hash: rng(), subType: 0, gradT: 0.9, groundY: horFloorY }
      );
    }
  }

  // 1C. True Long-and-Short Alternating Multi-Stone Ashlar Corner Quoins (0.30m vs 0.48m reach!)
  //     + Coursed Side Masonry Buttress Pilasters matching the hero Domus!
  const quoinCourses = 8;
  const qStepY = (horWallH - 0.09) / quoinCourses;
  const cornerSigns: [number, number][] = [
    [-1, -1],
    [1, -1],
    [1, 1],
    [-1, 1],
  ];
  for (let cIdx = 0; cIdx < cornerSigns.length; cIdx++) {
    const [sx, sz] = cornerSigns[cIdx];
    for (let c = 0; c < quoinCourses; c++) {
      const longAlongX = (c + cIdx) % 2 === 0;
      const qwX = longAlongX ? 0.48 : 0.30;
      const qwZ = longAlongX ? 0.30 : 0.48;
      const qx =
        HORREUM_BOX.cx +
        sx * (horHalfX - qwX * 0.5 + 0.028) +
        (rng() - 0.5) * 0.008;
      const qz =
        HORREUM_BOX.cz +
        sz * (horHalfZ - qwZ * 0.5 + 0.028) +
        (rng() - 0.5) * 0.008;
      const qy = horFloorY + 0.09 + (c + 0.5) * qStepY;
      const qSub = ((c + cIdx * 2 + (rng() < 0.25 ? 1 : 0)) % 4) as 0 | 1 | 2 | 3;
      const { cBot, cTop } = pickQuarryStoneColors(qSub, rng);
      stoneBatch.addChamferedBlock(
        qx,
        qy,
        qz,
        qwX,
        qStepY * 0.92,
        qwZ,
        (rng() - 0.5) * 0.018,
        0,
        0,
        0.020,
        cBot,
        cTop,
        {
          hash: rng(),
          subType: qSub,
          gradT: (c + 0.5) / quoinCourses,
          edgeMask: 0.34,
          groundY: horFloorY,
        }
      );
    }
  }

  // Coursed side masonry buttress pilasters (North, South, and West walls — Rickman granary buttresses!)
  for (const sz of [-1, 1]) {
    addCoursedAshlarPier(
      stoneBatch,
      HORREUM_BOX.cx,
      horFloorY + 0.09,
      HORREUM_BOX.cz + sz * (horHalfZ + 0.025),
      horWallH - 0.12,
      7,
      0.26,
      0.14,
      0.018,
      horFloorY,
      rng,
      sz < 0 ? 0 : 2
    );
  }
  addCoursedAshlarPier(
    stoneBatch,
    HORREUM_BOX.minX - 0.025,
    horFloorY + 0.09,
    HORREUM_BOX.cz,
    horWallH - 0.12,
    7,
    0.14,
    0.26,
    0.018,
    horFloorY,
    rng,
    1
  );

  // 1D. High narrow slatted wooden ventilation louvers under North & South eaves
  for (const sz of [-1, 1]) {
    for (const xOff of [-0.66, 0.66]) {
      const vx = HORREUM_BOX.cx + xOff;
      const vz = HORREUM_BOX.cz + sz * (horHalfZ - 0.01);
      const vy = horEavesY - 0.34;
      // Dark interior recess + stone sill + oak frame + 4 angled louver slats
      timberBatch.addBox(
        vx,
        vy,
        vz,
        0.46,
        0.32,
        0.04,
        0,
        0,
        0,
        PAL.charcoalBlack,
        PAL.charcoalBlack,
        { hash: rng(), subType: 0, gradT: 0.8, groundY: horFloorY }
      );
      stoneBatch.addChamferedBlock(
        vx,
        vy - 0.175,
        vz + sz * 0.03,
        0.54,
        0.05,
        0.10,
        0,
        0,
        0,
        0.01,
        PAL.limestoneShadow,
        PAL.limestoneSun,
        { hash: rng(), subType: 0, gradT: 0.78, groundY: horFloorY }
      );
      for (let sl = 0; sl < 4; sl++) {
        timberBatch.addBox(
          vx,
          vy - 0.10 + sl * 0.068,
          vz + sz * 0.022,
          0.44,
          0.022,
          0.055,
          0,
          sz * 0.42,
          0,
          PAL.oakDark,
          PAL.oakLight,
          { hash: rng(), subType: 0, gradT: 0.82, groundY: horFloorY }
        );
      }
    }
  }

  // 1E. 3 Dressed Stone Approach Steps on East (+X) Facade + Iron-Strapped Double Oak Doors + Bronze Lockplate
  const eastStepG = sampleGladeField(HORREUM_BOX.maxX + 0.38, HORREUM_BOX.cz).height;
  const totalRise = horFloorY + 0.08 - eastStepG;
  const stepCount = 3;
  // Stays within maxX + 0.44 = -12.51 so apronX = -12.12 is 100% open!
  const maxStepReach = 0.44;
  for (let s = 0; s < stepCount; s++) {
    // s = 0 is top landing/step nearest wall; s = 2 is lowest bottom step
    const reachOut = ((s + 1) / stepCount) * maxStepReach;
    const stepTopY = horFloorY + 0.07 - (s * totalRise) / stepCount;
    const stepBotY = eastStepG - 0.28;
    const sx = HORREUM_BOX.maxX + reachOut * 0.5;
    stoneBatch.addChamferedBlock(
      sx,
      0.5 * (stepTopY + stepBotY),
      HORREUM_BOX.cz,
      reachOut,
      stepTopY - stepBotY,
      1.18,
      0,
      0,
      0,
      0.018,
      PAL.tufaDark,
      PAL.limestoneSun,
      { hash: rng(), subType: 0, gradT: 0.18, groundY: eastStepG }
    );
  }
  // Low stone cheek-curbs flanking the 3 steps
  for (const sz of [-1, 1]) {
    stoneBatch.addChamferedBlock(
      HORREUM_BOX.maxX + 0.21,
      eastStepG + totalRise * 0.32,
      HORREUM_BOX.cz + sz * 0.64,
      0.42,
      totalRise * 0.72 + 0.26,
      0.12,
      0,
      0,
      -0.38,
      0.016,
      PAL.tufaWarm,
      PAL.limestoneSun,
      { hash: rng(), subType: 2, gradT: 0.24, groundY: eastStepG }
    );
  }

  // Dressed limestone portal jambs & lintel on East (+X) facade
  const doorBaseY = horFloorY + 0.09;
  const doorH = 1.56;
  const doorW = 0.98;
  const doorX = HORREUM_BOX.maxX - 0.01;
  for (const sz of [-1, 1]) {
    stoneBatch.addChamferedBlock(
      doorX + 0.03,
      doorBaseY + doorH * 0.5,
      HORREUM_BOX.cz + sz * (doorW * 0.5 + 0.08),
      0.12,
      doorH,
      0.16,
      0,
      0,
      0,
      0.015,
      PAL.limestoneShadow,
      PAL.limestoneSun,
      { hash: rng(), subType: 0, gradT: 0.5, groundY: horFloorY }
    );
  }
  stoneBatch.addChamferedBlock(
    doorX + 0.04,
    doorBaseY + doorH + 0.09,
    HORREUM_BOX.cz,
    0.15,
    0.18,
    doorW + 0.38,
    0,
    0,
    0,
    0.018,
    PAL.limestoneShadow,
    PAL.travertineCream,
    { hash: rng(), subType: 0, gradT: 0.78, groundY: horFloorY }
  );

  // Heavy double oak doors with vertical planks,central cover-batten, 6 forged iron straps & cast bronze lockplate!
  for (const leaf of [-1, 1]) {
    const lz = HORREUM_BOX.cz + leaf * (doorW * 0.245);
    timberBatch.addChamferedBlock(
      doorX + 0.015,
      doorBaseY + doorH * 0.5,
      lz,
      0.055,
      doorH - 0.02,
      doorW * 0.48,
      0,
      0,
      0,
      0.008,
      PAL.oakDark,
      PAL.oakLight,
      { hash: rng(), subType: 0, gradT: 0.45, groundY: horFloorY }
    );
    for (const hFrac of [0.18, 0.52, 0.84]) {
      ironBatch.addBox(
        doorX + 0.046,
        doorBaseY + doorH * hFrac,
        HORREUM_BOX.cz + leaf * (doorW * 0.28),
        0.016,
        0.048,
        doorW * 0.40,
        0,
        0,
        0,
        PAL.ironDark,
        PAL.ironBurnished,
        { hash: rng(), subType: 0, gradT: hFrac, edgeMask: 0.8, groundY: horFloorY }
      );
    }
  }
  // Cast Roman bronze lockplate (*sera*) + drop-ring handle on right leaf
  ironBatch.addChamferedBlock(
    doorX + 0.052,
    doorBaseY + doorH * 0.48,
    HORREUM_BOX.cz + 0.11,
    0.022,
    0.17,
    0.13,
    0,
    0,
    0,
    0.005,
    PAL.bronzeShadow,
    PAL.bronzeGold,
    { hash: rng(), subType: 1, gradT: 0.5, edgeMask: 0.85, groundY: horFloorY }
  );

  // 1F. Sagging Terracotta Tegulae & Imbrices Gable Roof (mid-ridge sag = 0.086m, bell-kick = 0.055m!)
  addEastWestSaggingGableRoof(
    terraBatch,
    timberBatch,
    HORREUM_BOX.minX,
    HORREUM_BOX.maxX,
    HORREUM_BOX.cz,
    horHalfZ,
    horEavesY,
    horRidgeRise,
    0.22,
    0.24,
    0.086,
    horG.maxY,
    rng,
    0.055
  );

  // 1G. Projecting Timber Gable Hoist Beam + Wrought-Iron Pulley + Swaying Suspended Grain Sack!
  // Positioned slightly North (+Z) on the East gable so the hanging sack clears the steps & doors cleanly!
  const hoistZ = HORREUM_BOX.cz + 0.62;
  const hoistY = horEavesY + 0.46;
  const hoistTipX = HORREUM_BOX.maxX + 0.40;
  // Upper loft shuttered hatch beneath hoist beam
  timberBatch.addChamferedBlock(
    HORREUM_BOX.maxX + 0.09,
    horEavesY + 0.16,
    hoistZ,
    0.05,
    0.42,
    0.36,
    0,
    0,
    0,
    0.008,
    PAL.oakDark,
    PAL.oakMid,
    { hash: rng(), subType: 0, gradT: 0.88, groundY: horFloorY }
  );
  // Projecting oak hoist beam + diagonal brace
  timberBatch.addChamferedBlock(
    HORREUM_BOX.maxX + 0.16,
    hoistY,
    hoistZ,
    0.58,
    0.10,
    0.10,
    0,
    0,
    0,
    0.012,
    PAL.oakDark,
    PAL.oakLight,
    { hash: rng(), subType: 0, gradT: 0.92, groundY: horFloorY }
  );
  timberBatch.addPoleBetween(
    HORREUM_BOX.maxX + 0.06,
    hoistY - 0.30,
    hoistZ,
    hoistTipX - 0.08,
    hoistY - 0.03,
    hoistZ,
    0.034,
    0.032,
    5,
    PAL.oakDark,
    PAL.oakMid,
    { hash: rng(), subType: 0, gradT: 0.9, groundY: horFloorY }
  );
  // Wrought-iron clevis strap & grooved pulley wheel
  ironBatch.addBox(
    hoistTipX,
    hoistY - 0.08,
    hoistZ,
    0.035,
    0.14,
    0.065,
    0,
    0,
    0,
    PAL.ironDark,
    PAL.ironBurnished,
    { hash: rng(), subType: 0, gradT: 0.9, edgeMask: 0.8, groundY: horFloorY }
  );
  ironBatch.addLatheProfile(
    hoistTipX,
    hoistY - 0.13,
    hoistZ,
    Math.PI * 0.5,
    0,
    0,
    [
      [0.0, -0.016, 0.5],
      [0.078, -0.016, 0.9],
      [0.062, 0.0, 0.3],
      [0.078, 0.016, 0.9],
      [0.0, 0.016, 0.5],
    ],
    12,
    (_u, _v, _wx, _wy, _wz, out) => out.copy(PAL.ironBurnished),
    { hash: rng(), subType: 0, gradT: 0.9, groundY: horFloorY }
  );

  // Animated swaying hemp rope + plump tied burlap grain sack suspended from pulley!
  const hoistPivotGroup = new THREE.Group();
  hoistPivotGroup.name = "Horreum_Hoist_Pivot";
  hoistPivotGroup.position.set(hoistTipX, hoistY - 0.14, hoistZ);
  const hoistSackBatch = new OutbuildingBatch();
  hoistSackBatch.addPoleBetween(
    0,
    0,
    0,
    0,
    -1.08,
    0,
    0.014,
    0.014,
    6,
    PAL.hempRope,
    PAL.burlapHigh,
    { hash: rng(), subType: 0, gradT: 0.7, groundY: 0 }
  );
  addBurlapGrainSack(hoistSackBatch, 0, -1.52, 0, 0.92, 0.05, 0.4, -2.2, rng);
  const hoistSackGeo = hoistSackBatch.build();
  disposables.push(hoistSackGeo);
  const hoistSackMesh = new THREE.Mesh(hoistSackGeo, goodsMat);
  hoistSackMesh.name = "Horreum_Swaying_Hoist_Sack";
  hoistSackMesh.castShadow = true;
  hoistSackMesh.receiveShadow = true;
  hoistPivotGroup.add(hoistSackMesh);
  group.add(hoistPivotGroup);

  // 1H. Plump tied grain sacks, woven baskets & pointed transport amphorae beside the East steps
  // Kept strictly inside x <= maxX + 0.42 (-12.53) so apronX = -12.12 stays completely clear!
  const southSideZ = HORREUM_BOX.minZ + 0.48;
  const southG = sampleGladeField(HORREUM_BOX.maxX + 0.22, southSideZ).height;
  addBurlapGrainSack(
    goodsBatch,
    HORREUM_BOX.maxX + 0.20,
    southG - 0.02,
    southSideZ,
    1.02,
    -0.08,
    0.35,
    southG,
    rng
  );
  addBurlapGrainSack(
    goodsBatch,
    HORREUM_BOX.maxX + 0.24,
    southG - 0.02,
    southSideZ + 0.34,
    0.94,
    0.06,
    1.25,
    southG,
    rng
  );
  addWovenProduceBasket(
    timberBatch,
    goodsBatch,
    HORREUM_BOX.maxX + 0.26,
    southG - 0.01,
    southSideZ - 0.30,
    0.17,
    0.24,
    "wheat",
    southG,
    rng
  );

  const northSideZ = HORREUM_BOX.maxZ - 0.45;
  const northG = sampleGladeField(HORREUM_BOX.maxX + 0.24, northSideZ).height;
  addRomanAmphora(
    terraBatch,
    timberBatch,
    goodsBatch,
    HORREUM_BOX.maxX + 0.23,
    northG,
    northSideZ,
    0.92,
    false,
    true,
    0.04,
    0.5,
    rng
  );
  addRomanAmphora(
    terraBatch,
    timberBatch,
    goodsBatch,
    HORREUM_BOX.maxX + 0.21,
    northG,
    northSideZ - 0.38,
    0.86,
    false,
    true,
    -0.05,
    2.1,
    rng
  );

  // ==========================================================================
  // 2. TURRIS GRANARIA — Cylindrical Roman Grain Silo Tower
  //    (GRAIN_SILO_SPOT: cx=-14.15, cz=-14.35, radius=1.12, apronX=-12.45)
  // ==========================================================================
  const siloCx = GRAIN_SILO_SPOT.cx;
  const siloCz = GRAIN_SILO_SPOT.cz;
  const siloR = 1.07; // outer wall base radius (subtle 4% upward entasis taper -> 1.027m!)
  const siloG = maxGroundInBox(
    siloCx - siloR - 0.2,
    siloCx + siloR + 0.2,
    siloCz - siloR - 0.2,
    siloCz + siloR + 0.2
  );
  const siloWallBaseY = siloG.maxY + 0.14;
  const siloWallH = 3.55;
  const siloEavesY = siloWallBaseY + siloWallH;

  // 2A. Stepped chamfered limestone circular foundation plinth plunging -0.34m below lowest slope!
  const plinthBottomRel = siloG.minY - 0.34 - siloWallBaseY;
  stoneBatch.addLatheProfile(
    siloCx,
    siloWallBaseY,
    siloCz,
    0,
    0,
    0,
    [
      [siloR + 0.18, plinthBottomRel, 0.85],
      [siloR + 0.18, -0.14, 0.92],
      [siloR + 0.09, -0.09, 0.88],
      [siloR + 0.09, 0.0, 0.94],
      [siloR, 0.03, 0.65],
    ],
    24,
    (_u, v, _wx, _wy, _wz, out) => {
      out.copy(PAL.tufaDark).lerp(PAL.limestoneSun, v);
    },
    { hash: rng(), subType: 0, gradT: 0.1, groundY: siloG.maxY }
  );

  // 2B. Cylindrical Campanian tufa tower shaft (4% upward entasis taper!) + 3 Opus Listatum brick belts
  const siloRings: ProfileRing[] = [];
  const nSiloSteps = 22;
  for (let s = 0; s <= nSiloSteps; s++) {
    const v = s / nSiloSteps;
    // Gentle convex entasis curve tapering by 4% at top
    const entasis = 1.0 - 0.04 * Math.pow(v, 1.35);
    const inBrickBelt =
      (v > 0.20 && v < 0.29) ||
      (v > 0.50 && v < 0.59) ||
      (v > 0.78 && v < 0.87);
    const proud = inBrickBelt ? 0.014 : 0.0;
    siloRings.push([siloR * entasis + proud, v * siloWallH, inBrickBelt ? 0.65 : 0.25]);
  }
  stoneBatch.addLatheProfile(
    siloCx,
    siloWallBaseY,
    siloCz,
    0,
    0,
    0,
    siloRings,
    26,
    (_u, v, _wx, wy, _wz, out) => {
      const inBelt =
        (v > 0.20 && v < 0.29) ||
        (v > 0.50 && v < 0.59) ||
        (v > 0.78 && v < 0.87);
      if (inBelt) {
        // 3 courses of Roman fired lateres separated by sandy pozzolana lime mortar!
        const courseBand = Math.abs(((wy * 19.0) % 1 + 1) % 1 - 0.5);
        if (courseBand > 0.36) {
          out.copy(PAL.mortarSand);
        } else {
          out.copy(PAL.brickDeep).lerp(PAL.brickToasted, (Math.sin(wy * 43.0) + 1) * 0.5);
        }
      } else {
        out.copy(PAL.tufaDark).lerp(PAL.tufaWarm, clamp01(0.25 + 0.65 * v));
      }
    },
    { hash: rng(), subType: 2, groundY: siloG.maxY }
  );

  // Corbelled limestone eaves cornice ring at top of cylindrical wall
  const siloTopR = siloR * 0.96;
  stoneBatch.addLatheProfile(
    siloCx,
    siloEavesY - 0.08,
    siloCz,
    0,
    0,
    0,
    [
      [siloTopR, 0.0, 0.5],
      [siloTopR + 0.07, 0.05, 0.92],
      [siloTopR + 0.12, 0.11, 0.95],
      [siloTopR + 0.02, 0.13, 0.4],
    ],
    24,
    (_u, v, _wx, _wy, _wz, out) =>
      out.copy(PAL.limestoneShadow).lerp(PAL.travertineCream, v),
    { hash: rng(), subType: 0, gradT: 0.92, groundY: siloG.maxY }
  );

  // 2C. Bell-Flared Conical Terracotta *Tegulae* Roof (15 overlapping tile rings + 16 radial *imbrices* + pinecone finial!)
  const coneH = 1.62;
  const coneBaseR = siloTopR + 0.26; // generous cozy overhanging eaves!
  const coneRadiusAt = (v: number): number =>
    coneBaseR * Math.pow(Math.max(0, 1 - v), 0.84) +
    0.055 * Math.pow(1 - v, 2.8);

  // Dark oak under-cone backing so zero sky sparkles peek between curved tiles
  const coneUnderProfile: ProfileRing[] = [];
  for (let k = 0; k <= 8; k++) {
    const v = k / 8;
    coneUnderProfile.push([Math.max(0.01, coneRadiusAt(v) - 0.03), v * coneH, 0.3]);
  }
  timberBatch.addLatheProfile(
    siloCx,
    siloEavesY + 0.02,
    siloCz,
    0,
    0,
    0,
    coneUnderProfile,
    20,
    (_u, _v, _wx, _wy, _wz, out) => out.copy(PAL.oakDark),
    { hash: rng(), subType: 0, gradT: 0.88, groundY: siloG.maxY }
  );

  // 15 individual overlapping scalloped 6-swatch terracotta tile rings!
  const nTileRings = 15;
  for (let ring = 0; ring < nTileRings; ring++) {
    const v0 = ring / nTileRings;
    const v1 = Math.min(1.0, (ring + 1.18) / nTileRings);
    const r0 = coneRadiusAt(v0) + 0.014;
    const r1 = Math.max(0.03, coneRadiusAt(v1));
    const y0 = siloEavesY + 0.03 + v0 * coneH;
    const y1 = siloEavesY + 0.03 + v1 * coneH + 0.008;
    const segsInRing = Math.max(8, Math.round(22 - ring * 0.85));

    for (let s = 0; s < segsInRing; s++) {
      const aMid = ((s + (ring % 2) * 0.5) / segsInRing) * Math.PI * 2;
      const rMid = 0.5 * (r0 + r1);
      const yMid = 0.5 * (y0 + y1);
      const slopeLen = Math.hypot(r0 - r1, y1 - y0);
      const slopeTilt = Math.atan2(y1 - y0, r0 - r1);
      const chordW = ((Math.PI * 2 * rMid) / segsInRing) * 0.96;

      // Facing outward at angle aMid: yaw so local +Z points radially outward!
      const yawOut = Math.atan2(Math.sin(aMid), Math.cos(aMid));
      const sw = pickKilnTileColors(rng);

      terraBatch.addChamferedBlock(
        siloCx + Math.sin(yawOut) * rMid,
        yMid,
        siloCz + Math.cos(yawOut) * rMid,
        chordW,
        0.026,
        slopeLen,
        yawOut,
        -slopeTilt + (rng() - 0.5) * 0.025,
        (rng() - 0.5) * 0.02,
        0.006,
        sw.cLow,
        sw.cHigh,
        { hash: sw.hash, subType: 0, gradT: v0, edgeMask: 0.45, groundY: siloG.maxY }
      );
    }
  }

  // 16 Radial courses of plump stepped overlapping *imbrices* sweeping up the bell-flared cone!
  const coneImbrexRows = 7;
  for (let rib = 0; rib < 16; rib++) {
    const ang = (rib / 16) * Math.PI * 2;
    const ca = Math.cos(ang);
    const sa = Math.sin(ang);
    for (let ir = 0; ir < coneImbrexRows; ir++) {
      const vA = (ir / coneImbrexRows) * 0.94;
      const vB = Math.min(0.95, ((ir + 1.08) / coneImbrexRows) * 0.94);
      const rA = coneRadiusAt(vA) + 0.026;
      const rB = coneRadiusAt(vB) + 0.024;
      const yA = siloEavesY + 0.042 + vA * coneH;
      const yB = siloEavesY + 0.042 + vB * coneH;
      const taperScale = 0.92 * (1 - vA * 0.38);
      const sw = pickKilnTileColors(rng);
      addSteppedImbrex(
        terraBatch,
        siloCx + ca * rA,
        yA,
        siloCz + sa * rA,
        siloCx + ca * rB,
        yB,
        siloCz + sa * rB,
        taperScale,
        sw.cLow,
        sw.cHigh,
        { hash: sw.hash, subType: 0, gradT: vA, edgeMask: 0.66, groundY: siloG.maxY }
      );
    }
  }

  // Turned terracotta pinecone/ball finial crowning the conical apex!
  const finialSw = pickKilnTileColors(rng);
  terraBatch.addLatheProfile(
    siloCx,
    siloEavesY + coneH - 0.02,
    siloCz,
    0,
    0,
    0,
    [
      [0.11, 0.0, 0.85],
      [0.06, 0.07, 0.5],
      [0.10, 0.16, 0.3],
      [0.085, 0.25, 0.35],
      [0.035, 0.33, 0.6],
      [0.0, 0.37, 0.9],
    ],
    14,
    (_u, v, _wx, _wy, _wz, out) =>
      out.copy(finialSw.cLow).lerp(finialSw.cHigh, v),
    { hash: finialSw.hash, subType: 0, gradT: 0.98, groundY: siloG.maxY }
  );

  // 2D. Upper Timber Loading Hatch with Miniature Gable Hood & Iron Strap Hinges (South-East upper wall)
  const hatchAng = -0.34; // faces East-South-East (+X, -Z) cleanly visible from Diorama & Crops!
  const hatchYaw = Math.atan2(Math.cos(hatchAng), Math.sin(hatchAng));
  const hatchR = siloR * 0.975;
  const hatchX = siloCx + Math.cos(hatchAng) * hatchR;
  const hatchZ = siloCz + Math.sin(hatchAng) * hatchR;
  const hatchY = siloWallBaseY + 2.48;
  const outDx = Math.cos(hatchAng);
  const outDz = Math.sin(hatchAng);

  stoneBatch.addChamferedBlock(
    hatchX + outDx * 0.03,
    hatchY,
    hatchZ + outDz * 0.03,
    0.58,
    0.72,
    0.14,
    hatchYaw,
    0,
    0,
    0.015,
    PAL.limestoneShadow,
    PAL.limestoneSun,
    { hash: rng(), subType: 0, gradT: 0.72, groundY: siloG.maxY }
  );
  timberBatch.addChamferedBlock(
    hatchX + outDx * 0.08,
    hatchY,
    hatchZ + outDz * 0.08,
    0.42,
    0.56,
    0.055,
    hatchYaw,
    0,
    0,
    0.008,
    PAL.oakDark,
    PAL.oakLight,
    { hash: rng(), subType: 0, gradT: 0.72, groundY: siloG.maxY }
  );
  for (const hyOff of [-0.17, 0.17]) {
    ironBatch.addBox(
      hatchX + outDx * 0.112,
      hatchY + hyOff,
      hatchZ + outDz * 0.112,
      0.34,
      0.038,
      0.015,
      hatchYaw,
      0,
      0,
      PAL.ironDark,
      PAL.ironBurnished,
      { hash: rng(), subType: 0, gradT: 0.72, edgeMask: 0.85, groundY: siloG.maxY }
    );
  }
  // Small projecting gable hood with multi-swatch terracotta tiles & ridge imbrex over loading hatch
  for (const sideS of [-1, 1]) {
    const perpX = -outDz * sideS;
    const perpZ = outDx * sideS;
    for (let hc = 0; hc < 2; hc++) {
      const dOut = 0.09 + hc * 0.17;
      const hSw = pickKilnTileColors(rng);
      terraBatch.addChamferedBlock(
        hatchX + outDx * dOut + perpX * 0.17,
        hatchY + 0.44 - Math.abs(sideS) * 0.01,
        hatchZ + outDz * dOut + perpZ * 0.17,
        0.38,
        0.030,
        0.20,
        hatchYaw,
        0,
        -sideS * 0.48,
        0.006,
        hSw.cLow,
        hSw.cHigh,
        { hash: hSw.hash, subType: 0, gradT: 0.84, groundY: siloG.maxY }
      );
    }
  }
  {
    const hoodRidgeSw = pickKilnTileColors(rng);
    addSteppedImbrex(
      terraBatch,
      hatchX + outDx * 0.02,
      hatchY + 0.53,
      hatchZ + outDz * 0.02,
      hatchX + outDx * 0.36,
      hatchY + 0.52,
      hatchZ + outDz * 0.36,
      0.9,
      hoodRidgeSw.cLow,
      hoodRidgeSw.cHigh,
      { hash: hoodRidgeSw.hash, subType: 0, gradT: 0.9, edgeMask: 0.68, groundY: siloG.maxY }
    );
  }

  // 2E. Angled Pegged Ash-Wood Inspection Ladder leaning on North-East curve (+X, +Z)
  const ladAng = 0.78; // North-East (+X, +Z), well clear of East apron!
  const ladOutX = Math.cos(ladAng);
  const ladOutZ = Math.sin(ladAng);
  const ladTanX = -ladOutZ;
  const ladTanZ = ladOutX;
  const ladBaseR = siloR + 0.21; // 1.28m < 1.34m blocked radius!
  const ladTopR = siloR * 0.97 + 0.04;
  const ladGroundY = sampleGladeField(
    siloCx + ladOutX * ladBaseR,
    siloCz + ladOutZ * ladBaseR
  ).height;
  const ladTopY = siloWallBaseY + 2.85;

  for (const railSide of [-0.17, 0.17]) {
    timberBatch.addPoleBetween(
      siloCx + ladOutX * ladBaseR + ladTanX * railSide,
      ladGroundY - 0.04,
      siloCz + ladOutZ * ladBaseR + ladTanZ * railSide,
      siloCx + ladOutX * ladTopR + ladTanX * railSide,
      ladTopY,
      siloCz + ladOutZ * ladTopR + ladTanZ * railSide,
      0.026,
      0.022,
      6,
      PAL.oakMid,
      PAL.ashWood,
      { hash: rng(), subType: 0, gradT: 0.5, groundY: ladGroundY }
    );
  }
  const rungCount = 9;
  for (let r = 1; r <= rungCount; r++) {
    const f = r / (rungCount + 0.6);
    const rr = THREE.MathUtils.lerp(ladBaseR, ladTopR, f);
    const ry = THREE.MathUtils.lerp(ladGroundY + 0.05, ladTopY, f);
    const rcx = siloCx + ladOutX * rr;
    const rcz = siloCz + ladOutZ * rr;
    timberBatch.addPoleBetween(
      rcx - ladTanX * 0.18,
      ry,
      rcz - ladTanZ * 0.18,
      rcx + ladTanX * 0.18,
      ry,
      rcz + ladTanZ * 0.18,
      0.015,
      0.015,
      5,
      PAL.ashWood,
      PAL.ashWood,
      { hash: rng(), subType: 0, gradT: f, groundY: ladGroundY }
    );
  }

  // 2F. East (+X) Grain-Discharge Chute, Iron Slide-Gate, Bronze-Hooped *Modius* Tub, *Rutellum* & Wax Tablet!
  // Facing apronX = -12.45, apronZ = -14.35; tucked within x <= -12.82 (inside 1.34m blocked circle!)
  const chuteG = sampleGladeField(siloCx + 1.18, siloCz).height;
  // Stone plinth slab for the modius measuring tub
  const modiusSlabTopY = chuteG + 0.08;
  stoneBatch.addChamferedBlock(
    siloCx + 1.15,
    chuteG - 0.09,
    siloCz,
    0.46,
    0.34,
    0.66,
    0,
    0,
    0,
    0.018,
    PAL.tufaDark,
    PAL.limestoneSun,
    { hash: rng(), subType: 0, gradT: 0.12, groundY: chuteG }
  );

  // Projecting oak grain-discharge chute + iron slide-gate (*cataracta*)
  const chuteY = modiusSlabTopY + 0.56;
  timberBatch.addChamferedBlock(
    siloCx + siloR + 0.08,
    chuteY,
    siloCz,
    0.26,
    0.13,
    0.20,
    0,
    0,
    -0.36,
    0.01,
    PAL.oakDark,
    PAL.oakLight,
    { hash: rng(), subType: 0, gradT: 0.3, groundY: chuteG }
  );
  ironBatch.addBox(
    siloCx + siloR + 0.04,
    chuteY + 0.09,
    siloCz,
    0.022,
    0.24,
    0.22,
    0,
    0,
    0,
    PAL.ironDark,
    PAL.ironBurnished,
    { hash: rng(), subType: 0, gradT: 0.35, edgeMask: 0.85, groundY: chuteG }
  );

  // Bronze-hooped Roman *modius* grain-measuring tub + golden emmer wheat cascade & conical heap!
  const modX = siloCx + 1.20;
  const modZ = siloCz;
  timberBatch.addLatheProfile(
    modX,
    modiusSlabTopY,
    modZ,
    0,
    0,
    0,
    [
      [0.0, 0.0, 0.5],
      [0.155, 0.0, 0.85],
      [0.145, 0.25, 0.85],
      [0.125, 0.25, 0.6],
      [0.125, 0.18, 0.3],
    ],
    14,
    (_u, v, _wx, _wy, _wz, out) => out.copy(PAL.oakMid).lerp(PAL.oakLight, v),
    { hash: rng(), subType: 0, gradT: 0.22, groundY: chuteG }
  );
  // 3 cast bronze reinforcing hoops around the *modius*
  for (const bh of [0.035, 0.125, 0.225]) {
    ironBatch.addLatheProfile(
      modX,
      modiusSlabTopY + bh,
      modZ,
      0,
      0,
      0,
      [
        [0.148, 0.0, 0.9],
        [0.158, 0.012, 0.95],
        [0.148, 0.024, 0.9],
      ],
      14,
      (_u, _v, _wx, _wy, _wz, out) => out.copy(PAL.bronzeGold),
      { hash: rng(), subType: 1, gradT: 0.25, groundY: chuteG }
    );
  }
  // Golden emmer wheat pouring stream + brimming conical heap inside *modius*
  goodsBatch.addPoleBetween(
    siloCx + siloR + 0.17,
    chuteY - 0.05,
    modZ,
    modX,
    modiusSlabTopY + 0.24,
    modZ,
    0.022,
    0.036,
    7,
    PAL.wheatBright,
    PAL.wheatGold,
    { hash: rng(), subType: 1, gradT: 0.35, groundY: chuteG }
  );
  goodsBatch.addSpheroid(
    modX,
    modiusSlabTopY + 0.23,
    modZ,
    0.132,
    0.075,
    0.132,
    0,
    PAL.wheatGold,
    PAL.wheatBright,
    { hash: rng(), subType: 1, gradT: 0.3, groundY: chuteG }
  );

  // Wooden *rutellum* strike-rod resting across rim + wax tally tablet (*tabula cerata*) on plinth!
  timberBatch.addPoleBetween(
    modX - 0.08,
    modiusSlabTopY + 0.27,
    modZ - 0.16,
    modX + 0.09,
    modiusSlabTopY + 0.28,
    modZ + 0.18,
    0.014,
    0.014,
    6,
    PAL.boxwoodGold,
    PAL.ashWood,
    { hash: rng(), subType: 0, gradT: 0.3, groundY: chuteG }
  );
  timberBatch.addChamferedBlock(
    siloCx + 1.16,
    modiusSlabTopY + 0.018,
    siloCz + 0.23,
    0.15,
    0.026,
    0.19,
    0.28,
    0,
    0,
    0.005,
    PAL.boxwoodGold,
    PAL.ashWood,
    { hash: rng(), subType: 0, gradT: 0.2, groundY: chuteG }
  );
  goodsBatch.addBox(
    siloCx + 1.16,
    modiusSlabTopY + 0.032,
    siloCz + 0.23,
    0.115,
    0.006,
    0.155,
    0.28,
    0,
    0,
    PAL.charcoalBlack,
    PAL.charcoalBlack,
    { hash: rng(), subType: 0, gradT: 0.2, groundY: chuteG }
  );

  // ==========================================================================
  // 3. TORCULARIUM & TRAPETUM — Open-Timbered Roman Olive-Oil Press Pavilion
  //    (TORCULARIUM_BOX: cx=-10.40, cz=-2.45, minX=-11.95..maxX=-8.85, minZ=-3.55..maxZ=-1.35)
  // ==========================================================================
  const torcG = maxGroundInBox(
    TORCULARIUM_BOX.minX,
    TORCULARIUM_BOX.maxX,
    TORCULARIUM_BOX.minZ - 0.55,
    TORCULARIUM_BOX.maxZ
  );
  const torcFloorY = torcG.maxY + 0.048;

  // 3A. Named `Torcularium_Flagstone_Pad` extending South to cover trapetumApronZ & prelumApronZ (-3.95)!
  const torculariumPadMesh = createNamedFlagstonePadMesh(
    "Torcularium_Flagstone_Pad",
    stoneMat,
    TORCULARIUM_BOX.minX - 0.12,
    TORCULARIUM_BOX.maxX + 0.12,
    TORCULARIUM_BOX.minZ - 0.62, // extends to z = -4.17, covering z = -3.95 aprons cleanly!
    TORCULARIUM_BOX.maxZ + 0.08,
    TORCULARIUM_BOX.minX + 0.04,
    TORCULARIUM_BOX.maxX - 0.04,
    TORCULARIUM_BOX.minZ + 0.04,
    TORCULARIUM_BOX.maxZ - 0.04,
    torcFloorY,
    0.28,
    false,
    rng
  );
  disposables.push(torculariumPadMesh.geometry);
  group.add(torculariumPadMesh);

  // 3B. 4 Coursed Multi-Rock Ashlar Piers (7 courses, sy=0.25..0.31m, sx/sz=0.30..0.33m, bevel=0.024m)
  //     + Splayed Carved Oak *Pulvini* Bolsters & Mortised Diagonal Knee-Braces + Dwarf Walls!
  const torcEavesY = torcFloorY + 2.16;
  const torcRidgeRise = 0.78;
  const torcPierXs = [TORCULARIUM_BOX.minX + 0.16, TORCULARIUM_BOX.maxX - 0.16];
  const torcPierZs = [TORCULARIUM_BOX.minZ + 0.16, TORCULARIUM_BOX.maxZ - 0.16];
  const torcPlateBottomY = torcEavesY - 0.01;

  for (let ix = 0; ix < torcPierXs.length; ix++) {
    const px = torcPierXs[ix];
    const inwardX = ix === 0 ? 1 : -1;
    for (let iz = 0; iz < torcPierZs.length; iz++) {
      const pz = torcPierZs[iz];
      const inwardZ = iz === 0 ? 1 : -1;
      // Stepped wider plinth shoe
      stoneBatch.addChamferedBlock(
        px,
        torcFloorY + 0.08,
        pz,
        0.38,
        0.16,
        0.38,
        0,
        0,
        0,
        0.022,
        PAL.tufaDark,
        PAL.limestoneShadow,
        { hash: rng(), subType: 2, gradT: 0.08, groundY: torcFloorY }
      );
      // 7 stacked chunky chamfered multi-rock ashlar courses (sy ~ 0.25..0.30m, sx/sz = 0.31..0.33m, bevel = 0.024m)
      const pierShaftBaseY = torcFloorY + 0.16;
      const pierCapBottomY = torcPlateBottomY - 0.19;
      addCoursedAshlarPier(
        stoneBatch,
        px,
        pierShaftBaseY,
        pz,
        pierCapBottomY - pierShaftBaseY,
        7,
        0.315,
        0.315,
        0.024,
        torcFloorY,
        rng,
        (ix * 2 + iz) % 4
      );
      // Moulded travertine impost cap beneath the oak pulvinus bolster
      stoneBatch.addChamferedBlock(
        px,
        pierCapBottomY + 0.04,
        pz,
        0.36,
        0.08,
        0.36,
        0,
        0,
        0,
        0.018,
        PAL.limestoneShadow,
        PAL.travertineCream,
        { hash: rng(), subType: 3, gradT: 0.9, groundY: torcFloorY }
      );
      // Splayed carved oak *pulvinus* bolster corbel + mortised diagonal oak knee-braces!
      addOakPulvinusAndBraces(
        timberBatch,
        px,
        torcPlateBottomY,
        pz,
        true,
        inwardX,
        inwardZ,
        torcFloorY,
        rng
      );
    }
  }

  // Rear North (+Z) low stone & limewash dwarf wall + West (-X) anchor dwarf wall with coursed stone coping!
  const rearWallH = 1.02;
  const northSpanX = TORCULARIUM_BOX.maxX - TORCULARIUM_BOX.minX - 0.36;
  stoneBatch.addChamferedBlock(
    TORCULARIUM_BOX.cx,
    torcFloorY + (rearWallH - 0.08) * 0.5,
    TORCULARIUM_BOX.maxZ - 0.14,
    northSpanX,
    rearWallH - 0.08,
    0.20,
    0,
    0,
    0,
    0.018,
    PAL.tufaDark,
    PAL.tufaWarm,
    { hash: rng(), subType: 2, gradT: 0.32, groundY: torcFloorY }
  );
  plasterBatch.addChamferedBlock(
    TORCULARIUM_BOX.cx,
    torcFloorY + rearWallH * 0.48,
    TORCULARIUM_BOX.maxZ - 0.14,
    northSpanX - 0.22,
    rearWallH * 0.70,
    0.22,
    0,
    0,
    0,
    0.012,
    PAL.plasterCreamLow,
    PAL.plasterCreamHigh,
    { hash: rng(), subType: 0, gradT: 0.35, groundY: torcFloorY }
  );
  // Individual chiseled multi-stone coping slabs crowning the North dwarf wall
  const northCopingCount = 7;
  for (let nc = 0; nc < northCopingCount; nc++) {
    const sub = (nc % 4) as 0 | 1 | 2 | 3;
    const { cBot, cTop } = pickQuarryStoneColors(sub, rng);
    const cw = northSpanX / northCopingCount;
    stoneBatch.addChamferedBlock(
      TORCULARIUM_BOX.cx - northSpanX * 0.5 + (nc + 0.5) * cw,
      torcFloorY + rearWallH - 0.035,
      TORCULARIUM_BOX.maxZ - 0.14,
      cw * 0.96,
      0.085,
      0.25,
      (rng() - 0.5) * 0.02,
      0,
      0,
      0.016,
      cBot,
      cTop,
      { hash: rng(), subType: sub, gradT: 0.42, groundY: torcFloorY }
    );
  }

  const westSpanZ = TORCULARIUM_BOX.maxZ - TORCULARIUM_BOX.minZ - 0.36;
  stoneBatch.addChamferedBlock(
    TORCULARIUM_BOX.minX + 0.14,
    torcFloorY + 0.44,
    TORCULARIUM_BOX.cz,
    0.20,
    0.88,
    westSpanZ,
    0,
    0,
    0,
    0.018,
    PAL.tufaDark,
    PAL.tufaWarm,
    { hash: rng(), subType: 2, gradT: 0.3, groundY: torcFloorY }
  );
  for (let wc = 0; wc < 5; wc++) {
    const sub = ((wc + 1) % 4) as 0 | 1 | 2 | 3;
    const { cBot, cTop } = pickQuarryStoneColors(sub, rng);
    const cd = westSpanZ / 5;
    stoneBatch.addChamferedBlock(
      TORCULARIUM_BOX.minX + 0.14,
      torcFloorY + 0.92,
      TORCULARIUM_BOX.cz - westSpanZ * 0.5 + (wc + 0.5) * cd,
      0.25,
      0.085,
      cd * 0.96,
      (rng() - 0.5) * 0.02,
      0,
      0,
      0.016,
      cBot,
      cTop,
      { hash: rng(), subType: sub, gradT: 0.4, groundY: torcFloorY }
    );
  }

  // Longitudinal wall-plates & 3 Open Heavy Oak King-Post Roof Trusses!
  for (const pz of torcPierZs) {
    timberBatch.addChamferedBlock(
      TORCULARIUM_BOX.cx,
      torcEavesY + 0.05,
      pz,
      TORCULARIUM_BOX.maxX - TORCULARIUM_BOX.minX + 0.24,
      0.12,
      0.14,
      0,
      0,
      0,
      0.014,
      PAL.oakDark,
      PAL.oakLight,
      { hash: rng(), subType: 0, gradT: 0.85, groundY: torcFloorY }
    );
  }
  for (const tx of [TORCULARIUM_BOX.minX + 0.16, TORCULARIUM_BOX.cx, TORCULARIUM_BOX.maxX - 0.16]) {
    // Tie beam across Z
    timberBatch.addChamferedBlock(
      tx,
      torcEavesY + 0.05,
      TORCULARIUM_BOX.cz,
      0.12,
      0.13,
      TORCULARIUM_BOX.maxZ - TORCULARIUM_BOX.minZ - 0.06,
      0,
      0,
      0,
      0.014,
      PAL.oakDark,
      PAL.oakMid,
      { hash: rng(), subType: 0, gradT: 0.86, groundY: torcFloorY }
    );
    // Vertical king-post + diagonal struts
    timberBatch.addChamferedBlock(
      tx,
      torcEavesY + torcRidgeRise * 0.5,
      TORCULARIUM_BOX.cz,
      0.10,
      torcRidgeRise - 0.06,
      0.10,
      0,
      0,
      0,
      0.012,
      PAL.oakDark,
      PAL.oakLight,
      { hash: rng(), subType: 0, gradT: 0.92, groundY: torcFloorY }
    );
    for (const sz of [-1, 1]) {
      timberBatch.addPoleBetween(
        tx,
        torcEavesY + 0.10,
        TORCULARIUM_BOX.cz + sz * 0.06,
        tx,
        torcEavesY + torcRidgeRise * 0.52,
        TORCULARIUM_BOX.cz + sz * 0.52,
        0.042,
        0.038,
        5,
        PAL.oakDark,
        PAL.oakMid,
        { hash: rng(), subType: 0, gradT: 0.9, groundY: torcFloorY }
      );
    }
  }

  addEastWestSaggingGableRoof(
    terraBatch,
    timberBatch,
    TORCULARIUM_BOX.minX,
    TORCULARIUM_BOX.maxX,
    TORCULARIUM_BOX.cz,
    (TORCULARIUM_BOX.maxZ - TORCULARIUM_BOX.minZ) * 0.5,
    torcEavesY + 0.08,
    torcRidgeRise,
    0.20,
    0.22,
    0.076,
    torcFloorY,
    rng,
    0.052
  );

  // 3C. EAST BAY — Animated Rotary *Trapetum* Olive Mill (x = -9.45, z = -2.38)
  const trapX = -9.45;
  const trapZ = -2.38;
  // Sculpted porous Vesuvian basalt cylindrical *mortarium* basin (r = 0.48m) with hollowed annular trough & central *miliarium* column!
  stoneBatch.addLatheProfile(
    trapX,
    torcFloorY,
    trapZ,
    0,
    0,
    0,
    [
      [0.0, 0.0, 0.4],
      [0.50, 0.0, 0.85],
      [0.48, 0.52, 0.88],
      [0.39, 0.54, 0.92],
      [0.37, 0.30, 0.4],
      [0.16, 0.28, 0.4],
      [0.135, 0.62, 0.85],
      [0.0, 0.63, 0.5],
    ],
    22,
    (_u, v, _wx, _wy, _wz, out) =>
      out.copy(PAL.basaltDark).lerp(PAL.basaltDust, v * 0.8),
    { hash: rng(), subType: 4, gradT: 0.28, groundY: torcFloorY }
  );
  // Central wrought-iron pivot spindle (*columella*)
  ironBatch.addPoleBetween(
    trapX,
    torcFloorY + 0.60,
    trapZ,
    trapX,
    torcFloorY + 0.77,
    trapZ,
    0.026,
    0.022,
    8,
    PAL.ironDark,
    PAL.ironBurnished,
    { hash: rng(), subType: 0, gradT: 0.4, groundY: torcFloorY }
  );
  // Glossy dark-purple & ripe-green olives heaped inside the *mortarium* channel!
  for (let k = 0; k < 18; k++) {
    const a = (k / 18) * Math.PI * 2 + rng() * 0.25;
    const rr = 0.23 + rng() * 0.10;
    goodsBatch.addSpheroid(
      trapX + Math.cos(a) * rr,
      torcFloorY + 0.31,
      trapZ + Math.sin(a) * rr,
      0.068,
      0.036,
      0.058,
      a,
      PAL.olivePurple,
      k % 3 === 0 ? PAL.oliveRipe : PAL.olivePurple,
      { hash: rng(), subType: 2, gradT: 0.3, groundY: torcFloorY }
    );
  }

  // Animated *Trapetum* Rotor Group: horizontal oak *cupa* axle + twin rolling convex lava *orbes*!
  const trapetumRotorGroup = new THREE.Group();
  trapetumRotorGroup.name = "Trapetum_Rotor_Group";
  trapetumRotorGroup.position.set(trapX, torcFloorY + 0.56, trapZ);

  const cupaBatch = new OutbuildingBatch();
  // Squared oak *cupa* axle + tapered push-handles + iron central collar
  cupaBatch.addChamferedBlock(
    0,
    0.045,
    0,
    0.72,
    0.085,
    0.085,
    0,
    0,
    0,
    0.01,
    PAL.oakDark,
    PAL.oakLight,
    { hash: rng(), subType: 0, gradT: 0.4, groundY: -0.56 }
  );
  cupaBatch.addPoleBetween(
    -0.64,
    0.045,
    0,
    0.64,
    0.045,
    0,
    0.028,
    0.028,
    6,
    PAL.oakMid,
    PAL.ashWood,
    { hash: rng(), subType: 0, gradT: 0.4, groundY: -0.56 }
  );
  cupaBatch.addChamferedBlock(
    0,
    0.048,
    0,
    0.14,
    0.105,
    0.13,
    0,
    0,
    0,
    0.008,
    PAL.ironDark,
    PAL.ironBurnished,
    { hash: rng(), subType: 0, gradT: 0.45, groundY: -0.56 }
  );
  const cupaGeo = cupaBatch.build();
  disposables.push(cupaGeo);
  const cupaMesh = new THREE.Mesh(cupaGeo, timberMat);
  cupaMesh.name = "Trapetum_Cupa_Beam";
  cupaMesh.castShadow = true;
  cupaMesh.receiveShadow = true;
  trapetumRotorGroup.add(cupaMesh);

  // Twin vertical convex hemispherical Vesuvian lava *orbes* crushing stones (rolling on their X axle!)
  const orbisMeshes: THREE.Mesh[] = [];
  for (const sideS of [-1, 1]) {
    const orbisBatch = new OutbuildingBatch();
    // Lathe around X (pitch=0, roll = sideS * PI/2 so flat face is inward toward center, convex dome outward!)
    orbisBatch.addLatheProfile(
      0,
      0,
      0,
      0,
      0,
      -sideS * Math.PI * 0.5,
      [
        [0.04, 0.0, 0.6],
        [0.235, 0.0, 0.9],
        [0.228, 0.045, 0.35],
        [0.195, 0.095, 0.25],
        [0.135, 0.130, 0.35],
        [0.045, 0.142, 0.7],
        [0.0, 0.142, 0.5],
      ],
      16,
      (_u, v, _wx, _wy, _wz, out) =>
        out.copy(PAL.basaltDark).lerp(PAL.basaltDust, v * 0.85),
      { hash: rng(), subType: 4, gradT: 0.35, groundY: -0.56 }
    );
    const orbisGeo = orbisBatch.build();
    disposables.push(orbisGeo);
    const orbisMesh = new THREE.Mesh(orbisGeo, stoneMat);
    orbisMesh.name = sideS < 0 ? "Trapetum_Orbis_West" : "Trapetum_Orbis_East";
    orbisMesh.position.set(sideS * 0.20, 0.045, 0);
    orbisMesh.castShadow = true;
    orbisMesh.receiveShadow = true;
    trapetumRotorGroup.add(orbisMesh);
    orbisMeshes.push(orbisMesh);
  }
  group.add(trapetumRotorGroup);

  // 3D. CENTER/WEST BAY — Great *Prelum* Lever-and-Screw Olive Press (x in [-11.74, -10.02], z = -2.45)
  const pressZ = -2.45;
  const arborX = -11.68;
  const araX = -11.02;
  const screwX = -10.06;

  // Twin slotted oak & stone *arbores* anchor uprights at West end!
  stoneBatch.addChamferedBlock(
    arborX,
    torcFloorY + 0.12,
    pressZ,
    0.34,
    0.24,
    0.66,
    0,
    0,
    0,
    0.02,
    PAL.tufaDark,
    PAL.limestoneSun,
    { hash: rng(), subType: 0, gradT: 0.12, groundY: torcFloorY }
  );
  for (const sz of [-0.21, 0.21]) {
    timberBatch.addChamferedBlock(
      arborX,
      torcFloorY + 1.02,
      pressZ + sz,
      0.18,
      1.66,
      0.15,
      0,
      0,
      0,
      0.015,
      PAL.oakDark,
      PAL.oakMid,
      { hash: rng(), subType: 0, gradT: 0.55, groundY: torcFloorY }
    );
  }
  // Top cross-cap & iron fulcrum pin (*fibula*)
  timberBatch.addChamferedBlock(
    arborX,
    torcFloorY + 1.82,
    pressZ,
    0.22,
    0.12,
    0.62,
    0,
    0,
    0,
    0.014,
    PAL.oakDark,
    PAL.oakLight,
    { hash: rng(), subType: 0, gradT: 0.82, groundY: torcFloorY }
  );
  ironBatch.addPoleBetween(
    arborX,
    torcFloorY + 1.24,
    pressZ - 0.32,
    arborX,
    torcFloorY + 1.24,
    pressZ + 0.32,
    0.026,
    0.026,
    8,
    PAL.ironDark,
    PAL.ironBurnished,
    { hash: rng(), subType: 0, gradT: 0.65, groundY: torcFloorY }
  );

  // Circular channelled limestone *ara* press-bed (r = 0.42m) + South-East pouring spout!
  const araTopY = torcFloorY + 0.42;
  stoneBatch.addLatheProfile(
    araX,
    torcFloorY,
    pressZ,
    0,
    0,
    0,
    [
      [0.44, 0.0, 0.85],
      [0.42, 0.42, 0.90],
      [0.37, 0.42, 0.88],
      [0.36, 0.385, 0.4], // carved circular *canalis* oil groove!
      [0.30, 0.385, 0.4],
      [0.29, 0.425, 0.85],
      [0.0, 0.425, 0.3],
    ],
    20,
    (_u, v, _wx, _wy, _wz, out) =>
      out.copy(PAL.limestoneShadow).lerp(PAL.limestoneSun, v),
    { hash: rng(), subType: 0, gradT: 0.25, groundY: torcFloorY }
  );
  // Gleaming golden-green olive oil filling the circular *ara* groove!
  for (let s = 0; s < 18; s++) {
    const a0 = (s / 18) * Math.PI * 2;
    const a1 = ((s + 1) / 18) * Math.PI * 2;
    const yOil = torcFloorY + 0.405;
    const cWhite = new THREE.Color("#ffffff");
    const i0 = liquidBatch.pushVertex(
      araX + Math.cos(a0) * 0.30,
      yOil,
      pressZ + Math.sin(a0) * 0.30,
      0,
      1,
      0,
      cWhite,
      0.0,
      0.9,
      0.5,
      0,
      0.5,
      0.5,
      torcFloorY
    );
    const i1 = liquidBatch.pushVertex(
      araX + Math.cos(a0) * 0.365,
      yOil,
      pressZ + Math.sin(a0) * 0.365,
      0,
      1,
      0,
      cWhite,
      0.0,
      0.9,
      0.5,
      0,
      0.5,
      0.5,
      torcFloorY
    );
    const i2 = liquidBatch.pushVertex(
      araX + Math.cos(a1) * 0.365,
      yOil,
      pressZ + Math.sin(a1) * 0.365,
      0,
      1,
      0,
      cWhite,
      0.0,
      0.9,
      0.5,
      0,
      0.5,
      0.5,
      torcFloorY
    );
    const i3 = liquidBatch.pushVertex(
      araX + Math.cos(a1) * 0.30,
      yOil,
      pressZ + Math.sin(a1) * 0.30,
      0,
      1,
      0,
      cWhite,
      0.0,
      0.9,
      0.5,
      0,
      0.5,
      0.5,
      torcFloorY
    );
    liquidBatch.pushIndex3(i0, i2, i1);
    liquidBatch.pushIndex3(i0, i3, i2);
  }

  // 4 Stacked woven esparto-grass *fisci* press-baskets oozing golden-green oil + oak *orbis* platen!
  const fisciCount = 4;
  for (let f = 0; f < fisciCount; f++) {
    const fy = araTopY + f * 0.13;
    const bulge = 0.29 - f * 0.006;
    goodsBatch.addLatheProfile(
      araX,
      fy,
      pressZ,
      0,
      f * 0.7,
      0,
      [
        [bulge * 0.88, 0.0, 0.7],
        [bulge, 0.065, 0.35],
        [bulge * 0.88, 0.13, 0.7],
      ],
      16,
      (_u, v, _wx, _wy, _wz, out) => {
        out.copy(PAL.wickerDark).lerp(PAL.burlapHigh, Math.sin(v * Math.PI));
      },
      { hash: rng(), subType: 2, gradT: 0.45, groundY: torcFloorY }
    );
  }
  // Golden-green olive oil rivulets oozing down the side of the *fisci* stack
  for (let rv = 0; rv < 5; rv++) {
    const a = -1.3 + rv * 0.42;
    goodsBatch.addPoleBetween(
      araX + Math.cos(a) * 0.285,
      araTopY + 0.03,
      pressZ + Math.sin(a) * 0.285,
      araX + Math.cos(a) * 0.275,
      araTopY + 0.44,
      pressZ + Math.sin(a) * 0.275,
      0.012,
      0.008,
      5,
      new THREE.Color("#9aa022"),
      new THREE.Color("#c8be38"),
      { hash: rng(), subType: 1, gradT: 0.4, groundY: torcFloorY }
    );
  }
  // Thick oak pressing lid (*orbis olearius*) + thrust block under the *prelum* beam
  const platenTopY = araTopY + fisciCount * 0.13 + 0.07;
  timberBatch.addLatheProfile(
    araX,
    araTopY + fisciCount * 0.13,
    pressZ,
    0,
    0,
    0,
    [
      [0.28, 0.0, 0.8],
      [0.28, 0.07, 0.85],
      [0.0, 0.07, 0.4],
    ],
    16,
    (_u, _v, _wx, _wy, _wz, out) => out.copy(PAL.oakMid),
    { hash: rng(), subType: 0, gradT: 0.52, groundY: torcFloorY }
  );
  timberBatch.addChamferedBlock(
    araX,
    platenTopY + 0.11,
    pressZ,
    0.28,
    0.22,
    0.28,
    0,
    0,
    0,
    0.015,
    PAL.oakDark,
    PAL.oakLight,
    { hash: rng(), subType: 0, gradT: 0.58, groundY: torcFloorY }
  );

  // Stone counterweight (*arca lapidea / saxum*) at East end of the *prelum* (x = screwX)
  stoneBatch.addLatheProfile(
    screwX,
    torcFloorY,
    pressZ,
    0,
    0,
    0,
    [
      [0.26, 0.0, 0.85],
      [0.23, 0.36, 0.90],
      [0.0, 0.36, 0.4],
    ],
    14,
    (_u, v, _wx, _wy, _wz, out) =>
      out.copy(PAL.tufaDark).lerp(PAL.limestoneSun, v),
    { hash: rng(), subType: 0, gradT: 0.22, groundY: torcFloorY }
  );
  // Iron dovetail crampons anchoring the screw swivel socket into the stone weight
  ironBatch.addBox(
    screwX,
    torcFloorY + 0.37,
    pressZ,
    0.18,
    0.04,
    0.18,
    0,
    0,
    0,
    PAL.ironDark,
    PAL.ironBurnished,
    { hash: rng(), subType: 0, gradT: 0.3, edgeMask: 0.85, groundY: torcFloorY }
  );

  // Animated 2.15m Squared Aged-Oak *Prelum* Lever Beam (pivoting subtly on West *arbores* pin!)
  const prelumPivotGroup = new THREE.Group();
  prelumPivotGroup.name = "Prelum_Beam_Pivot";
  prelumPivotGroup.position.set(arborX, torcFloorY + 1.24, pressZ);

  const prelumBatch = new OutbuildingBatch();
  // 2.15m long squared aged-oak press beam extending from local x = -0.10 to +2.05
  prelumBatch.addChamferedBlock(
    0.975,
    0,
    0,
    2.15,
    0.23,
    0.22,
    0,
    0,
    0,
    0.018,
    PAL.oakDark,
    PAL.oakLight,
    { hash: rng(), subType: 0, gradT: 0.65, groundY: -1.24 }
  );
  // Forged iron reinforcing bands along the *prelum* beam
  for (const bx of [0.26, 0.66, 1.32, 1.88]) {
    prelumBatch.addBox(
      bx,
      0,
      0,
      0.042,
      0.244,
      0.234,
      0,
      0,
      0,
      PAL.ironDark,
      PAL.ironBurnished,
      { hash: rng(), subType: 0, gradT: 0.65, edgeMask: 0.85, groundY: -1.24 }
    );
  }
  const prelumGeo = prelumBatch.build();
  disposables.push(prelumGeo);
  const prelumMesh = new THREE.Mesh(prelumGeo, timberMat);
  prelumMesh.name = "Prelum_Lever_Beam";
  prelumMesh.castShadow = true;
  prelumMesh.receiveShadow = true;
  prelumPivotGroup.add(prelumMesh);
  group.add(prelumPivotGroup);

  // Animated Vertical Carved Helical Boxwood *Coclea* Press-Screw + Twin Hand-Spokes (*Vectes*)!
  const cocleaGroup = new THREE.Group();
  cocleaGroup.name = "Prelum_Coclea_Screw_Group";
  cocleaGroup.position.set(screwX, torcFloorY + 0.38, pressZ);

  const cocleaBatch = new OutbuildingBatch();
  // Carved helical-ringed golden-boxwood screw shaft (h = 1.26m)
  const screwProfile: ProfileRing[] = [[0.052, 0.0, 0.6]];
  const threadRings = 28;
  for (let t = 0; t <= threadRings; t++) {
    const v = t / threadRings;
    const isCrest = t % 2 === 1;
    const rThread = v < 0.18 ? 0.068 : isCrest ? 0.076 : 0.052;
    screwProfile.push([rThread, 0.04 + v * 1.18, isCrest ? 0.92 : 0.35]);
  }
  screwProfile.push([0.0, 1.25, 0.6]);
  cocleaBatch.addLatheProfile(
    0,
    0,
    0,
    0,
    0,
    0,
    screwProfile,
    14,
    (_u, v, _wx, _wy, _wz, out) =>
      out.copy(PAL.oakMid).lerp(PAL.boxwoodGold, 0.45 + 0.55 * v),
    { hash: rng(), subType: 0, gradT: 0.6, groundY: -0.38 },
    (ang, vFrac) => ({
      rScale: 1.0,
      yAdd: vFrac > 0.18 && vFrac < 0.96 ? (ang / (Math.PI * 2) - 0.5) * 0.038 : 0.0,
    })
  );
  // Twin horizontal ash-wood capstan hand-spokes (*vectes*) passing through the lower drum!
  cocleaBatch.addChamferedBlock(
    0,
    0.16,
    0,
    0.17,
    0.18,
    0.17,
    0,
    0,
    0,
    0.012,
    PAL.oakDark,
    PAL.oakLight,
    { hash: rng(), subType: 0, gradT: 0.4, groundY: -0.38 }
  );
  cocleaBatch.addPoleBetween(
    -0.44,
    0.16,
    0,
    0.44,
    0.16,
    0,
    0.022,
    0.022,
    6,
    PAL.ashWood,
    PAL.boxwoodGold,
    { hash: rng(), subType: 0, gradT: 0.4, groundY: -0.38 }
  );
  cocleaBatch.addPoleBetween(
    0,
    0.16,
    -0.44,
    0,
    0.16,
    0.44,
    0.022,
    0.022,
    6,
    PAL.ashWood,
    PAL.boxwoodGold,
    { hash: rng(), subType: 0, gradT: 0.4, groundY: -0.38 }
  );
  const cocleaGeo = cocleaBatch.build();
  disposables.push(cocleaGeo);
  const cocleaMesh = new THREE.Mesh(cocleaGeo, timberMat);
  cocleaMesh.name = "Prelum_Coclea_Screw";
  cocleaMesh.castShadow = true;
  cocleaMesh.receiveShadow = true;
  cocleaGroup.add(cocleaMesh);
  group.add(cocleaGroup);

  // Sunken Terracotta-Lined Twin *Lacus* Decantation Vat at South-East lip + 3 Globular Amphorae Oleariae!
  const lacusX = -10.52;
  const lacusZ = -3.22;
  // Stone curb + terracotta waterproof *opus signinum* lining + central weir divider
  const vatWalls: [number, number, number, number][] = [
    [lacusX, lacusZ - 0.21, 0.72, 0.08],
    [lacusX, lacusZ + 0.21, 0.72, 0.08],
    [lacusX - 0.34, lacusZ, 0.08, 0.36],
    [lacusX + 0.34, lacusZ, 0.08, 0.36],
    [lacusX, lacusZ, 0.06, 0.36], // central decantation weir!
  ];
  for (const [vx, vz, vw, vd] of vatWalls) {
    stoneBatch.addChamferedBlock(
      vx,
      torcFloorY + 0.085,
      vz,
      vw,
      0.19,
      vd,
      0,
      0,
      0,
      0.01,
      PAL.terraSienna,
      PAL.limestoneSun,
      { hash: rng(), subType: 0, gradT: 0.15, groundY: torcFloorY }
    );
  }
  // Stone spout gutter channel from *ara* to West *lacus* chamber
  stoneBatch.addChamferedBlock(
    0.5 * (araX + 0.28 + lacusX - 0.16),
    torcFloorY + 0.27,
    0.5 * (pressZ - 0.28 + lacusZ + 0.14),
    0.12,
    0.07,
    0.42,
    -0.52,
    0.34,
    0,
    0.008,
    PAL.limestoneShadow,
    PAL.limestoneSun,
    { hash: rng(), subType: 0, gradT: 0.2, groundY: torcFloorY }
  );
  // Gleaming golden-olive oil meniscus in both *lacus* decantation chambers!
  for (let ch = 0; ch < 2; ch++) {
    const chX = lacusX + (ch === 0 ? -0.16 : 0.16);
    const kind = ch === 0 ? 1.0 : 0.0; // 1 = settling emulsion, 0 = pure golden-green virgin oil!
    const yMen = torcFloorY + 0.145;
    const cW = new THREE.Color("#ffffff");
    const cId = liquidBatch.pushVertex(chX, yMen, lacusZ, 0, 1, 0, cW, kind, 0.1, 0.5, 0, 0.5, 0.2, torcFloorY);
    const corners: [number, number][] = [
      [chX - 0.13, lacusZ - 0.16],
      [chX - 0.13, lacusZ + 0.16],
      [chX + 0.13, lacusZ + 0.16],
      [chX + 0.13, lacusZ - 0.16],
    ];
    const ids = corners.map(([qx, qz]) =>
      liquidBatch.pushVertex(qx, yMen, qz, 0, 1, 0, cW, kind, 0.95, 0.5, 0, 0.5, 0.9, torcFloorY)
    );
    for (let k = 0; k < 4; k++) {
      liquidBatch.pushIndex3(cId, ids[k], ids[(k + 1) % 4]);
    }
  }

  // 3 Globular *amphorae oleariae* + 2 woven olive harvest baskets inside the pavilion!
  addRomanAmphora(terraBatch, timberBatch, goodsBatch, -9.08, torcFloorY, -1.68, 0.88, true, false, 0.03, 0.4, rng);
  addRomanAmphora(terraBatch, timberBatch, goodsBatch, -9.46, torcFloorY, -1.64, 0.82, true, false, -0.04, 1.8, rng);
  addRomanAmphora(terraBatch, timberBatch, goodsBatch, -11.58, torcFloorY, -3.22, 0.84, true, false, 0.02, 2.5, rng);
  addWovenProduceBasket(timberBatch, goodsBatch, -9.05, torcFloorY, -3.12, 0.17, 0.23, "olives", torcFloorY, rng);
  addWovenProduceBasket(timberBatch, goodsBatch, -9.85, torcFloorY, -1.68, 0.16, 0.21, "olives", torcFloorY, rng);

  // ==========================================================================
  // 4. FABRICA / OFFICINA — Carpenter's Workbench & Blacksmith's Forge Shed
  //    (FABRICA_BOX: cx=-7.05, cz=-4.48, minX=-7.95..maxX=-6.15, minZ=-5.28..maxZ=-3.68, apronX=-5.68)
  // ==========================================================================
  const fabG = maxGroundInBox(
    FABRICA_BOX.minX,
    FABRICA_BOX.maxX + 0.55,
    FABRICA_BOX.minZ,
    FABRICA_BOX.maxZ
  );
  const fabFloorY = fabG.maxY + 0.042;

  // 4A. Named `Fabrica_Flagstone_Pad` covering shed + East craft apron (apronX = -5.68)!
  const fabricaPadMesh = createNamedFlagstonePadMesh(
    "Fabrica_Flagstone_Pad",
    stoneMat,
    FABRICA_BOX.minX - 0.08,
    FABRICA_BOX.maxX + 0.66, // extends to x = -5.49, covering apronX = -5.68 cleanly!
    FABRICA_BOX.minZ - 0.08,
    FABRICA_BOX.maxZ + 0.08,
    FABRICA_BOX.minX + 0.04,
    FABRICA_BOX.maxX - 0.04,
    FABRICA_BOX.minZ + 0.04,
    FABRICA_BOX.maxZ - 0.04,
    fabFloorY,
    0.26,
    false,
    rng
  );
  disposables.push(fabricaPadMesh.geometry);
  group.add(fabricaPadMesh);

  // 4B. Lean-to Shed: Coursed Multi-Rock Ashlar Piers & Tufa West Back Wall (-X)
  //     + High Oak East Posts (+X) with Splayed Oak *Pulvini* & Mortised Knee-Braces + Kiln-Mosaic Roof!
  const fabRearH = 1.78;
  const fabFrontH = 2.28; // generous headroom facing apronX = -5.68!
  const fabWallSpanZ = FABRICA_BOX.maxZ - FABRICA_BOX.minZ - 0.04;
  // Recessed mortar backing + coursed tufa infill along West (-X) rear wall
  stoneBatch.addBox(
    FABRICA_BOX.minX + 0.13,
    fabFloorY + fabRearH * 0.5,
    FABRICA_BOX.cz,
    0.18,
    fabRearH - 0.04,
    fabWallSpanZ - 0.12,
    0,
    0,
    0,
    PAL.mortarCoreDeep,
    PAL.mortarDark,
    { hash: rng(), subType: 6, gradT: 0.45, edgeMask: 0.95, groundY: fabFloorY }
  );
  const fabWallCourses = 6;
  const fabCourseH = fabRearH / fabWallCourses;
  for (let fc = 0; fc < fabWallCourses; fc++) {
    const cy = fabFloorY + (fc + 0.5) * fabCourseH;
    const blocksInRow = fc % 2 === 0 ? 3 : 4;
    const spanInner = fabWallSpanZ - 0.48;
    const bLen = spanInner / blocksInRow;
    for (let bi = 0; bi < blocksInRow; bi++) {
      const sub = ((fc + bi * 2) % 4) as 0 | 1 | 2 | 3;
      const { cBot, cTop } = pickQuarryStoneColors(sub, rng);
      stoneBatch.addChamferedBlock(
        FABRICA_BOX.minX + 0.13 + (rng() - 0.5) * 0.01,
        cy,
        FABRICA_BOX.cz - spanInner * 0.5 + (bi + 0.5) * bLen,
        0.23,
        fabCourseH * 0.94,
        bLen * 0.96,
        (rng() - 0.5) * 0.02,
        0,
        0,
        0.018,
        cBot,
        cTop,
        { hash: rng(), subType: sub, gradT: (fc + 0.5) / fabWallCourses, groundY: fabFloorY }
      );
    }
  }
  // Stacked coursed multi-rock corner piers on SW, NW, and NE-forge wing end!
  addCoursedAshlarPier(
    stoneBatch,
    FABRICA_BOX.minX + 0.14,
    fabFloorY,
    FABRICA_BOX.minZ + 0.15,
    fabRearH,
    6,
    0.30,
    0.30,
    0.024,
    fabFloorY,
    rng,
    0
  );
  addCoursedAshlarPier(
    stoneBatch,
    FABRICA_BOX.minX + 0.14,
    fabFloorY,
    FABRICA_BOX.maxZ - 0.15,
    fabRearH + 0.08,
    6,
    0.30,
    0.30,
    0.024,
    fabFloorY,
    rng,
    2
  );
  // Fire-proof stone wing wall on North (+Z) side behind the forge hearth + coursed East pier!
  stoneBatch.addChamferedBlock(
    FABRICA_BOX.minX + 0.50,
    fabFloorY + 0.90,
    FABRICA_BOX.maxZ - 0.11,
    0.66,
    1.80,
    0.20,
    0,
    0,
    0,
    0.018,
    PAL.tufaDark,
    PAL.tufaWarm,
    { hash: rng(), subType: 2, gradT: 0.45, groundY: fabFloorY }
  );
  addCoursedAshlarPier(
    stoneBatch,
    FABRICA_BOX.minX + 0.90,
    fabFloorY,
    FABRICA_BOX.maxZ - 0.13,
    1.94,
    6,
    0.29,
    0.28,
    0.024,
    fabFloorY,
    rng,
    1
  );

  // East (+X) heavy chamfered oak front posts on multi-rock pad-stones + splayed oak *pulvini* & knee-braces!
  const fabPlateBottomY = fabFloorY + fabFrontH - 0.025;
  for (const pz of [FABRICA_BOX.minZ + 0.14, FABRICA_BOX.maxZ - 0.14]) {
    const px = FABRICA_BOX.maxX - 0.11;
    const inwardZ = pz < FABRICA_BOX.cz ? 1 : -1;
    stoneBatch.addChamferedBlock(
      px,
      fabFloorY + 0.09,
      pz,
      0.28,
      0.18,
      0.28,
      (rng() - 0.5) * 0.03,
      0,
      0,
      0.020,
      PAL.tufaDark,
      PAL.limestoneSun,
      { hash: rng(), subType: 0, gradT: 0.1, groundY: fabFloorY }
    );
    timberBatch.addChamferedBlock(
      px,
      fabFloorY + 0.18 + (fabFrontH - 0.24) * 0.5,
      pz,
      0.15,
      fabFrontH - 0.24,
      0.15,
      0,
      0,
      0,
      0.015,
      PAL.oakDark,
      PAL.oakLight,
      { hash: rng(), subType: 0, gradT: 0.55, groundY: fabFloorY }
    );
    addOakPulvinusAndBraces(
      timberBatch,
      px,
      fabPlateBottomY,
      pz,
      false,
      inwardZ,
      -1,
      fabFloorY,
      rng
    );
  }
  timberBatch.addChamferedBlock(
    FABRICA_BOX.maxX - 0.11,
    fabFloorY + fabFrontH + 0.04,
    FABRICA_BOX.cz,
    0.15,
    0.13,
    FABRICA_BOX.maxZ - FABRICA_BOX.minZ + 0.20,
    0,
    0,
    0,
    0.014,
    PAL.oakDark,
    PAL.oakLight,
    { hash: rng(), subType: 0, gradT: 0.9, groundY: fabFloorY }
  );

  // Single-pitch 6-swatch terracotta *tegulae* & plump 7-seg *imbrices* roof sloping toward West (-X)!
  const fabRoofSpanX = FABRICA_BOX.maxX - FABRICA_BOX.minX + 0.38;
  const fabRoofLenZ = FABRICA_BOX.maxZ - FABRICA_BOX.minZ + 0.32;
  const fabSlopeRoll = Math.atan2(fabFrontH - fabRearH, FABRICA_BOX.maxX - FABRICA_BOX.minX);
  const fabSlopeLen = Math.hypot(fabRoofSpanX, fabFrontH - fabRearH + 0.14);

  // Oak rafters & dark roof deck
  for (let r = 0; r < 5; r++) {
    const rz = FABRICA_BOX.minZ - 0.10 + ((fabRoofLenZ - 0.12) * r) / 4;
    const zSag = Math.sin(((rz - (FABRICA_BOX.minZ - 0.16)) / fabRoofLenZ) * Math.PI) * 0.036;
    timberBatch.addBox(
      FABRICA_BOX.cx,
      fabFloorY + 0.5 * (fabRearH + fabFrontH) + 0.04 - zSag,
      rz,
      fabSlopeLen,
      0.065,
      0.06,
      0,
      0,
      fabSlopeRoll,
      PAL.oakDark,
      PAL.oakMid,
      { hash: rng(), subType: 0, gradT: 0.82, groundY: fabFloorY }
    );
  }
  timberBatch.addBox(
    FABRICA_BOX.cx,
    fabFloorY + 0.5 * (fabRearH + fabFrontH) + 0.065,
    FABRICA_BOX.cz,
    fabSlopeLen * 0.98,
    0.026,
    fabRoofLenZ * 0.97,
    0,
    0,
    fabSlopeRoll,
    PAL.oakDark,
    PAL.oakDark,
    { hash: rng(), subType: 0, gradT: 0.84, groundY: fabFloorY }
  );

  const fabRowsX = 6;
  const fabColsZ = 6;
  for (let rx = 0; rx < fabRowsX; rx++) {
    const uFrac = (rx + 0.5) / fabRowsX; // 0 = West low eaves -> 1 = East high ridge!
    const kick = Math.pow(1 - uFrac, 2.3) * 0.050;
    const xPos = THREE.MathUtils.lerp(FABRICA_BOX.minX - 0.18, FABRICA_BOX.maxX + 0.18, uFrac);
    for (let czIdx = 0; czIdx < fabColsZ; czIdx++) {
      const zFrac = (czIdx + 0.5) / fabColsZ;
      const zPos = FABRICA_BOX.minZ - 0.14 + zFrac * fabRoofLenZ;
      const sagZ = Math.sin(zFrac * Math.PI) * 0.038;
      const yPos =
        fabFloorY +
        THREE.MathUtils.lerp(fabRearH - 0.02, fabFrontH + 0.10, uFrac) +
        kick -
        sagZ +
        rx * 0.008 +
        0.04;
      const tegSw = pickKilnTileColors(rng);
      terraBatch.addChamferedBlock(
        xPos,
        yPos,
        zPos,
        (fabSlopeLen / fabRowsX) * 1.13,
        0.027,
        (fabRoofLenZ / fabColsZ) * 0.93,
        (rng() - 0.5) * 0.02,
        (rng() - 0.5) * 0.02,
        fabSlopeRoll - Math.pow(1 - uFrac, 1.5) * 0.085,
        0.006,
        tegSw.cLow,
        tegSw.cHigh,
        { hash: tegSw.hash, subType: 0, gradT: uFrac, edgeMask: 0.44, groundY: fabFloorY }
      );
      if (czIdx < fabColsZ - 1) {
        const iz = zPos + (fabRoofLenZ / fabColsZ) * 0.5;
        const dxHalf = (fabRoofSpanX / fabRowsX) * 0.55;
        const dyHalf = Math.tan(fabSlopeRoll) * dxHalf;
        const imbSw = pickKilnTileColors(rng);
        addSteppedImbrex(
          terraBatch,
          xPos - dxHalf,
          yPos - dyHalf + 0.026,
          iz,
          xPos + dxHalf,
          yPos + dyHalf + 0.030,
          iz,
          1.0,
          imbSw.cLow,
          imbSw.cHigh,
          { hash: imbSw.hash, subType: 0, gradT: uFrac, edgeMask: 0.66, groundY: fabFloorY }
        );
      }
    }
  }
  // East high-edge cresting *imbrices* along Z
  for (let cr = 0; cr < 7; cr++) {
    const zA = FABRICA_BOX.minZ - 0.14 + (cr / 7) * fabRoofLenZ;
    const zB = zA + (fabRoofLenZ / 7) * 1.12;
    const sagA = Math.sin(((cr + 0.2) / 7) * Math.PI) * 0.038;
    const sagB = Math.sin(((cr + 0.9) / 7) * Math.PI) * 0.038;
    const rSw = pickKilnTileColors(rng);
    addSteppedImbrex(
      terraBatch,
      FABRICA_BOX.maxX + 0.17,
      fabFloorY + fabFrontH + 0.18 - sagA,
      zA,
      FABRICA_BOX.maxX + 0.17,
      fabFloorY + fabFrontH + 0.18 - sagB,
      zB,
      1.12,
      rSw.cLow,
      rSw.cHigh,
      { hash: rSw.hash, subType: 0, gradT: 0.96, edgeMask: 0.68, groundY: fabFloorY }
    );
  }

  // 4C. NORTH HALF — Blacksmith's *Caminus* Forge Hearth, Brick Hood, Breathing Embers, Bellows & Anvil!
  const forgeX = -7.42;
  const forgeZ = -4.04;
  const hearthTopY = fabFloorY + 0.80;
  // Waist-high volcanic-tufa hearth + arched ash cubby facing East (+X)
  stoneBatch.addChamferedBlock(
    forgeX,
    fabFloorY + 0.40,
    forgeZ,
    0.66,
    0.80,
    0.72,
    0,
    0,
    0,
    0.02,
    PAL.tufaDark,
    PAL.tufaWarm,
    { hash: rng(), subType: 2, gradT: 0.25, groundY: fabFloorY }
  );
  addRadialArchVoussoirs(
    stoneBatch,
    forgeX + 0.31,
    fabFloorY + 0.18,
    forgeZ,
    Math.PI * 0.5,
    0.14,
    0.24,
    0.10,
    7,
    PAL.brickDeep,
    PAL.brickWarm,
    5,
    fabFloorY,
    rng
  );
  // Raised brick fire-pan curb around charcoal bed
  for (const [bx, bz, bw, bd] of [
    [forgeX, forgeZ + 0.31, 0.64, 0.09],
    [forgeX, forgeZ - 0.31, 0.64, 0.09],
    [forgeX - 0.28, forgeZ, 0.09, 0.54],
  ]) {
    stoneBatch.addChamferedBlock(
      bx,
      hearthTopY + 0.055,
      bz,
      bw,
      0.11,
      bd,
      0,
      0,
      0,
      0.01,
      PAL.brickDeep,
      PAL.brickToasted,
      { hash: rng(), subType: 5, gradT: 0.35, groundY: fabFloorY }
    );
  }
  // Corbelled Roman red-brick forge hood (*testudo*) + roof flue chimney!
  for (let st = 0; st < 4; st++) {
    const f = st / 3;
    const hw = THREE.MathUtils.lerp(0.66, 0.32, f);
    const hd = THREE.MathUtils.lerp(0.68, 0.32, f);
    stoneBatch.addChamferedBlock(
      forgeX - f * 0.06,
      fabFloorY + 1.44 + st * 0.14,
      forgeZ,
      hw,
      0.15,
      hd,
      0,
      0,
      0,
      0.012,
      PAL.brickDeep,
      PAL.brickWarm,
      { hash: rng(), subType: 5, gradT: 0.72 + f * 0.18, groundY: fabFloorY }
    );
  }
  const forgeFlueTopY = fabFloorY + 2.58;
  sharedUniforms.uForgeFlueTop.value.set(forgeX - 0.08, forgeFlueTopY, forgeZ);
  stoneBatch.addChamferedBlock(
    forgeX - 0.08,
    fabFloorY + 2.24,
    forgeZ,
    0.26,
    0.68,
    0.26,
    0,
    0,
    0,
    0.014,
    PAL.brickDeep,
    PAL.terraRusset,
    { hash: rng(), subType: 5, gradT: 0.95, groundY: fabFloorY }
  );

  // Dark heaped charcoal bed + breathing glowing orange-amber embers + heated iron bar!
  goodsBatch.addSpheroid(
    forgeX + 0.04,
    hearthTopY + 0.03,
    forgeZ,
    0.23,
    0.075,
    0.24,
    0.2,
    PAL.charcoalBlack,
    new THREE.Color("#332624"),
    { hash: rng(), subType: 0, gradT: 0.4, groundY: fabFloorY }
  );
  for (let e = 0; e < 14; e++) {
    const a = (e / 14) * Math.PI * 2 + rng() * 0.35;
    const rr = 0.03 + rng() * 0.15;
    forgeEmberBatch.addSpheroid(
      forgeX + 0.05 + Math.cos(a) * rr,
      hearthTopY + 0.065 + rng() * 0.035,
      forgeZ + Math.sin(a) * rr,
      0.045 + rng() * 0.025,
      0.026,
      0.042,
      a,
      new THREE.Color("#8a260a"),
      new THREE.Color("#f08a24"),
      { hash: rng(), subType: 0, gradT: 0.5, groundY: fabFloorY }
    );
  }
  // Heated glowing iron bar (*ferrum candens*) tucked into the coals!
  forgeEmberBatch.addPoleBetween(
    forgeX + 0.02,
    hearthTopY + 0.095,
    forgeZ - 0.04,
    forgeX + 0.36,
    hearthTopY + 0.125,
    forgeZ + 0.08,
    0.016,
    0.014,
    6,
    new THREE.Color("#f6982c"),
    new THREE.Color("#483838"),
    { hash: rng(), subType: 0, gradT: 0.5, groundY: fabFloorY }
  );

  // Subtle cozy warm forge PointLight
  const forgeLight = new THREE.PointLight("#f07828", 0.55, 2.7, 2.0);
  forgeLight.position.set(forgeX + 0.14, hearthTopY + 0.24, forgeZ);
  group.add(forgeLight);

  // Concertina Leather-and-Oak Double Bellows (*Follis*) feeding into South side of hearth!
  const belX = -7.45;
  const belZ = -4.55;
  const belY = fabFloorY + 0.72;
  // Iron tuyere nozzle + wooden frame stand + lower paddle + pleated ox-hide leather ribs
  ironBatch.addPoleBetween(
    belX,
    belY + 0.02,
    belZ + 0.16,
    forgeX - 0.02,
    hearthTopY + 0.04,
    forgeZ - 0.26,
    0.028,
    0.018,
    7,
    PAL.ironDark,
    PAL.ironBurnished,
    { hash: rng(), subType: 0, gradT: 0.35, groundY: fabFloorY }
  );
  for (const sx of [-0.14, 0.14]) {
    timberBatch.addPoleBetween(
      belX + sx,
      fabFloorY,
      belZ - 0.12,
      belX + sx,
      belY,
      belZ + 0.08,
      0.025,
      0.022,
      5,
      PAL.oakDark,
      PAL.oakMid,
      { hash: rng(), subType: 0, gradT: 0.3, groundY: fabFloorY }
    );
  }
  timberBatch.addChamferedBlock(
    belX,
    belY,
    belZ - 0.04,
    0.26,
    0.028,
    0.38,
    0,
    0,
    0,
    0.006,
    PAL.oakDark,
    PAL.oakLight,
    { hash: rng(), subType: 0, gradT: 0.38, groundY: fabFloorY }
  );
  for (let fold = 0; fold < 3; fold++) {
    goodsBatch.addSpheroid(
      belX,
      belY + 0.035 + fold * 0.032,
      belZ - 0.05,
      0.115 - fold * 0.006,
      0.022,
      0.165,
      0,
      PAL.corkBark,
      PAL.burlapLow,
      { hash: rng(), subType: 0, gradT: 0.4, groundY: fabFloorY }
    );
  }
  // Animated pumping upper bellows oak paddle + handle!
  const bellowsPivotGroup = new THREE.Group();
  bellowsPivotGroup.name = "Fabrica_Bellows_Pivot";
  bellowsPivotGroup.position.set(belX, belY + 0.04, belZ + 0.14);
  const belTopBatch = new OutbuildingBatch();
  belTopBatch.addChamferedBlock(
    0,
    0.08,
    -0.18,
    0.26,
    0.028,
    0.38,
    0,
    -0.24,
    0,
    0.006,
    PAL.oakDark,
    PAL.oakLight,
    { hash: rng(), subType: 0, gradT: 0.45, groundY: -0.76 }
  );
  belTopBatch.addPoleBetween(
    0,
    0.12,
    -0.34,
    0,
    0.18,
    -0.50,
    0.018,
    0.016,
    6,
    PAL.oakMid,
    PAL.ashWood,
    { hash: rng(), subType: 0, gradT: 0.48, groundY: -0.76 }
  );
  const belTopGeo = belTopBatch.build();
  disposables.push(belTopGeo);
  const belTopMesh = new THREE.Mesh(belTopGeo, timberMat);
  belTopMesh.name = "Fabrica_Bellows_UpperPaddle";
  belTopMesh.castShadow = true;
  bellowsPivotGroup.add(belTopMesh);
  group.add(bellowsPivotGroup);

  // Heavy Roman Block *Incus* Iron Anvil on Iron-Hooped Oak Tree Stump + Tongs, Hammer, Wall Tools & Quench Bucket!
  const anvX = -6.56;
  const anvZ = -4.08;
  const stumpH = 0.56;
  timberBatch.addLatheProfile(
    anvX,
    fabFloorY,
    anvZ,
    0,
    0.4,
    0,
    [
      [0.23, 0.0, 0.7],
      [0.20, stumpH * 0.35, 0.3],
      [0.195, stumpH, 0.85],
      [0.0, stumpH, 0.3],
    ],
    12,
    (_u, v, _wx, _wy, _wz, out) => out.copy(PAL.oakDark).lerp(PAL.oakLight, v),
    { hash: rng(), subType: 0, gradT: 0.25, groundY: fabFloorY }
  );
  ironBatch.addLatheProfile(
    anvX,
    fabFloorY + stumpH - 0.07,
    anvZ,
    0,
    0,
    0,
    [
      [0.198, 0.0, 0.9],
      [0.208, 0.018, 0.95],
      [0.198, 0.036, 0.9],
    ],
    12,
    (_u, _v, _wx, _wy, _wz, out) => out.copy(PAL.ironDark),
    { hash: rng(), subType: 0, gradT: 0.3, groundY: fabFloorY }
  );
  // Roman block *incus* anvil (waisted square iron block + short tapered bick/horn!)
  ironBatch.addChamferedBlock(
    anvX,
    fabFloorY + stumpH + 0.085,
    anvZ,
    0.20,
    0.17,
    0.16,
    0.2,
    0,
    0,
    0.015,
    PAL.ironDark,
    PAL.ironBurnished,
    { hash: rng(), subType: 0, gradT: 0.4, edgeMask: 0.85, groundY: fabFloorY }
  );
  ironBatch.addPoleBetween(
    anvX + 0.08,
    fabFloorY + stumpH + 0.13,
    anvZ,
    anvX + 0.23,
    fabFloorY + stumpH + 0.13,
    anvZ + 0.03,
    0.055,
    0.014,
    7,
    PAL.ironDark,
    PAL.ironBurnished,
    { hash: rng(), subType: 0, gradT: 0.42, edgeMask: 0.85, groundY: fabFloorY }
  );
  // Smith's cross-peen hammer (*marculus*) & wrought-iron tongs (*forceps*) resting on the stump!
  timberBatch.addPoleBetween(
    anvX - 0.12,
    fabFloorY + stumpH + 0.012,
    anvZ + 0.12,
    anvX + 0.05,
    fabFloorY + stumpH + 0.012,
    anvZ + 0.15,
    0.012,
    0.010,
    5,
    PAL.oakMid,
    PAL.ashWood,
    { hash: rng(), subType: 0, gradT: 0.38, groundY: fabFloorY }
  );
  ironBatch.addChamferedBlock(
    anvX - 0.12,
    fabFloorY + stumpH + 0.024,
    anvZ + 0.12,
    0.034,
    0.034,
    0.095,
    0.2,
    0,
    0,
    0.005,
    PAL.ironDark,
    PAL.ironBurnished,
    { hash: rng(), subType: 0, gradT: 0.4, edgeMask: 0.9, groundY: fabFloorY }
  );
  for (const s of [-0.012, 0.012]) {
    ironBatch.addPoleBetween(
      anvX - 0.15,
      fabFloorY + stumpH + 0.015,
      anvZ - 0.12 + s,
      anvX + 0.12,
      fabFloorY + stumpH + 0.015,
      anvZ - 0.10 - s * 0.8,
      0.007,
      0.008,
      5,
      PAL.ironDark,
      PAL.ironBurnished,
      { hash: rng(), subType: 0, gradT: 0.38, groundY: fabFloorY }
    );
  }

  // Wall tool rack on West stone wall holding spare iron sickle (*falx*) & hoe (*sarculum*) blades!
  const rackX = FABRICA_BOX.minX + 0.24;
  const rackY = fabFloorY + 1.32;
  timberBatch.addBox(
    rackX,
    rackY,
    -4.62,
    0.03,
    0.08,
    0.66,
    0,
    0,
    0,
    PAL.oakDark,
    PAL.oakLight,
    { hash: rng(), subType: 0, gradT: 0.7, groundY: fabFloorY }
  );
  // Curved forged iron sickle blade + broad hoe blade hanging from rack pegs
  const sicklePts: THREE.Vector3[] = [];
  for (let k = 0; k <= 6; k++) {
    const a = (k / 6) * Math.PI * 0.78;
    sicklePts.push(
      new THREE.Vector3(
        rackX + 0.025,
        rackY - 0.06 - Math.sin(a) * 0.16,
        -4.44 + Math.cos(a) * 0.13
      )
    );
  }
  ironBatch.addTube(
    sicklePts,
    [0.014, 0.018, 0.019, 0.016, 0.012, 0.007, 0.003],
    4,
    (_t, _a, out) => out.copy(PAL.ironBurnished),
    { hash: rng(), subType: 0, gradT: 0.7, edgeMask: 0.85, groundY: fabFloorY }
  );
  ironBatch.addChamferedBlock(
    rackX + 0.026,
    rackY - 0.14,
    -4.78,
    0.014,
    0.19,
    0.14,
    0,
    0,
    0,
    0.004,
    PAL.ironDark,
    PAL.ironBurnished,
    { hash: rng(), subType: 0, gradT: 0.68, edgeMask: 0.85, groundY: fabFloorY }
  );

  // Stave-built wooden water quench bucket (*situla*) + cool water meniscus beside the anvil!
  const qBuckX = -6.58;
  const qBuckZ = -3.79;
  timberBatch.addLatheProfile(
    qBuckX,
    fabFloorY,
    qBuckZ,
    0,
    0,
    0,
    [
      [0.125, 0.0, 0.8],
      [0.148, 0.28, 0.85],
      [0.132, 0.28, 0.6],
      [0.128, 0.22, 0.3],
    ],
    12,
    (_u, v, _wx, _wy, _wz, out) => out.copy(PAL.oakDark).lerp(PAL.oakMid, v),
    { hash: rng(), subType: 0, gradT: 0.22, groundY: fabFloorY }
  );
  ironBatch.addLatheProfile(
    qBuckX,
    fabFloorY + 0.21,
    qBuckZ,
    0,
    0,
    0,
    [
      [0.144, 0.0, 0.9],
      [0.152, 0.014, 0.95],
      [0.145, 0.028, 0.9],
    ],
    12,
    (_u, _v, _wx, _wy, _wz, out) => out.copy(PAL.ironDark),
    { hash: rng(), subType: 0, gradT: 0.25, groundY: fabFloorY }
  );
  const qbWaterY = fabFloorY + 0.235;
  const cWhite = new THREE.Color("#ffffff");
  const qbCenter = liquidBatch.pushVertex(qBuckX, qbWaterY, qBuckZ, 0, 1, 0, cWhite, 2.0, 0.1, 0.5, 0, 0.5, 0.2, fabFloorY);
  const qbRing: number[] = [];
  for (let s = 0; s < 10; s++) {
    const a = (s / 10) * Math.PI * 2;
    qbRing.push(
      liquidBatch.pushVertex(
        qBuckX + Math.cos(a) * 0.132,
        qbWaterY,
        qBuckZ + Math.sin(a) * 0.132,
        0,
        1,
        0,
        cWhite,
        2.0,
        0.95,
        0.5,
        0,
        0.5,
        0.9,
        fabFloorY
      )
    );
  }
    for (let s = 0; s < 10; s++) {
      liquidBatch.pushIndex3(qbCenter, qbRing[(s + 1) % 10], qbRing[s]);
    }

  // 4D. SOUTH HALF — Carpenter's *Mensa Materiaria* Pegged Oak Workbench & Roman Woodworking Tools!
  const wbX = -6.72;
  const wbZ = -4.90;
  const wbH = 0.77;
  // Thick pegged oak-plank top + 4 splayed mortised legs + stretchers
  timberBatch.addChamferedBlock(
    wbX,
    fabFloorY + wbH - 0.04,
    wbZ,
    0.54,
    0.08,
    0.96,
    0,
    0,
    0,
    0.012,
    PAL.oakMid,
    PAL.ashWood,
    { hash: rng(), subType: 0, gradT: 0.42, groundY: fabFloorY }
  );
  for (const lx of [-0.20, 0.20]) {
    for (const lz of [-0.38, 0.38]) {
      timberBatch.addPoleBetween(
        wbX + lx * 1.14,
        fabFloorY,
        wbZ + lz * 1.06,
        wbX + lx,
        fabFloorY + wbH - 0.06,
        wbZ + lz,
        0.036,
        0.034,
        6,
        PAL.oakDark,
        PAL.oakMid,
        { hash: rng(), subType: 0, gradT: 0.25, groundY: fabFloorY }
      );
    }
    timberBatch.addBox(
      wbX + lx * 1.06,
      fabFloorY + 0.24,
      wbZ,
      0.045,
      0.055,
      0.78,
      0,
      0,
      0,
      PAL.oakDark,
      PAL.oakMid,
      { hash: rng(), subType: 0, gradT: 0.2, groundY: fabFloorY }
    );
  }

  const benchTopY = fabFloorY + wbH;
  // Planed work board clamped by a wrought-iron Roman holdfast (*uncus*)!
  timberBatch.addChamferedBlock(
    wbX + 0.06,
    benchTopY + 0.016,
    wbZ + 0.04,
    0.16,
    0.032,
    0.62,
    0.05,
    0,
    0,
    0.005,
    PAL.ashWood,
    PAL.boxwoodGold,
    { hash: rng(), subType: 0, gradT: 0.48, groundY: fabFloorY }
  );
  ironBatch.addTube(
    [
      new THREE.Vector3(wbX - 0.04, benchTopY - 0.09, wbZ + 0.14),
      new THREE.Vector3(wbX - 0.04, benchTopY + 0.11, wbZ + 0.14),
      new THREE.Vector3(wbX + 0.03, benchTopY + 0.13, wbZ + 0.12),
      new THREE.Vector3(wbX + 0.08, benchTopY + 0.034, wbZ + 0.10),
    ],
    [0.012, 0.014, 0.013, 0.011],
    6,
    (_t, _a, out) => out.copy(PAL.ironBurnished),
    { hash: rng(), subType: 0, gradT: 0.5, edgeMask: 0.85, groundY: fabFloorY }
  );

  // Wooden joiner's mallet (*malleus*) + iron-soled Roman wood plane (*runcina*)!
  timberBatch.addChamferedBlock(
    wbX - 0.14,
    benchTopY + 0.036,
    wbZ - 0.24,
    0.072,
    0.068,
    0.11,
    0.42,
    0,
    0,
    0.008,
    PAL.oakMid,
    PAL.boxwoodGold,
    { hash: rng(), subType: 0, gradT: 0.5, groundY: fabFloorY }
  );
  timberBatch.addPoleBetween(
    wbX - 0.14,
    benchTopY + 0.036,
    wbZ - 0.24,
    wbX - 0.02,
    benchTopY + 0.022,
    wbZ - 0.36,
    0.013,
    0.011,
    5,
    PAL.ashWood,
    PAL.boxwoodGold,
    { hash: rng(), subType: 0, gradT: 0.5, groundY: fabFloorY }
  );
  // Roman wood plane (*runcina*) with angled iron cutter blade
  timberBatch.addChamferedBlock(
    wbX + 0.07,
    benchTopY + 0.056,
    wbZ - 0.04,
    0.065,
    0.052,
    0.22,
    0.05,
    0,
    0,
    0.006,
    PAL.oakDark,
    PAL.boxwoodGold,
    { hash: rng(), subType: 0, gradT: 0.5, groundY: fabFloorY }
  );
  ironBatch.addBox(
    wbX + 0.07,
    benchTopY + 0.088,
    wbZ - 0.03,
    0.046,
    0.068,
    0.008,
    0.05,
    -0.65,
    0,
    PAL.ironDark,
    PAL.ironBurnished,
    { hash: rng(), subType: 0, gradT: 0.52, edgeMask: 0.9, groundY: fabFloorY }
  );

  // Roman H-frame saw (*serra*) with iron blade & twisted hemp tension cord resting against bench end!
  const sawX = wbX + 0.22;
  const sawZ = wbZ - 0.44;
  for (const szOff of [-0.18, 0.18]) {
    timberBatch.addPoleBetween(
      sawX,
      fabFloorY + 0.22,
      sawZ + szOff,
      sawX - 0.06,
      fabFloorY + 0.56,
      sawZ + szOff,
      0.015,
      0.014,
      5,
      PAL.oakMid,
      PAL.ashWood,
      { hash: rng(), subType: 0, gradT: 0.35, groundY: fabFloorY }
    );
  }
  timberBatch.addPoleBetween(
    sawX - 0.03,
    fabFloorY + 0.39,
    sawZ - 0.18,
    sawX - 0.03,
    fabFloorY + 0.39,
    sawZ + 0.18,
    0.014,
    0.014,
    5,
    PAL.oakMid,
    PAL.ashWood,
    { hash: rng(), subType: 0, gradT: 0.35, groundY: fabFloorY }
  );
  ironBatch.addBox(
    sawX,
    fabFloorY + 0.24,
    sawZ,
    0.004,
    0.026,
    0.36,
    0,
    0,
    0,
    PAL.ironDark,
    PAL.ironBurnished,
    { hash: rng(), subType: 0, gradT: 0.3, edgeMask: 0.9, groundY: fabFloorY }
  );
  goodsBatch.addPoleBetween(
    sawX - 0.06,
    fabFloorY + 0.54,
    sawZ - 0.18,
    sawX - 0.06,
    fabFloorY + 0.54,
    sawZ + 0.18,
    0.007,
    0.007,
    4,
    PAL.hempRope,
    PAL.hempRope,
    { hash: rng(), subType: 0, gradT: 0.45, groundY: fabFloorY }
  );

  // Curled golden wood shavings (*ramenta*) scattered on benchtop + 3 seasoned boards leaning in SW corner!
  for (let sh = 0; sh < 9; sh++) {
    const sx = wbX - 0.12 + rng() * 0.32;
    const sz = wbZ - 0.18 + rng() * 0.48;
    const curlPts: THREE.Vector3[] = [];
    const yawC = rng() * Math.PI * 2;
    for (let k = 0; k < 5; k++) {
      const a = k * 0.9;
      curlPts.push(
        new THREE.Vector3(
          sx + Math.cos(yawC + a) * (0.018 - k * 0.002),
          benchTopY + 0.008 + k * 0.005,
          sz + Math.sin(yawC + a) * (0.018 - k * 0.002)
        )
      );
    }
    goodsBatch.addTube(
      curlPts,
      [0.007, 0.008, 0.007, 0.006, 0.004],
      4,
      (_t, _a, out) => out.copy(PAL.shavingGold),
      { hash: rng(), subType: 1, gradT: 0.5, groundY: fabFloorY },
      false
    );
  }
  for (let b = 0; b < 3; b++) {
    timberBatch.addChamferedBlock(
      FABRICA_BOX.minX + 0.34 + b * 0.045,
      fabFloorY + 0.66,
      FABRICA_BOX.minZ + 0.24 + b * 0.03,
      0.032,
      1.34 - b * 0.08,
      0.16,
      0.08 * b,
      0,
      0.16,
      0.005,
      PAL.oakMid,
      PAL.ashWood,
      { hash: rng(), subType: 0, gradT: 0.45, groundY: fabFloorY }
    );
  }

  // ==========================================================================
  // 5. PISTRINUM & FURNUS — Pompeian Hourglass Mill & Vaulted Bread Oven
  //    (Derived 100% from PISTRINUM_FURNUS_BOX: cx=0.48, cz=-11.58, minZ=-12.28..maxZ=-10.88)
  // ==========================================================================
  const pistG = maxGroundInBox(
    PISTRINUM_FURNUS_BOX.minX - 0.55,
    PISTRINUM_FURNUS_BOX.maxX,
    PISTRINUM_FURNUS_BOX.minZ,
    PISTRINUM_FURNUS_BOX.maxZ
  );
  const pistFloorY = pistG.maxY + 0.045;

  // 5A. Named `Pistrinum_Flagstone_Pad` (dark Vesuvian basalt flagstones extending West to apronX=-1.08!)
  const pistrinumPadMesh = createNamedFlagstonePadMesh(
    "Pistrinum_Flagstone_Pad",
    stoneMat,
    PISTRINUM_FURNUS_BOX.minX - 0.66, // extends to x = -1.28, covering apronX = -1.08 cleanly!
    PISTRINUM_FURNUS_BOX.maxX + 0.08,
    PISTRINUM_FURNUS_BOX.minZ - 0.08,
    PISTRINUM_FURNUS_BOX.maxZ + 0.08,
    PISTRINUM_FURNUS_BOX.minX + 0.04,
    PISTRINUM_FURNUS_BOX.maxX - 0.04,
    PISTRINUM_FURNUS_BOX.minZ + 0.04,
    PISTRINUM_FURNUS_BOX.maxZ - 0.04,
    pistFloorY,
    0.28,
    true, // authentic Pompeian basalt flagstones!
    rng
  );
  disposables.push(pistrinumPadMesh.geometry);
  group.add(pistrinumPadMesh);

  // 5B. WEST SIDE — Animated Pompeian Hourglass *Mola Asinaria* Lava Mill (derived from PISTRINUM_FURNUS_BOX!)
  const millX = PISTRINUM_FURNUS_BOX.cx - 0.58;
  const millZ = PISTRINUM_FURNUS_BOX.cz;
  // Circular brick-and-plaster masonry collar (*podium*) with flour-dusted collection rim + conical lava *meta*!
  stoneBatch.addLatheProfile(
    millX,
    pistFloorY,
    millZ,
    0,
    0,
    0,
    [
      [0.43, 0.0, 0.85],
      [0.41, 0.34, 0.90],
      [0.35, 0.35, 0.88],
      [0.33, 0.29, 0.35], // flour collection trough!
      [0.27, 0.29, 0.35],
      // Conical porous Vesuvian lava *meta* rising from center!
      [0.27, 0.42, 0.55],
      [0.21, 0.62, 0.35],
      [0.09, 0.82, 0.4],
      [0.0, 0.86, 0.6],
    ],
    20,
    (_u, v, _wx, _wy, _wz, out) => {
      if (v < 0.32) {
        out.copy(PAL.brickDeep).lerp(PAL.plasterCreamLow, 0.55);
      } else if (v < 0.52) {
        out.copy(PAL.flourCream); // freshly ground white-cream wheat flour in the rim trough!
      } else {
        out.copy(PAL.basaltDark).lerp(PAL.basaltDust, (v - 0.52) * 1.5);
      }
    },
    { hash: rng(), subType: 4, gradT: 0.3, groundY: pistFloorY }
  );
  // Wooden flour scoop resting on the flour-dusted masonry collar
  timberBatch.addChamferedBlock(
    millX - 0.33,
    pistFloorY + 0.36,
    millZ + 0.16,
    0.075,
    0.032,
    0.13,
    0.55,
    0,
    0,
    0.005,
    PAL.boxwoodGold,
    PAL.flourCream,
    { hash: rng(), subType: 0, gradT: 0.32, groundY: pistFloorY }
  );

  // Animated Rotating Biconcave Hourglass Upper Lava Stone (*Catillus*) + Pegged Oak Harness Frame!
  const molaRotorGroup = new THREE.Group();
  molaRotorGroup.name = "Mola_Asinaria_Rotor";
  molaRotorGroup.position.set(millX, pistFloorY + 0.46, millZ);

  const catillusBatch = new OutbuildingBatch();
  // Iconic Pompeian biconcave hourglass *catillus* profile with open wheat hopper!
  catillusBatch.addLatheProfile(
    0,
    0,
    0,
    0,
    0,
    0,
    [
      [0.24, 0.0, 0.5],
      [0.30, 0.0, 0.90],
      [0.25, 0.13, 0.4],
      [0.165, 0.27, 0.75], // narrow hourglass waist!
      [0.25, 0.41, 0.4],
      [0.305, 0.54, 0.92],
      [0.245, 0.54, 0.85],
      [0.09, 0.34, 0.3], // inner hopper funnel!
      [0.0, 0.33, 0.4],
    ],
    20,
    (_u, v, _wx, _wy, _wz, out) => {
      if (v > 0.84) {
        out.copy(PAL.wheatGold).lerp(PAL.wheatBright, (v - 0.84) * 5.0);
      } else {
        out.copy(PAL.basaltDark).lerp(PAL.basaltDust, Math.abs(v - 0.45) * 1.4);
      }
    },
    { hash: rng(), subType: 4, gradT: 0.5, groundY: -0.46 }
  );
  // Twin square stone socket lugs (*ansae*) at the hourglass waist
  catillusBatch.addChamferedBlock(
    0,
    0.27,
    0,
    0.44,
    0.13,
    0.13,
    0,
    0,
    0,
    0.01,
    PAL.basaltDark,
    PAL.basaltDust,
    { hash: rng(), subType: 4, gradT: 0.5, groundY: -0.46 }
  );
  // Pegged oak side uprights, overhead crossbeam & twin projecting push-bars (r <= 0.45m inside minX=-0.62!)
  for (const sx of [-0.24, 0.24]) {
    catillusBatch.addChamferedBlock(
      sx,
      0.43,
      0,
      0.06,
      0.42,
      0.075,
      0,
      0,
      0,
      0.008,
      PAL.oakDark,
      PAL.oakLight,
      { hash: rng(), subType: 0, gradT: 0.6, groundY: -0.46 }
    );
  }
  catillusBatch.addChamferedBlock(
    0,
    0.62,
    0,
    0.58,
    0.065,
    0.075,
    0,
    0,
    0,
    0.008,
    PAL.oakDark,
    PAL.oakLight,
    { hash: rng(), subType: 0, gradT: 0.72, groundY: -0.46 }
  );
  // Twin horizontal push-bars (*vectes*)
  catillusBatch.addPoleBetween(
    -0.44,
    0.27,
    0,
    0.44,
    0.27,
    0,
    0.024,
    0.024,
    6,
    PAL.oakMid,
    PAL.ashWood,
    { hash: rng(), subType: 0, gradT: 0.5, groundY: -0.46 }
  );
  const catillusGeo = catillusBatch.build();
  disposables.push(catillusGeo);
  const catillusMesh = new THREE.Mesh(catillusGeo, stoneMat);
  catillusMesh.name = "Mola_Asinaria_Rotating_Catillus";
  catillusMesh.castShadow = true;
  catillusMesh.receiveShadow = true;
  molaRotorGroup.add(catillusMesh);
  group.add(molaRotorGroup);

  // 5C. EAST SIDE — Enriched Vaulted Roman Brick *Furnus* Beehive Bread Oven (derived from PISTRINUM_FURNUS_BOX!)
  const furnX = PISTRINUM_FURNUS_BOX.cx + 0.54;
  const furnZ = PISTRINUM_FURNUS_BOX.cz + 0.08;
  const podH = 0.68;
  const podTopY = pistFloorY + podH;

  // Coursed tufa & multi-rock stone podium (h = 0.68m) with dark arched firewood cubby facing West (-X)!
  stoneBatch.addChamferedBlock(
    furnX + 0.08,
    pistFloorY + (podH - 0.08) * 0.5,
    furnZ,
    0.82,
    podH - 0.08,
    0.96,
    0,
    0,
    0,
    0.022,
    PAL.tufaDark,
    PAL.tufaWarm,
    { hash: rng(), subType: 2, gradT: 0.25, groundY: pistFloorY }
  );
  // Coursed multi-rock corner quoins on the rear East & side podium corners (foreground in Pasture view!)
  for (const [qxOff, qzOff, sInit] of [
    [0.36, -0.36, 0],
    [0.36, 0.36, 2],
    [-0.38, -0.34, 1],
    [-0.38, 0.34, 3],
  ] as [number, number, number][]) {
    addCoursedAshlarPier(
      stoneBatch,
      furnX + qxOff,
      pistFloorY,
      furnZ + qzOff,
      podH - 0.08,
      3,
      0.25,
      0.28,
      0.020,
      pistFloorY,
      rng,
      sInit
    );
  }
  // Moulded travertine baking hearth slab overhanging slightly on top of podium
  stoneBatch.addChamferedBlock(
    furnX - 0.02,
    podTopY - 0.04,
    furnZ,
    1.10,
    0.09,
    1.04,
    0,
    0,
    0,
    0.018,
    PAL.limestoneShadow,
    PAL.travertineCream,
    { hash: rng(), subType: 3, gradT: 0.38, groundY: pistFloorY }
  );
  // Radial brick arch over the lower firewood cubby + stacked split oak firewood billets!
  addRadialArchVoussoirs(
    stoneBatch,
    furnX - 0.45,
    pistFloorY + 0.26,
    furnZ,
    -Math.PI * 0.5,
    0.20,
    0.30,
    0.14,
    9,
    PAL.brickDeep,
    PAL.brickWarm,
    5,
    pistFloorY,
    rng
  );
  const logOffsets: [number, number][] = [
    [0.08, -0.11],
    [0.08, 0.0],
    [0.08, 0.11],
    [0.17, -0.06],
    [0.17, 0.06],
    [0.25, 0.0],
  ];
  for (const [ly, lz] of logOffsets) {
    timberBatch.addPoleBetween(
      furnX - 0.49,
      pistFloorY + ly,
      furnZ + lz,
      furnX - 0.18,
      pistFloorY + ly,
      furnZ + lz,
      0.048,
      0.045,
      6,
      PAL.oakDark,
      PAL.ashWood,
      { hash: rng(), subType: 0, gradT: 0.15, groundY: pistFloorY }
    );
  }

  // Hemispherical Roman Red-Brick Beehive Dome + Stepped Tufa/Brick Waist Buttress Collar
  // + 5 Radial Roman Brick Arch Ribs + Hand-Troweled Cream-Ochre Limewash Plaster Patches!
  const domeCx = furnX + 0.04;
  const domeR = 0.48;
  const domeProfile: ProfileRing[] = [];
  for (let k = 0; k <= 14; k++) {
    const a = (k / 14) * Math.PI * 0.5;
    const brickStep = k < 13 && k % 2 === 1 ? 0.004 : 0.0;
    domeProfile.push([
      Math.cos(a) * domeR + brickStep,
      Math.sin(a) * domeR * 0.98,
      k % 2 === 1 ? 0.55 : 0.25,
    ]);
  }
  stoneBatch.addLatheProfile(
    domeCx,
    podTopY,
    furnZ,
    0,
    0,
    0,
    domeProfile,
    24,
    (u, v, _wx, wy, _wz, out) => {
      // Coursed Roman *lateres* brick beehive dome with pozzolana mortar bed lines!
      const mortarLine = Math.abs(((wy * 22.0) % 1 + 1) % 1 - 0.5);
      if (mortarLine > 0.39) {
        out.copy(PAL.mortarSand);
      } else {
        const brickVar = Math.sin(u * Math.PI * 16.0 + Math.floor(wy * 22.0) * 2.1) * 0.5 + 0.5;
        out.copy(PAL.brickDeep).lerp(PAL.brickToasted, 0.25 + 0.55 * brickVar + 0.2 * v);
      }
    },
    { hash: rng(), subType: 5, gradT: 0.62, groundY: pistFloorY }
  );

  // 2-Tier Stepped Coursed Tufa & Roman Brick Waist Buttress Collar around the lower dome
  // (Leaving the West -X oven mouth arc open!)
  const collarBlocks = 12;
  for (let cb = 0; cb < collarBlocks; cb++) {
    // Sweep from -0.74*PI around East (0) to +0.74*PI (skipping West PI where mouth opens)
    const f = (cb + 0.5) / collarBlocks;
    const ang = THREE.MathUtils.lerp(-0.73 * Math.PI, 0.73 * Math.PI, f);
    const ca = Math.cos(ang);
    const sa = Math.sin(ang);
    const yawRadOut = Math.atan2(ca, sa);

    // Tier 1: Lower chunky Campanian tufa & limestone waist collar blocks
    const rT1 = domeR + 0.032;
    const subT1 = (cb % 2 === 0 ? 2 : 0) as 0 | 2;
    const { cBot: cB1, cTop: cT1 } = pickQuarryStoneColors(subT1, rng);
    stoneBatch.addChamferedBlock(
      domeCx + ca * rT1,
      podTopY + 0.062,
      furnZ + sa * rT1,
      0.19,
      0.124,
      0.095,
      yawRadOut,
      -0.08,
      0,
      0.015,
      cB1,
      cT1,
      { hash: rng(), subType: subT1, gradT: 0.44, groundY: pistFloorY }
    );

    // Tier 2: Stepped-in toasted Roman *lateres* brick belt course above the tufa collar
    const angStagger = ang + (cb % 2 === 0 ? 0.04 : -0.04);
    const ca2 = Math.cos(angStagger);
    const sa2 = Math.sin(angStagger);
    const rT2 = domeR * 0.96 + 0.022;
    stoneBatch.addChamferedBlock(
      domeCx + ca2 * rT2,
      podTopY + 0.165,
      furnZ + sa2 * rT2,
      0.175,
      0.082,
      0.085,
      Math.atan2(ca2, sa2),
      -0.22,
      0,
      0.011,
      PAL.brickDeep,
      PAL.brickToasted,
      { hash: rng(), subType: 5, gradT: 0.52, groundY: pistFloorY }
    );
  }

  // 5 Radial Roman Brick Arch Ribs + Stepped Waist Buttress Spurs sweeping up to a Brick Crown Ring!
  const ribAzimuths = [-0.54 * Math.PI, -0.27 * Math.PI, 0.0, 0.27 * Math.PI, 0.54 * Math.PI];
  for (let ri = 0; ri < ribAzimuths.length; ri++) {
    const az = ribAzimuths[ri];
    const ca = Math.cos(az);
    const sa = Math.sin(az);
    const yawOut = Math.atan2(ca, sa);
    // Projecting stepped masonry buttress spur at the dome waist (crisp silhouette in Pasture view!)
    stoneBatch.addChamferedBlock(
      domeCx + ca * (domeR + 0.055),
      podTopY + 0.095,
      furnZ + sa * (domeR + 0.055),
      0.115,
      0.19,
      0.11,
      yawOut,
      -0.16,
      0,
      0.014,
      PAL.tufaDark,
      PAL.brickWarm,
      { hash: rng(), subType: ri % 2 === 0 ? 5 : 2, gradT: 0.46, groundY: pistFloorY }
    );

    // 6 stepped radial Roman brick rib voussoirs climbing the meridian arc to the crown!
    for (let ks = 0; ks < 6; ks++) {
      const elev = THREE.MathUtils.lerp(0.36, 1.32, (ks + 0.5) / 6);
      const rArc = domeR + 0.014;
      const horizR = Math.cos(elev) * rArc;
      const vertY = podTopY + Math.sin(elev) * domeR * 0.98;
      stoneBatch.addChamferedBlock(
        domeCx + ca * horizR,
        vertY,
        furnZ + sa * horizR,
        0.078 - ks * 0.004,
        0.042,
        0.088,
        yawOut,
        elev - Math.PI * 0.5,
        0,
        0.008,
        PAL.brickDeep,
        ks % 2 === 0 ? PAL.brickToasted : PAL.brickWarm,
        { hash: rng(), subType: 5, gradT: 0.58 + ks * 0.06, edgeMask: 0.48, groundY: pistFloorY }
      );
    }
  }
  // Coursed brick crown collar ring at the beehive apex
  stoneBatch.addLatheProfile(
    domeCx,
    podTopY + domeR * 0.955,
    furnZ,
    0,
    0,
    0,
    [
      [0.145, 0.0, 0.85],
      [0.155, 0.028, 0.92],
      [0.105, 0.042, 0.85],
      [0.0, 0.045, 0.4],
    ],
    12,
    (_u, v, _wx, _wy, _wz, out) => out.copy(PAL.brickDeep).lerp(PAL.brickToasted, v),
    { hash: rng(), subType: 5, gradT: 0.92, groundY: pistFloorY }
  );

  // Hand-Troweled Cream-Ochre Limewash Plaster Patches over the terracotta brick dome
  // (Seated snugly between the radial brick ribs so brick courses & ribs peek through!)
  const plasterPatchAngles = [-0.405 * Math.PI, -0.135 * Math.PI, 0.135 * Math.PI, 0.405 * Math.PI];
  for (let pi = 0; pi < plasterPatchAngles.length; pi++) {
    const pAz = plasterPatchAngles[pi];
    for (let band = 0; band < 2; band++) {
      const elev = band === 0 ? 0.62 + (pi % 2) * 0.06 : 0.98 - (pi % 2) * 0.05;
      const ca = Math.cos(pAz);
      const sa = Math.sin(pAz);
      const rSurf = domeR + 0.006;
      const px = domeCx + ca * Math.cos(elev) * rSurf;
      const py = podTopY + Math.sin(elev) * domeR * 0.98;
      const pz = furnZ + sa * Math.cos(elev) * rSurf;
      plasterBatch.addSpheroid(
        px,
        py,
        pz,
        band === 0 ? 0.135 : 0.105,
        0.022,
        band === 0 ? 0.125 : 0.098,
        Math.atan2(ca, sa),
        PAL.plasterCreamLow,
        PAL.plasterOchre,
        { hash: rng(), subType: 0, gradT: 0.68 + band * 0.14, groundY: pistFloorY },
        "low",
        (vx, vy, vz, out) => {
          // Curve gently onto the spherical dome tangent!
          const tilt = elev - Math.PI * 0.5;
          const cyT = vy * Math.cos(tilt) - vz * Math.sin(tilt);
          const czT = vy * Math.sin(tilt) + vz * Math.cos(tilt);
          out.set(vx, cyT, czT);
        }
      );
    }
  }

  // Projecting West (-X) oven mouth tunnel (*praefurnium*) + radial brick-voussoir arch + dark chamber interior!
  const mouthX = furnX - 0.40;
  sharedUniforms.uFurnusMouth.value.set(mouthX - 0.03, podTopY + 0.25, furnZ);
  stoneBatch.addBox(
    mouthX + 0.10,
    podTopY + 0.14,
    furnZ,
    0.20,
    0.26,
    0.34,
    0,
    0,
    0,
    PAL.charcoalBlack,
    PAL.charcoalBlack,
    { hash: rng(), subType: 4, gradT: 0.45, groundY: pistFloorY }
  );
  for (const sz of [-0.21, 0.21]) {
    stoneBatch.addChamferedBlock(
      mouthX,
      podTopY + 0.11,
      furnZ + sz,
      0.16,
      0.22,
      0.10,
      0,
      0,
      0,
      0.01,
      PAL.brickDeep,
      PAL.brickWarm,
      { hash: rng(), subType: 5, gradT: 0.45, groundY: pistFloorY }
    );
  }
  addRadialArchVoussoirs(
    stoneBatch,
    mouthX - 0.02,
    podTopY + 0.20,
    furnZ,
    -Math.PI * 0.5,
    0.16,
    0.27,
    0.16,
    9,
    new THREE.Color("#3b231d"), // hearth-soot darkened inner voussoir soffit!
    PAL.brickToasted,
    5,
    pistFloorY,
    rng
  );

  // Flickering warm hearth coals glowing inside the oven chamber + cozy PointLight!
  for (let c = 0; c < 10; c++) {
    const czOff = (rng() - 0.5) * 0.24;
    const cxOff = rng() * 0.16;
    furnusCoalBatch.addSpheroid(
      mouthX + 0.06 + cxOff,
      podTopY + 0.03 + rng() * 0.025,
      furnZ + czOff,
      0.042,
      0.024,
      0.042,
      rng() * 3,
      new THREE.Color("#8d2b0c"),
      new THREE.Color("#f3952c"),
      { hash: rng(), subType: 0, gradT: 0.5, groundY: pistFloorY }
    );
  }
  const furnusLight = new THREE.PointLight("#f2822a", 0.50, 2.75, 2.0);
  furnusLight.position.set(mouthX - 0.08, podTopY + 0.16, furnZ);
  group.add(furnusLight);

  // Short terracotta smoke chimney rising above the front oven hood (soot-kissed rim)!
  const furnusFlueX = mouthX + 0.06;
  const furnusFlueTopY = podTopY + 0.78;
  sharedUniforms.uFurnusFlueTop.value.set(furnusFlueX, furnusFlueTopY, furnZ);
  terraBatch.addLatheProfile(
    furnusFlueX,
    podTopY + 0.43,
    furnZ,
    0,
    0,
    0,
    [
      [0.095, 0.0, 0.7],
      [0.082, 0.30, 0.5],
      [0.105, 0.34, 0.92],
      [0.065, 0.35, 0.6],
    ],
    12,
    (_u, v, _wx, _wy, _wz, out) =>
      out.copy(PAL.terraSienna).lerp(new THREE.Color("#4e312a"), v * 0.65),
    { hash: rng(), subType: 0, gradT: 0.9, groundY: pistFloorY }
  );

  // Long-handled wooden baker's peel (*pala*) leaning neatly against the oven podium!
  timberBatch.addChamferedBlock(
    furnX - 0.52,
    pistFloorY + 0.16,
    furnZ + 0.44,
    0.022,
    0.28,
    0.21,
    0.15,
    0,
    -0.22,
    0.004,
    PAL.oakMid,
    PAL.boxwoodGold,
    { hash: rng(), subType: 0, gradT: 0.25, groundY: pistFloorY }
  );
  timberBatch.addPoleBetween(
    furnX - 0.50,
    pistFloorY + 0.28,
    furnZ + 0.44,
    furnX - 0.32,
    pistFloorY + 1.18,
    furnZ + 0.38,
    0.015,
    0.013,
    6,
    PAL.ashWood,
    PAL.boxwoodGold,
    { hash: rng(), subType: 0, gradT: 0.6, groundY: pistFloorY }
  );

  // Open rolled-collar burlap flour sack + Small Oak Baker's Table stacked with 5 *Panis Quadratus* loaves!
  // Derived strictly from PISTRINUM_FURNUS_BOX so everything sits cleanly inside the nudged basalt pad!
  const bTabX = PISTRINUM_FURNUS_BOX.cx - 0.10;
  const bTabZ = PISTRINUM_FURNUS_BOX.cz - 0.44;
  const bTabH = 0.62;
  timberBatch.addChamferedBlock(
    bTabX,
    pistFloorY + bTabH - 0.022,
    bTabZ,
    0.52,
    0.044,
    0.36,
    0,
    0,
    0,
    0.008,
    PAL.oakMid,
    PAL.ashWood,
    { hash: rng(), subType: 0, gradT: 0.4, groundY: pistFloorY }
  );
  for (const lx of [-0.20, 0.20]) {
    for (const lz of [-0.13, 0.13]) {
      timberBatch.addPoleBetween(
        bTabX + lx,
        pistFloorY,
        bTabZ + lz,
        bTabX + lx,
        pistFloorY + bTabH - 0.03,
        bTabZ + lz,
        0.024,
        0.022,
        5,
        PAL.oakDark,
        PAL.oakMid,
        { hash: rng(), subType: 0, gradT: 0.25, groundY: pistFloorY }
      );
    }
  }
  // 5 Plump 8-Wedge-Scored Golden-Crust Pompeian *Panis Quadratus* Round Loaves stacked on the table!
  const loafBaseY = pistFloorY + bTabH;
  const loafSpots: [number, number, number][] = [
    [bTabX - 0.12, loafBaseY, bTabZ - 0.06],
    [bTabX + 0.11, loafBaseY, bTabZ - 0.05],
    [bTabX - 0.08, loafBaseY, bTabZ + 0.09],
    [bTabX + 0.12, loafBaseY, bTabZ + 0.08],
    [bTabX + 0.01, loafBaseY + 0.082, bTabZ + 0.01], // 5th loaf stacked on top!
  ];
  for (let l = 0; l < loafSpots.length; l++) {
    const [lx, ly, lz] = loafSpots[l];
    addPanisQuadratusLoaf(
      goodsBatch,
      lx,
      ly,
      lz,
      0.096,
      0.086,
      l * 0.48,
      pistFloorY,
      rng
    );
  }
  // Open burlap flour sack brimming with cream *farina* beside the baker's table!
  goodsBatch.addLatheProfile(
    PISTRINUM_FURNUS_BOX.cx - 0.12,
    pistFloorY,
    PISTRINUM_FURNUS_BOX.cz + 0.46,
    0.04,
    0.6,
    0,
    [
      [0.0, 0.0, 0.4],
      [0.145, 0.03, 0.5],
      [0.165, 0.18, 0.25],
      [0.148, 0.34, 0.4],
      [0.172, 0.39, 0.9], // rolled sack cuff!
      [0.135, 0.38, 0.5],
      [0.0, 0.42, 0.3], // heaped white-cream flour!
    ],
    12,
    (_u, v, _wx, _wy, _wz, out) => {
      if (v > 0.84) out.copy(PAL.flourCream);
      else out.copy(PAL.burlapLow).lerp(PAL.burlapHigh, v);
    },
    { hash: rng(), subType: 0, gradT: 0.3, groundY: pistFloorY }
  );

  // ==========================================================================
  // 6A. COMPITUM LARUM — Wayside Pedimented Crossroads Shrine
  //     (COMPITUM_SHRINE_SPOT: cx=-1.05, cz=-14.85, r=0.52, apronX=-1.78 facing West -X!)
  // ==========================================================================
  const shrX = COMPITUM_SHRINE_SPOT.cx;
  const shrZ = COMPITUM_SHRINE_SPOT.cz;
  const shrG = maxGroundInBox(shrX - 0.48, shrX + 0.48, shrZ - 0.48, shrZ + 0.48);
  const shrBaseY = shrG.maxY;

  // 2-Stepped Chamfered Limestone Base plunging -0.28m into terrain, facing West (-X) toward the road!
  stoneBatch.addChamferedBlock(
    shrX,
    0.5 * (shrBaseY + 0.11 + (shrG.minY - 0.28)),
    shrZ,
    0.86,
    shrBaseY + 0.11 - (shrG.minY - 0.28),
    0.82,
    0,
    0,
    0,
    0.02,
    PAL.tufaDark,
    PAL.limestoneSun,
    { hash: rng(), subType: 0, gradT: 0.12, groundY: shrBaseY }
  );
  stoneBatch.addChamferedBlock(
    shrX + 0.03,
    shrBaseY + 0.18,
    shrZ,
    0.72,
    0.14,
    0.68,
    0,
    0,
    0,
    0.018,
    PAL.limestoneShadow,
    PAL.travertineCream,
    { hash: rng(), subType: 0, gradT: 0.22, groundY: shrBaseY }
  );

  // Plastered *Aedicula* Pier + Miniature Pompeian-Red Tuscan Pilasters + Offering Ledge (*Mensa*)!
  const mensaY = shrBaseY + 0.86;
  plasterBatch.addChamferedBlock(
    shrX + 0.06,
    shrBaseY + 0.55,
    shrZ,
    0.54,
    0.60,
    0.56,
    0,
    0,
    0,
    0.015,
    PAL.pompeianRedLow,
    PAL.plasterCreamLow,
    { hash: rng(), subType: 0, gradT: 0.4, groundY: shrBaseY }
  );
  // Projecting limestone offering ledge (*mensa*) on West (-X) front
  stoneBatch.addChamferedBlock(
    shrX - 0.02,
    mensaY,
    shrZ,
    0.76,
    0.075,
    0.66,
    0,
    0,
    0,
    0.014,
    PAL.limestoneShadow,
    PAL.travertineCream,
    { hash: rng(), subType: 0, gradT: 0.52, groundY: shrBaseY }
  );

  // Upper *aedicula* housing with recessed dark arched niche on West (-X) face!
  const shrineEavesY = mensaY + 0.64;
  plasterBatch.addChamferedBlock(
    shrX + 0.14,
    mensaY + 0.33,
    shrZ,
    0.34,
    0.60,
    0.56,
    0,
    0,
    0,
    0.014,
    PAL.plasterCreamLow,
    PAL.plasterCreamHigh,
    { hash: rng(), subType: 0, gradT: 0.72, groundY: shrBaseY }
  );
  for (const sz of [-0.21, 0.21]) {
    plasterBatch.addChamferedBlock(
      shrX - 0.04,
      mensaY + 0.33,
      shrZ + sz,
      0.20,
      0.58,
      0.14,
      0,
      0,
      0,
      0.01,
      PAL.plasterCreamLow,
      PAL.plasterCreamHigh,
      { hash: rng(), subType: 0, gradT: 0.72, groundY: shrBaseY }
    );
    // Miniature Pompeian-red Tuscan pilasters flanking the West niche!
    plasterBatch.addChamferedBlock(
      shrX - 0.14,
      mensaY + 0.31,
      shrZ + sz,
      0.065,
      0.52,
      0.075,
      0,
      0,
      0,
      0.008,
      PAL.pompeianRedLow,
      PAL.pompeianRedHigh,
      { hash: rng(), subType: 0, gradT: 0.74, groundY: shrBaseY }
    );
    stoneBatch.addChamferedBlock(
      shrX - 0.14,
      mensaY + 0.59,
      shrZ + sz,
      0.088,
      0.045,
      0.098,
      0,
      0,
      0,
      0.008,
      PAL.limestoneShadow,
      PAL.travertineCream,
      { hash: rng(), subType: 0, gradT: 0.82, groundY: shrBaseY }
    );
  }
  addRadialArchVoussoirs(
    stoneBatch,
    shrX - 0.09,
    mensaY + 0.40,
    shrZ,
    -Math.PI * 0.5,
    0.13,
    0.20,
    0.12,
    7,
    PAL.limestoneShadow,
    PAL.travertineCream,
    0,
    shrBaseY,
    rng
  );

  // Classical Triangular 6-Swatch Terracotta-Tiled Pediment crowning the *Aedicula*!
  stoneBatch.addChamferedBlock(
    shrX + 0.02,
    shrineEavesY,
    shrZ,
    0.66,
    0.06,
    0.68,
    0,
    0,
    0,
    0.012,
    PAL.limestoneShadow,
    PAL.travertineCream,
    { hash: rng(), subType: 0, gradT: 0.88, groundY: shrBaseY }
  );
  addEastWestSaggingGableRoof(
    terraBatch,
    timberBatch,
    shrX - 0.30,
    shrX + 0.34,
    shrZ,
    0.31,
    shrineEavesY + 0.03,
    0.22,
    0.06,
    0.07,
    0.016,
    shrBaseY,
    rng,
    0.032
  );

  // Twin Bronze/Ochre Dancing *Lares Compitales* Figurines with raised *Rhyton* Drinking Horns inside Niche!
  for (const lSide of [-0.075, 0.075]) {
    const lx = shrX - 0.03;
    const lz = shrZ + lSide;
    const ly = mensaY + 0.04;
    // Small stone pedestal + short billowing bronze tunic + torso + head + raised *rhyton* horn!
    stoneBatch.addChamferedBlock(
      lx,
      ly + 0.018,
      lz,
      0.055,
      0.036,
      0.055,
      0,
      0,
      0,
      0.004,
      PAL.limestoneShadow,
      PAL.travertineCream,
      { hash: rng(), subType: 0, gradT: 0.55, groundY: shrBaseY }
    );
    ironBatch.addLatheProfile(
      lx,
      ly + 0.036,
      lz,
      0,
      0,
      0,
      [
        [0.016, 0.0, 0.5],
        [0.032, 0.065, 0.7], // flaring dancing tunic!
        [0.020, 0.125, 0.4],
        [0.025, 0.175, 0.5],
        [0.011, 0.195, 0.5],
        [0.019, 0.225, 0.4], // head
        [0.0, 0.245, 0.6],
      ],
      9,
      (_u, v, _wx, _wy, _wz, out) =>
        out.copy(PAL.bronzeShadow).lerp(PAL.bronzeGold, v),
      { hash: rng(), subType: 1, gradT: 0.68, groundY: shrBaseY }
    );
    // Raised outer arm holding a curved bronze *rhyton* horn aloft!
    const hornSign = lSide < 0 ? -1 : 1;
    ironBatch.addTube(
      [
        new THREE.Vector3(lx, ly + 0.18, lz + hornSign * 0.02),
        new THREE.Vector3(lx - 0.02, ly + 0.25, lz + hornSign * 0.045),
        new THREE.Vector3(lx - 0.01, ly + 0.30, lz + hornSign * 0.03),
      ],
      [0.007, 0.008, 0.015],
      5,
      (_t, _a, out) => out.copy(PAL.bronzeGold),
      { hash: rng(), subType: 1, gradT: 0.72, groundY: shrBaseY }
    );
  }

  // Offerings on the *Mensa* Ledge: Sculpted Pinecone, Tied Wheat Sheaf, Red-Slip *Patera* Bowl & Oil Lamp!
  // 1) Sculpted upright stone/terracotta pinecone
  terraBatch.addLatheProfile(
    shrX - 0.24,
    mensaY + 0.038,
    shrZ + 0.16,
    0,
    0,
    0,
    [
      [0.028, 0.0, 0.8],
      [0.042, 0.04, 0.4],
      [0.036, 0.085, 0.45],
      [0.016, 0.12, 0.6],
      [0.0, 0.135, 0.8],
    ],
    9,
    (_u, v, _wx, _wy, _wz, out) => out.copy(PAL.terraSienna).lerp(PAL.terraOchre, v),
    { hash: rng(), subType: 0, gradT: 0.58, groundY: shrBaseY }
  );
  // 2) Tied golden wheat sheaf (*primitiae*)
  goodsBatch.addPoleBetween(
    shrX - 0.22,
    mensaY + 0.052,
    shrZ - 0.06,
    shrX - 0.26,
    mensaY + 0.068,
    shrZ + 0.09,
    0.026,
    0.034,
    6,
    PAL.strawPale,
    PAL.wheatBright,
    { hash: rng(), subType: 1, gradT: 0.56, groundY: shrBaseY }
  );
  // 3) Shallow ceramic *patera* libation bowl
  terraBatch.addLatheProfile(
    shrX - 0.24,
    mensaY + 0.038,
    shrZ - 0.17,
    0,
    0,
    0,
    [
      [0.032, 0.0, 0.8],
      [0.062, 0.028, 0.92],
      [0.048, 0.026, 0.5],
      [0.0, 0.012, 0.3],
    ],
    10,
    (_u, v, _wx, _wy, _wz, out) => out.copy(PAL.pompeianRedLow).lerp(PAL.terraApricot, v),
    { hash: rng(), subType: 1, gradT: 0.56, groundY: shrBaseY }
  );
  // 4) Warm Roman terracotta oil lamp (*lucerna*, Met Museum #241662) + amber wick glow core & PointLight!
  const lampX = shrX - 0.29;
  const lampZ = shrZ - 0.02;
  const lampY = mensaY + 0.038;
  terraBatch.addSpheroid(
    lampX,
    lampY + 0.018,
    lampZ,
    0.046,
    0.020,
    0.036,
    0,
    PAL.terraSienna,
    PAL.terraOchre,
    { hash: rng(), subType: 1, gradT: 0.56, groundY: shrBaseY }
  );
  furnusCoalBatch.addSpheroid(
    lampX - 0.038,
    lampY + 0.034,
    lampZ,
    0.011,
    0.018,
    0.011,
    0,
    new THREE.Color("#d96518"),
    new THREE.Color("#f6b448"),
    { hash: rng(), subType: 0, gradT: 0.6, groundY: shrBaseY }
  );
  const shrineLampLight = new THREE.PointLight("#f39a3e", 0.0, 2.6, 2.0);
  shrineLampLight.position.set(lampX - 0.08, lampY + 0.12, lampZ);
  group.add(shrineLampLight);

  // Draped *Vittae* Wool-and-Blossom Catenary Festoon Garland across the Shrine Frieze!
  const garPts: THREE.Vector3[] = [];
  const garRad: number[] = [];
  for (let k = 0; k <= 10; k++) {
    const f = k / 10;
    const gz = THREE.MathUtils.lerp(shrZ - 0.28, shrZ + 0.28, f);
    const sag = Math.sin(f * Math.PI) * 0.11;
    garPts.push(new THREE.Vector3(shrX - 0.19, shrineEavesY - 0.03 - sag, gz));
    garRad.push(0.022 + 0.010 * Math.sin(f * Math.PI));
  }
  goodsBatch.addTube(
    garPts,
    garRad,
    6,
    (t, _a, out) => {
      const band = Math.sin(t * Math.PI * 9.0);
      if (band > 0.55) out.copy(PAL.ribbonCrimson);
      else if (band < -0.55) out.copy(PAL.ribbonSaffron);
      else out.copy(PAL.laurelDeep).lerp(PAL.laurelLit, Math.sin(t * Math.PI));
    },
    { hash: rng(), subType: 2, gradT: 0.85, groundY: shrBaseY }
  );

  // ==========================================================================
  // 6B. APIARIUM — Two-Tiered Roman Beehive Shelter & 6 Woven-Osier Alvearia
  //     (APIARIUM_BOX: cx=-9.25, cz=0.85, minX=-10.12..maxX=-8.38, minZ=0.28..maxZ=1.42, apronZ=-0.22)
  // ==========================================================================
  const apiG = maxGroundInBox(
    APIARIUM_BOX.minX,
    APIARIUM_BOX.maxX,
    APIARIUM_BOX.minZ,
    APIARIUM_BOX.maxZ
  );
  const apiBaseY = apiG.maxY;

  // Recessed stone gravel plinth curb (-0.28m below lowest slope!) + 4 dressed limestone corner pad-stones
  stoneBatch.addChamferedBlock(
    APIARIUM_BOX.cx,
    0.5 * (apiBaseY + 0.06 + (apiG.minY - 0.28)),
    APIARIUM_BOX.cz,
    APIARIUM_BOX.maxX - APIARIUM_BOX.minX - 0.04,
    apiBaseY + 0.06 - (apiG.minY - 0.28),
    APIARIUM_BOX.maxZ - APIARIUM_BOX.minZ - 0.04,
    0,
    0,
    0,
    0.02,
    PAL.tufaDark,
    PAL.limestoneShadow,
    { hash: rng(), subType: 2, gradT: 0.1, groundY: apiBaseY }
  );

  // Two-tiered open cedar/oak timber stand + pitched terracotta *tegulae* shelter roof!
  const apiPostXs = [APIARIUM_BOX.minX + 0.11, APIARIUM_BOX.maxX - 0.11];
  const apiPostZs = [APIARIUM_BOX.minZ + 0.11, APIARIUM_BOX.maxZ - 0.11];
  const apiEavesY = apiBaseY + 1.38;
  for (const px of apiPostXs) {
    for (const pz of apiPostZs) {
      stoneBatch.addChamferedBlock(
        px,
        apiBaseY + 0.10,
        pz,
        0.18,
        0.10,
        0.18,
        0,
        0,
        0,
        0.012,
        PAL.limestoneShadow,
        PAL.limestoneSun,
        { hash: rng(), subType: 0, gradT: 0.15, groundY: apiBaseY }
      );
      timberBatch.addChamferedBlock(
        px,
        apiBaseY + 0.76,
        pz,
        0.095,
        1.24,
        0.095,
        0,
        0,
        0,
        0.01,
        PAL.oakDark,
        PAL.oakLight,
        { hash: rng(), subType: 0, gradT: 0.5, groundY: apiBaseY }
      );
    }
  }
  // North (+Z) weatherboarding windbreak (Varro III.16: shelter hives from cold North wind!)
  timberBatch.addChamferedBlock(
    APIARIUM_BOX.cx,
    apiBaseY + 0.80,
    APIARIUM_BOX.maxZ - 0.08,
    APIARIUM_BOX.maxX - APIARIUM_BOX.minX - 0.16,
    1.12,
    0.036,
    0,
    0,
    0,
    0.008,
    PAL.oakDark,
    PAL.oakMid,
    { hash: rng(), subType: 0, gradT: 0.55, groundY: apiBaseY }
  );

  const hiveShelfYs = [apiBaseY + 0.42, apiBaseY + 0.88];
  const hiveFrontPositions: THREE.Vector3[] = [];
  for (let tier = 0; tier < 2; tier++) {
    const sy = hiveShelfYs[tier];
    timberBatch.addChamferedBlock(
      APIARIUM_BOX.cx,
      sy,
      APIARIUM_BOX.cz,
      APIARIUM_BOX.maxX - APIARIUM_BOX.minX - 0.10,
      0.048,
      0.76,
      0,
      0,
      0,
      0.008,
      PAL.oakDark,
      PAL.oakLight,
      { hash: rng(), subType: 0, gradT: 0.35 + tier * 0.25, groundY: apiBaseY }
    );

    // 3 Horizontal Cylindrical Woven-Osier & Cork-Bark Roman *Alvearia* Beehives per tier (6 total)!
    for (let hIdx = 0; hIdx < 3; hIdx++) {
      const hx = APIARIUM_BOX.cx + (hIdx - 1) * 0.48;
      const hy = sy + 0.175;
      const hz = APIARIUM_BOX.cz - 0.02;
      const isCork = (tier + hIdx) % 2 === 1;
      // Horizontal cylinder along Z (pitch = PI/2 so v=0 is North rear, v=1 is South -Z flight front!)
      timberBatch.addLatheProfile(
        hx,
        hy,
        hz + 0.31,
        -Math.PI * 0.5,
        0,
        0,
        [
          [0.0, 0.0, 0.5],
          [0.145, 0.02, 0.8],
          [0.165, 0.14, 0.3],
          [0.168, 0.31, 0.25],
          [0.165, 0.48, 0.3],
          [0.145, 0.60, 0.85],
          [0.0, 0.62, 0.5],
        ],
        14,
        (_u, v, _wx, _wy, _wz, out) => {
          const band = Math.sin(v * Math.PI * 14.0) * 0.5 + 0.5;
          if (isCork) {
            out.copy(PAL.corkBark).lerp(PAL.wickerDark, band * 0.6);
          } else {
            out.copy(PAL.wickerDark).lerp(PAL.wickerGold, band * 0.8);
          }
        },
        { hash: rng(), subType: 2, gradT: 0.45 + tier * 0.2, groundY: apiBaseY }
      );
      // Tiny South (-Z) oak alighting board + dark circular flight-hole (*foramen*)!
      const frontZ = hz - 0.31;
      timberBatch.addBox(
        hx,
        hy - 0.055,
        frontZ - 0.03,
        0.11,
        0.016,
        0.07,
        0,
        0,
        0,
        PAL.oakMid,
        PAL.boxwoodGold,
        { hash: rng(), subType: 0, gradT: 0.5, groundY: apiBaseY }
      );
      timberBatch.addSpheroid(
        hx,
        hy - 0.028,
        frontZ - 0.004,
        0.024,
        0.022,
        0.010,
        0,
        PAL.charcoalBlack,
        PAL.charcoalBlack,
        { hash: rng(), subType: 0, gradT: 0.5, groundY: apiBaseY }
      );
      hiveFrontPositions.push(new THREE.Vector3(hx, hy - 0.02, frontZ - 0.08));
    }
  }

  addEastWestSaggingGableRoof(
    terraBatch,
    timberBatch,
    APIARIUM_BOX.minX + 0.04,
    APIARIUM_BOX.maxX - 0.04,
    APIARIUM_BOX.cz,
    (APIARIUM_BOX.maxZ - APIARIUM_BOX.minZ) * 0.5 - 0.04,
    apiEavesY,
    0.36,
    0.10,
    0.12,
    0.036,
    apiBaseY,
    rng,
    0.048
  );

  // 2 Glazed Terracotta Honey Jars (*Urcei Mellarii*) with tied linen covers beneath the lower shelf!
  for (const jxOff of [-0.32, 0.28]) {
    terraBatch.addLatheProfile(
      APIARIUM_BOX.cx + jxOff,
      apiBaseY + 0.06,
      APIARIUM_BOX.minZ + 0.24,
      0,
      0,
      0,
      [
        [0.0, 0.0, 0.4],
        [0.068, 0.015, 0.8],
        [0.102, 0.11, 0.25],
        [0.095, 0.20, 0.3],
        [0.062, 0.25, 0.6],
        [0.076, 0.275, 0.9],
        [0.0, 0.285, 0.5],
      ],
      11,
      (_u, v, _wx, _wy, _wz, out) => {
        if (v > 0.86) out.copy(PAL.flourCream);
        else out.copy(PAL.terraRusset).lerp(PAL.wheatGold, v * 0.55);
      },
      { hash: rng(), subType: 1, gradT: 0.2, groundY: apiBaseY }
    );
  }

  // ==========================================================================
  // 6C. PLAUSTRUM — Parked Roman 2-Wheeled Harvest Ox-Cart
  //     (PLAUSTRUM_CART_BOX: cx=-8.55, cz=-11.75, minX=-9.45..maxX=-7.65, minZ=-12.28..maxZ=-11.22)
  // ==========================================================================
  const axleX = -8.86;
  const cartZ = PLAUSTRUM_CART_BOX.cz; // -11.75
  const wheelR = 0.44;
  const wheelZLeft = cartZ - 0.41; // -12.16 (strictly inside minZ=-12.28)
  const wheelZRight = cartZ + 0.41; // -11.34 (strictly inside maxZ=-11.22)
  const gWheelL = sampleGladeField(axleX, wheelZLeft).height;
  const gWheelR = sampleGladeField(axleX, wheelZRight).height;
  const axleY = 0.5 * (gWheelL + gWheelR) + wheelR - 0.012;

  // Twin Solid Tripartite Plank *Tympanum* Disc Wheels (r = 0.44m) + Forged Iron *Canthus* Tires + Hubs & Linchpins!
  for (const [wz, sideS, wGroundY] of [
    [wheelZLeft, -1, gWheelL],
    [wheelZRight, 1, gWheelR],
  ] as [number, number, number][]) {
    const wy = wGroundY + wheelR - 0.012;
    // Solid tripartite oak disc (revolved along Z: pitch = PI/2)
    timberBatch.addLatheProfile(
      axleX,
      wy,
      wz - 0.032,
      Math.PI * 0.5,
      0,
      0,
      [
        [0.0, 0.0, 0.4],
        [wheelR - 0.018, 0.0, 0.85],
        [wheelR - 0.018, 0.064, 0.85],
        [0.0, 0.064, 0.4],
      ],
      20,
      (_u, _v, wx, _wy, _wz, out) => {
        // Subtle 3-plank seam lines across the *tympanum* disc!
        const seam = Math.abs(Math.abs(wx - axleX) - 0.145);
        if (seam < 0.012) out.copy(PAL.oakDark);
        else out.copy(PAL.oakMid).lerp(PAL.oakLight, 0.45);
      },
      { hash: rng(), subType: 0, gradT: 0.35, groundY: wGroundY }
    );
    // Twin transverse iron/oak *luna* tie-battens clamping the 3 planks together
    for (const bOff of [-0.19, 0.19]) {
      ironBatch.addBox(
        axleX,
        wy + bOff,
        wz + sideS * 0.036,
        0.58,
        0.038,
        0.016,
        0,
        0,
        0,
        PAL.ironDark,
        PAL.ironBurnished,
        { hash: rng(), subType: 0, gradT: 0.35, edgeMask: 0.85, groundY: wGroundY }
      );
    }
    // Forged wrought-iron outer *canthus* tire rim!
    ironBatch.addLatheProfile(
      axleX,
      wy,
      wz - 0.035,
      Math.PI * 0.5,
      0,
      0,
      [
        [wheelR - 0.022, 0.0, 0.9],
        [wheelR, 0.0, 0.95],
        [wheelR, 0.070, 0.95],
        [wheelR - 0.022, 0.070, 0.9],
      ],
      22,
      (_u, _v, _wx, _wy, _wz, out) => out.copy(PAL.ironDark).lerp(PAL.ironBurnished, 0.5),
      { hash: rng(), subType: 0, gradT: 0.35, edgeMask: 0.9, groundY: wGroundY }
    );
    // Projecting turned wooden axle hub (*modiolus*) + forged iron linchpin!
    timberBatch.addPoleBetween(
      axleX,
      wy,
      wz,
      axleX,
      wy,
      wz + sideS * 0.105,
      0.088,
      0.068,
      10,
      PAL.oakDark,
      PAL.oakLight,
      { hash: rng(), subType: 0, gradT: 0.38, groundY: wGroundY }
    );
    ironBatch.addBox(
      axleX,
      wy,
      wz + sideS * 0.092,
      0.022,
      0.16,
      0.018,
      0,
      0,
      0,
      PAL.ironDark,
      PAL.ironBurnished,
      { hash: rng(), subType: 0, gradT: 0.4, edgeMask: 0.9, groundY: wGroundY }
    );
  }

  // Heavy Oak Axle Tree, Tilted Chassis Bed & Angled Slatted Harvest Side-Rails (*Crates*)!
  const cartTiltZ = -0.11; // slight forward nose-down rest onto the draught-pole prop!
  timberBatch.addPoleBetween(
    axleX,
    axleY,
    wheelZLeft,
    axleX,
    axleY,
    wheelZRight,
    0.055,
    0.055,
    8,
    PAL.oakDark,
    PAL.oakMid,
    { hash: rng(), subType: 0, gradT: 0.35, groundY: gWheelL }
  );
  const bedCx = -8.88;
  const bedY = axleY + 0.095;
  timberBatch.addChamferedBlock(
    bedCx,
    bedY,
    cartZ,
    1.04,
    0.075,
    0.68,
    0,
    0,
    cartTiltZ,
    0.01,
    PAL.oakDark,
    PAL.oakLight,
    { hash: rng(), subType: 0, gradT: 0.45, groundY: gWheelL }
  );
  // Splayed slatted harvest rails (*crates*) along North & South sides + rear tailgate
  for (const sideS of [-1, 1]) {
    const rz = cartZ + sideS * 0.35;
    for (let st = 0; st < 4; st++) {
      const sx = bedCx - 0.44 + st * 0.29;
      const syBase = bedY + (sx - bedCx) * Math.sin(cartTiltZ);
      timberBatch.addPoleBetween(
        sx,
        syBase + 0.02,
        rz,
        sx,
        syBase + 0.38,
        rz + sideS * 0.06,
        0.022,
        0.019,
        5,
        PAL.oakDark,
        PAL.oakMid,
        { hash: rng(), subType: 0, gradT: 0.55, groundY: gWheelL }
      );
    }
    for (const rh of [0.16, 0.34]) {
      timberBatch.addChamferedBlock(
        bedCx,
        bedY + rh,
        rz + sideS * (rh * 0.15),
        1.04,
        0.032,
        0.024,
        0,
        0,
        cartTiltZ,
        0.004,
        PAL.oakMid,
        PAL.ashWood,
        { hash: rng(), subType: 0, gradT: 0.6, groundY: gWheelL }
      );
    }
  }

  // Harvest Cargo heaped in the Plaustrum: Golden Straw Bed, 3 Plump Tied Grain Sacks & 2 Strapped Amphorae!
  goodsBatch.addSpheroid(
    bedCx,
    bedY + 0.10,
    cartZ,
    0.46,
    0.11,
    0.30,
    0.1,
    PAL.strawPale,
    PAL.wheatBright,
    { hash: rng(), subType: 1, gradT: 0.55, groundY: gWheelL }
  );
  addBurlapGrainSack(goodsBatch, bedCx - 0.22, bedY + 0.04, cartZ - 0.11, 0.84, 0.12, 0.4, gWheelL, rng);
  addBurlapGrainSack(goodsBatch, bedCx - 0.18, bedY + 0.04, cartZ + 0.12, 0.80, -0.10, 1.8, gWheelL, rng);
  addBurlapGrainSack(goodsBatch, bedCx + 0.14, bedY + 0.02, cartZ - 0.09, 0.78, 0.18, 0.9, gWheelL, rng);
  addRomanAmphora(terraBatch, timberBatch, goodsBatch, bedCx + 0.16, bedY + 0.02, cartZ + 0.13, 0.64, true, false, 0.22, 0.6, rng);
  addRomanAmphora(terraBatch, timberBatch, goodsBatch, bedCx - 0.02, bedY + 0.12, cartZ + 0.04, 0.60, false, false, 0.45, 1.3, rng);

  // Forward-Resting Oak Draught Pole (*Temo*) propped on a Wooden Rest + Carved Twin-Bow Ox-Yoke (*Iugum*)!
  // Kept strictly inside maxX = -7.65 (pole tip at x = -7.70)!
  const poleTipX = -7.70;
  const propX = -7.94;
  const propG = sampleGladeField(propX, cartZ).height;
  const poleTipY = propG + 0.34;
  timberBatch.addPoleBetween(
    bedCx + 0.38,
    bedY - 0.04,
    cartZ,
    poleTipX,
    poleTipY,
    cartZ,
    0.045,
    0.034,
    7,
    PAL.oakDark,
    PAL.oakLight,
    { hash: rng(), subType: 0, gradT: 0.4, groundY: propG }
  );
  // Forked wooden prop-leg supporting the draught pole
  const propTopY = THREE.MathUtils.lerp(
    bedY - 0.04,
    poleTipY,
    (propX - (bedCx + 0.38)) / (poleTipX - (bedCx + 0.38))
  );
  for (const szOff of [-0.08, 0.08]) {
    timberBatch.addPoleBetween(
      propX,
      propG - 0.03,
      cartZ + szOff,
      propX,
      propTopY,
      cartZ,
      0.022,
      0.019,
      5,
      PAL.oakDark,
      PAL.oakMid,
      { hash: rng(), subType: 0, gradT: 0.25, groundY: propG }
    );
  }
  // Carved Twin-Bow Wooden Ox-Yoke (*Iugum*) across the tip of the *temo*!
  const yokeX = -7.74;
  const yokePts: THREE.Vector3[] = [];
  const yokeRad: number[] = [];
  for (let k = 0; k <= 12; k++) {
    const f = k / 12;
    const yz = THREE.MathUtils.lerp(cartZ - 0.38, cartZ + 0.38, f);
    // Double scalloped neck-arches for a team of 2 oxen!
    const archLift = Math.abs(Math.sin((f - 0.5) * Math.PI * 2.0)) * 0.055;
    yokePts.push(new THREE.Vector3(yokeX, poleTipY + 0.045 + archLift, yz));
    yokeRad.push(0.032 - 0.008 * Math.abs(f - 0.5));
  }
  timberBatch.addTube(
    yokePts,
    yokeRad,
    6,
    (_t, _a, out) => out.copy(PAL.oakMid).lerp(PAL.boxwoodGold, 0.45),
    { hash: rng(), subType: 0, gradT: 0.45, groundY: propG }
  );
  // Bentwood U-shaped ox neck-bows (*subiugia*) hanging beneath left & right yoke arches
  for (const bowZ of [cartZ - 0.20, cartZ + 0.20]) {
    const bowPts: THREE.Vector3[] = [];
    for (let k = 0; k <= 6; k++) {
      const a = (k / 6) * Math.PI;
      bowPts.push(
        new THREE.Vector3(
          yokeX,
          poleTipY + 0.05 - Math.sin(a) * 0.14,
          bowZ + Math.cos(a) * 0.085
        )
      );
    }
    timberBatch.addTube(
      bowPts,
      [0.012, 0.013, 0.013, 0.014, 0.013, 0.013, 0.012],
      5,
      (_t, _a, out) => out.copy(PAL.ashWood),
      { hash: rng(), subType: 0, gradT: 0.4, groundY: propG }
    );
  }
  ironBatch.addBox(
    yokeX,
    poleTipY + 0.04,
    cartZ,
    0.065,
    0.075,
    0.065,
    0,
    0,
    0,
    PAL.ironDark,
    PAL.ironBurnished,
    { hash: rng(), subType: 0, gradT: 0.45, edgeMask: 0.9, groundY: propG }
  );

  // ==========================================================================
  // 6D. 48 PLUMP 3D VELVETY BRYOPHYTE MOSS CUSHIONS (`Outbuildings_Moss_Cushions`)
  //     Multi-lobe squashed pillows across lower roof eaves, steps, pier plinths,
  //     dwarf walls, tower plinth, Furnus podium, Apiarium roof & Compitum pediment!
  // ==========================================================================
  // A. Horreum eaves (4), East approach step cheek-curbs (3) & suspensurae pier plinths (5) = 12
  const horEaveDropY = horEavesY - (0.24 / horHalfZ) * horRidgeRise + 0.068;
  for (const [mx, mz] of [
    [HORREUM_BOX.minX + 0.35, HORREUM_BOX.cz - (horHalfZ + 0.16)],
    [HORREUM_BOX.maxX - 0.55, HORREUM_BOX.cz - (horHalfZ + 0.17)],
    [HORREUM_BOX.minX + 0.65, HORREUM_BOX.cz + (horHalfZ + 0.16)],
    [HORREUM_BOX.maxX - 0.32, HORREUM_BOX.cz + (horHalfZ + 0.17)],
  ]) {
    addMossCushionCluster(mossBatch, mx, horEaveDropY, mz, 0.92 + rng() * 0.22, horG.maxY, rng, 0.15);
  }
  for (const [mx, my, mz] of [
    [HORREUM_BOX.maxX + 0.18, eastStepG + totalRise * 0.56, HORREUM_BOX.cz - 0.62],
    [HORREUM_BOX.maxX + 0.34, eastStepG + totalRise * 0.24, HORREUM_BOX.cz + 0.62],
    [HORREUM_BOX.maxX + 0.40, eastStepG + 0.05, HORREUM_BOX.cz - 0.56],
  ]) {
    addMossCushionCluster(mossBatch, mx, my, mz, 0.78 + rng() * 0.18, eastStepG, rng);
  }
  for (const [px, pz] of [
    [pierXs[0], pierZs[0]],
    [pierXs[0], pierZs[2]],
    [pierXs[0], pierZs[3]],
    [pierXs[1], pierZs[0]],
    [pierXs[1], pierZs[3]],
  ]) {
    const pG = sampleGladeField(px, pz).height;
    addMossCushionCluster(
      mossBatch,
      px + (px < HORREUM_BOX.cx ? -0.15 : 0.15),
      pG + 0.045,
      pz + (pz < HORREUM_BOX.cz ? -0.12 : 0.12),
      0.86 + rng() * 0.20,
      pG,
      rng
    );
  }

  // B. Turris Granaria stepped limestone plinth (4) + conical roof eaves & hatch hood (3) = 7
  for (const pAng of [1.35, 2.45, -2.25, -1.18]) {
    const mr = siloR + 0.12;
    const mx = siloCx + Math.cos(pAng) * mr;
    const mz = siloCz + Math.sin(pAng) * mr;
    addMossCushionCluster(mossBatch, mx, siloWallBaseY - 0.005, mz, 0.90 + rng() * 0.24, siloG.maxY, rng);
  }
  for (const rAng of [1.85, -1.72]) {
    const er = coneBaseR - 0.06;
    addMossCushionCluster(
      mossBatch,
      siloCx + Math.cos(rAng) * er,
      siloEavesY + 0.095,
      siloCz + Math.sin(rAng) * er,
      0.88 + rng() * 0.18,
      siloG.maxY,
      rng
    );
  }
  addMossCushionCluster(
    mossBatch,
    hatchX + outDx * 0.22 - outDz * 0.20,
    hatchY + 0.44,
    hatchZ + outDz * 0.22 + outDx * 0.20,
    0.72,
    siloG.maxY,
    rng
  );

  // C. Torcularium roof eaves (4), pier bases (3) & North/West dwarf wall coping (3) = 10
  const torcHalfZ = (TORCULARIUM_BOX.maxZ - TORCULARIUM_BOX.minZ) * 0.5;
  const torcEaveDropY = torcEavesY + 0.08 - (0.22 / torcHalfZ) * torcRidgeRise + 0.064;
  for (const [mx, mz] of [
    [TORCULARIUM_BOX.minX + 0.42, TORCULARIUM_BOX.cz - (torcHalfZ + 0.15)],
    [TORCULARIUM_BOX.maxX - 0.48, TORCULARIUM_BOX.cz - (torcHalfZ + 0.15)],
    [TORCULARIUM_BOX.minX + 0.58, TORCULARIUM_BOX.cz + (torcHalfZ + 0.15)],
    [TORCULARIUM_BOX.maxX - 0.38, TORCULARIUM_BOX.cz + (torcHalfZ + 0.15)],
  ]) {
    addMossCushionCluster(mossBatch, mx, torcEaveDropY, mz, 0.90 + rng() * 0.20, torcFloorY, rng, 0.14);
  }
  for (const [px, pz, ox, oz] of [
    [torcPierXs[0], torcPierZs[0], -0.14, -0.12],
    [torcPierXs[1], torcPierZs[0], 0.14, -0.12],
    [torcPierXs[1], torcPierZs[1], 0.14, 0.12],
  ]) {
    addMossCushionCluster(mossBatch, px + ox, torcFloorY + 0.16, pz + oz, 0.84 + rng() * 0.18, torcFloorY, rng);
  }
  for (const [mx, my, mz] of [
    [TORCULARIUM_BOX.cx - 0.68, torcFloorY + rearWallH + 0.01, TORCULARIUM_BOX.maxZ - 0.14],
    [TORCULARIUM_BOX.cx + 0.72, torcFloorY + rearWallH + 0.01, TORCULARIUM_BOX.maxZ - 0.14],
    [TORCULARIUM_BOX.minX + 0.14, torcFloorY + 0.965, TORCULARIUM_BOX.cz + 0.36],
  ]) {
    addMossCushionCluster(mossBatch, mx, my, mz, 0.82 + rng() * 0.18, torcFloorY, rng);
  }

  // D. Fabrica West low roof eaves (4) & outer tufa masonry wall base (2) = 6
  for (let fe = 0; fe < 4; fe++) {
    const fz = FABRICA_BOX.minZ + 0.12 + (fe / 3) * (FABRICA_BOX.maxZ - FABRICA_BOX.minZ - 0.24);
    addMossCushionCluster(
      mossBatch,
      FABRICA_BOX.minX - 0.10,
      fabFloorY + fabRearH + 0.065,
      fz,
      0.86 + rng() * 0.20,
      fabFloorY,
      rng,
      0.12
    );
  }
  addMossCushionCluster(
    mossBatch,
    FABRICA_BOX.minX + 0.04,
    fabFloorY + 0.04,
    FABRICA_BOX.minZ + 0.18,
    0.85,
    fabFloorY,
    rng
  );
  addMossCushionCluster(
    mossBatch,
    FABRICA_BOX.minX + 0.04,
    fabFloorY + 0.04,
    FABRICA_BOX.maxZ - 0.18,
    0.88,
    fabFloorY,
    rng
  );

  // E. Furnus podium base & waist collar (3) + Pistrinum basalt pad / mill base (2) = 5
  for (const [mx, my, mz] of [
    [furnX + 0.44, pistFloorY + 0.04, furnZ - 0.36],
    [furnX + 0.46, pistFloorY + 0.04, furnZ + 0.32],
    [furnX + 0.16, podTopY + 0.015, furnZ - 0.45],
    [millX - 0.34, pistFloorY + 0.035, millZ - 0.28],
    [PISTRINUM_FURNUS_BOX.minX - 0.48, pistFloorY + 0.025, PISTRINUM_FURNUS_BOX.maxZ - 0.06],
  ]) {
    addMossCushionCluster(mossBatch, mx, my, mz, 0.78 + rng() * 0.18, pistFloorY, rng);
  }

  // F. Apiarium shelter roof eaves (3) & shaded NW stone curb (1) = 4
  const apiHalfZ = (APIARIUM_BOX.maxZ - APIARIUM_BOX.minZ) * 0.5 - 0.04;
  const apiEaveDropY = apiEavesY - (0.12 / apiHalfZ) * 0.36 + 0.052;
  for (const [mx, mz] of [
    [APIARIUM_BOX.minX + 0.28, APIARIUM_BOX.cz - (apiHalfZ + 0.08)],
    [APIARIUM_BOX.maxX - 0.30, APIARIUM_BOX.cz + (apiHalfZ + 0.08)],
    [APIARIUM_BOX.cx - 0.12, APIARIUM_BOX.cz + (apiHalfZ + 0.08)],
  ]) {
    addMossCushionCluster(mossBatch, mx, apiEaveDropY, mz, 0.76 + rng() * 0.16, apiBaseY, rng);
  }
  addMossCushionCluster(
    mossBatch,
    APIARIUM_BOX.minX + 0.12,
    apiBaseY + 0.065,
    APIARIUM_BOX.maxZ - 0.08,
    0.82,
    apiBaseY,
    rng
  );

  // G. Compitum Larum crossroads shrine pediment (2) & stepped limestone base (2) = 4
  addMossCushionCluster(mossBatch, shrX + 0.06, shrineEavesY + 0.065, shrZ - 0.30, 0.68, shrBaseY, rng);
  addMossCushionCluster(mossBatch, shrX - 0.08, shrineEavesY + 0.065, shrZ + 0.30, 0.66, shrBaseY, rng);
  addMossCushionCluster(mossBatch, shrX + 0.34, shrBaseY + 0.115, shrZ - 0.32, 0.76, shrBaseY, rng);
  addMossCushionCluster(mossBatch, shrX + 0.32, shrBaseY + 0.115, shrZ + 0.34, 0.74, shrBaseY, rng);

  // ==========================================================================
  // FINALIZE MERGED STATIC ARCHITECTURAL MESHES
  // ==========================================================================
  const addMergedMesh = (
    name: string,
    batch: OutbuildingBatch,
    mat: THREE.Material,
    castShadow = true,
    receiveShadow = true
  ): THREE.Mesh => {
    const geo = batch.build();
    disposables.push(geo);
    const mesh = new THREE.Mesh(geo, mat);
    mesh.name = name;
    mesh.castShadow = castShadow;
    mesh.receiveShadow = receiveShadow;
    group.add(mesh);
    return mesh;
  };

  addMergedMesh("Outbuildings_Masonry_Stone", stoneBatch, stoneMat);
  addMergedMesh("Outbuildings_Limewash_Plaster", plasterBatch, plasterMat);
  addMergedMesh("Outbuildings_Terracotta", terraBatch, terracottaMat);
  addMergedMesh("Outbuildings_Aged_Timber", timberBatch, timberMat);
  addMergedMesh("Outbuildings_Moss_Cushions", mossBatch, mossMat);
  addMergedMesh("Outbuildings_Forged_Iron_Bronze", ironBatch, ironMat);
  addMergedMesh("Outbuildings_Organic_Goods", goodsBatch, goodsMat);
  addMergedMesh("Outbuildings_Liquids_Oil_Water", liquidBatch, liquidMat, false, true);
  addMergedMesh("Fabrica_Forge_Embers", forgeEmberBatch, forgeEmberMat, false, false);
  addMergedMesh("Furnus_Oven_Coals", furnusCoalBatch, furnusCoalMat, false, false);

  // ==========================================================================
  // 7A. DREAMY FEATHERED GOUACHE WISP RIBBON SMOKE (`Outbuildings_Smoke_Wisps`)
  //     28 camera-facing stretched billboard puffs (14 Fabrica Forge + 14 Furnus Oven)
  // ==========================================================================
  const smokeCount = 28;
  const smokeGeo = new THREE.PlaneGeometry(1.0, 1.0);
  const smokeSeeds = new Float32Array(smokeCount);
  const smokeSource = new Float32Array(smokeCount);
  const smokePhase = new Float32Array(smokeCount);
  for (let i = 0; i < smokeCount; i++) {
    smokeSeeds[i] = (i % 14) / 14;
    smokeSource[i] = i < 14 ? 0.0 : 1.0;
    smokePhase[i] = rng() * Math.PI * 2;
  }
  smokeGeo.setAttribute("aSmokeSeed", new THREE.InstancedBufferAttribute(smokeSeeds, 1));
  smokeGeo.setAttribute("aSmokeSource", new THREE.InstancedBufferAttribute(smokeSource, 1));
  smokeGeo.setAttribute("aSmokePhase", new THREE.InstancedBufferAttribute(smokePhase, 1));

  const puffMap = createSoftPuffTexture();
  const smokeMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: {
      uPuffMap: { value: puffMap },
      uTime: sharedUniforms.uTime,
      uWind: sharedUniforms.uWind,
      uForgeFlueTop: sharedUniforms.uForgeFlueTop,
      uFurnusFlueTop: sharedUniforms.uFurnusFlueTop,
      uSunColor: sharedUniforms.uSunColor,
      uSkyHorizon: sharedUniforms.uSkyHorizon,
      uSunIntensity: sharedUniforms.uSunIntensity,
    },
    vertexShader: /* glsl */ `
      attribute float aSmokeSeed;
      attribute float aSmokeSource;
      attribute float aSmokePhase;
      uniform float uTime;
      uniform float uWind;
      uniform vec3 uForgeFlueTop;
      uniform vec3 uFurnusFlueTop;
      varying vec2 vUv;
      varying float vAlpha;

      void main() {
        vUv = uv;
        bool isFurnus = aSmokeSource > 0.5;
        vec3 origin = isFurnus ? uFurnusFlueTop : uForgeFlueTop;
        float rate = isFurnus ? 0.105 : 0.120;
        float life = fract(aSmokeSeed + uTime * rate);

        float windEff = clamp(uWind, 0.30, 2.0);
        float curlA = sin(life * 6.1 + aSmokePhase + uTime * 0.68);
        float curlB = cos(life * 4.7 + aSmokePhase * 1.37 - uTime * 0.56);
        float riseH = isFurnus ? 2.05 : 2.35;

        // S-curling upward wind drift matching the main Domus villa chimney!
        float lifeSafe = max(life, 1e-4);
        vec3 worldCenter = origin + vec3(
          pow(lifeSafe, 1.28) * 1.22 * windEff + curlA * (0.045 + life * 0.26),
          0.04 + life * riseH,
          -pow(lifeSafe, 1.22) * 0.44 * windEff + curlB * (0.045 + life * 0.22)
        );
        worldCenter = (modelMatrix * vec4(worldCenter, 1.0)).xyz;

        float scaleX = mix(isFurnus ? 0.17 : 0.19, isFurnus ? 0.68 : 0.78, pow(lifeSafe, 0.84));
        float scaleY = 1.48 * scaleX;
        float roll = (fract(aSmokePhase * 0.3183) - 0.5) * 0.42 + sin(life * 3.4 + aSmokePhase) * 0.24;
        float cr = cos(roll);
        float sr = sin(roll);

        vec2 localStretched = vec2(position.x * scaleX, position.y * scaleY);
        vec2 rolled = vec2(
          localStretched.x * cr - localStretched.y * sr,
          localStretched.x * sr + localStretched.y * cr
        );

        vec3 camRight = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]);
        vec3 camUp = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);
        vec3 wp = worldCenter + camRight * rolled.x + camUp * rolled.y;

        float fadeTail = max(1.0 - smoothstep(0.32, 1.0, life), 0.0);
        vAlpha = smoothstep(0.0, 0.22, life) * (fadeTail > 0.0 ? pow(fadeTail, 1.25) : 0.0);
        gl_Position = projectionMatrix * viewMatrix * vec4(wp, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform sampler2D uPuffMap;
      uniform vec3 uSunColor;
      uniform vec3 uSkyHorizon;
      uniform float uSunIntensity;
      varying vec2 vUv;
      varying float vAlpha;

      void main() {
        vec4 puffTex = texture2D(uPuffMap, vUv);
        vec2 radialUv = (vUv - 0.5) * 2.0;
        float rBase = clamp(1.0 - dot(radialUv, radialUv), 0.0, 1.0);
        float radialFeather = rBase > 0.0 ? pow(rBase, 1.65) : 0.0;
        float wispMask = puffTex.a * radialFeather;
        if (wispMask < 0.002) discard;

        float day = clamp(uSunIntensity / 3.0, 0.24, 1.05);
        vec3 smokeTint =
          mix(vec3(0.92, 0.87, 0.84), uSkyHorizon, 0.35) * day +
          uSunColor * 0.08 * day;
        gl_FragColor = vec4(smokeTint, wispMask * vAlpha * 0.19);
      }
    `,
  });
  disposables.push(smokeGeo, smokeMat, puffMap);

  const smokeInst = new THREE.InstancedMesh(smokeGeo, smokeMat, smokeCount);
  smokeInst.name = "Outbuildings_Smoke_Wisps";
  smokeInst.frustumCulled = false;
  const smokeIdent = new THREE.Matrix4();
  for (let i = 0; i < smokeCount; i++) {
    smokeInst.setMatrixAt(i, smokeIdent);
  }
  smokeInst.instanceMatrix.needsUpdate = true;
  group.add(smokeInst);

  // ==========================================================================
  // 7B. INSTANCED APIARIUM HONEYBEES (24 Sunlit Golden-and-Umber Bees in Figure-8 Loops!)
  // ==========================================================================
  const beeCount = 24;
  const beeGeo = createHoneybeeGeometry();
  const beeMat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.72,
    metalness: 0.0,
  });
  beeMat.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      "#include <dithering_fragment>",
      `#include <dithering_fragment>\ngl_FragColor.a = 0.25;`
    );
  };
  disposables.push(beeGeo, beeMat);

  const beeInst = new THREE.InstancedMesh(beeGeo, beeMat, beeCount);
  beeInst.name = "Apiarium_Honeybees";
  beeInst.frustumCulled = false;
  beeInst.castShadow = false;
  beeInst.receiveShadow = false;
  beeInst.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  group.add(beeInst);

  interface BeeOrbitSpec {
    anchor: THREE.Vector3;
    rx: number;
    ry: number;
    rz: number;
    speed: number;
    phase: number;
    scale: number;
  }
  const beeSpecs: BeeOrbitSpec[] = [];
  for (let i = 0; i < beeCount; i++) {
    const hiveAnchor = hiveFrontPositions[i % hiveFrontPositions.length];
    beeSpecs.push({
      anchor: new THREE.Vector3(
        hiveAnchor.x + (rng() - 0.5) * 0.14,
        hiveAnchor.y + (rng() - 0.4) * 0.16,
        hiveAnchor.z - 0.12 - rng() * 0.34
      ),
      rx: 0.12 + rng() * 0.18,
      ry: 0.05 + rng() * 0.08,
      rz: 0.10 + rng() * 0.16,
      speed: 1.55 + rng() * 0.95,
      phase: rng() * Math.PI * 2,
      scale: 0.88 + rng() * 0.28,
    });
  }

  scene.add(group);

  // Reusable scratch objects for zero-allocation per-frame updates
  const tmpPos = new THREE.Vector3();
  const tmpScale = new THREE.Vector3();
  const tmpEuler = new THREE.Euler();
  const tmpQuat = new THREE.Quaternion();
  const tmpMat = new THREE.Matrix4();

  // ==========================================================================
  // LIVE FREEZE-SAFE PER-FRAME UPDATE (100% deterministic function of `elapsed`)
  // ==========================================================================
  function update(
    elapsed: number,
    windStrength: number,
    atmo: AtmosphereState
  ): void {
    sharedUniforms.uTime.value = elapsed;
    sharedUniforms.uWind.value = windStrength;
    sharedUniforms.uSunDir.value.copy(atmo.sunDirection);
    sharedUniforms.uSunColor.value.copy(atmo.sunColor);
    sharedUniforms.uSkyTop.value.copy(atmo.skyTopColor);
    sharedUniforms.uSkyHorizon.value.copy(atmo.skyHorizonColor);
    sharedUniforms.uSunIntensity.value = atmo.sunIntensity;

    const windClamped = Math.min(2.0, Math.max(0.0, windStrength));

    // 1. Horreum Hoist Rope & Grain Sack gentle pendulum sway in the breeze
    const swayAmp = 0.022 + 0.032 * windClamped;
    hoistPivotGroup.rotation.z = Math.sin(elapsed * 1.45 + 0.4) * swayAmp;
    hoistPivotGroup.rotation.x = Math.cos(elapsed * 1.12 + 1.1) * swayAmp * 0.65;

    // 2. Torcularium Rotary *Trapetum* Olive Mill: smooth orbital rotation + true planetary wheel roll!
    const trapOrbit = elapsed * 0.62;
    trapetumRotorGroup.rotation.y = trapOrbit;
    const wheelSpin = -trapOrbit * (0.20 / 0.235);
    orbisMeshes[0].rotation.x = wheelSpin;
    orbisMeshes[1].rotation.x = -wheelSpin;

    // 3. Torcularium Great *Prelum* Lever Beam & *Coclea* Screw gentle pressing cycle
    const pressWave = Math.sin(elapsed * 0.88);
    cocleaGroup.rotation.y = pressWave * 1.35;
    prelumPivotGroup.rotation.z = -0.024 + pressWave * 0.015;

    // 4. Fabrica Blacksmith Forge breathing embers & concertina bellows pump!
    const duskGlowBoost =
      1.0 +
      0.25 *
        Math.max(
          clamp01((atmo.timeOfDay - 0.78) / 0.10),
          clamp01((atmo.lanternFactor - 0.35) / 0.65)
        );
    const bellowsPump = 0.5 + 0.5 * Math.sin(elapsed * 2.15);
    bellowsPivotGroup.rotation.x = -0.18 * bellowsPump;
    const forgePulse =
      0.44 + 0.22 * Math.sin(elapsed * 2.15 - 0.5) + 0.06 * Math.sin(elapsed * 6.7);
    forgeEmberMat.emissiveIntensity =
      forgePulse * (0.82 + 0.35 * atmo.lanternFactor);
    forgeLight.intensity =
      (0.32 + 0.68 * atmo.lanternFactor) *
      (0.85 + 0.25 * bellowsPump) *
      duskGlowBoost;

    // 5. Pistrinum Pompeian Hourglass *Mola Asinaria* steady rotation & *Furnus* cozy hearth flicker!
    molaRotorGroup.rotation.y = elapsed * 0.48;
    const ovenFlicker =
      0.92 + 0.08 * Math.sin(elapsed * 5.3 + 1.2) + 0.05 * Math.cos(elapsed * 8.9);
    furnusCoalMat.emissiveIntensity =
      (0.36 + 0.42 * atmo.lanternFactor) * ovenFlicker;
    furnusLight.intensity =
      (0.28 + 0.82 * atmo.lanternFactor) * ovenFlicker * duskGlowBoost;

    // 6. Compitum Larum Wayside Shrine terracotta oil lamp (glows warmly at Sunset & * 1.25 at Dusk!)
    shrineLampLight.intensity =
      atmo.lanternFactor *
      0.78 *
      (0.94 + 0.06 * Math.sin(elapsed * 4.6 + 2.3)) *
      duskGlowBoost;

    // 7. 24 Apiarium Honeybees orbiting lazily in figure-8 Lissajous loops during daytime!
    const dayActivity = clamp01((atmo.sunIntensity - 0.18) / 1.1);
    for (let i = 0; i < beeCount; i++) {
      const b = beeSpecs[i];
      if (dayActivity < 0.02) {
        // Bees tuck inside their warm woven *alvearia* hives at night!
        tmpPos.set(b.anchor.x, b.anchor.y, b.anchor.z + 0.22);
        tmpScale.set(0.0001, 0.0001, 0.0001);
        tmpQuat.identity();
        tmpMat.compose(tmpPos, tmpQuat, tmpScale);
        beeInst.setMatrixAt(i, tmpMat);
        continue;
      }

      const t = elapsed * b.speed + b.phase;
      const amp = 0.35 + 0.65 * dayActivity;
      // Smooth 3D figure-8 Lissajous trajectory: x = sin(t), z = sin(2t)*0.5, y = cos(1.3t)
      const ox = Math.sin(t) * b.rx * amp;
      const oy = Math.sin(t * 1.35 + b.phase) * b.ry * amp;
      const oz = Math.sin(t * 2.0) * b.rz * 0.65 * amp;

      // Exact analytic velocity vector (vx, vz) so every bee banks & faces along its flight path!
      const vx = Math.cos(t) * b.rx * amp;
      const vz = 2.0 * Math.cos(t * 2.0) * b.rz * 0.65 * amp;
      const yaw = Math.atan2(vx, vz);

      tmpPos.set(b.anchor.x + ox, b.anchor.y + oy, b.anchor.z + oz);
      tmpEuler.set(0.12, yaw, Math.sin(t * 2.0) * 0.18, "YXZ");
      tmpQuat.setFromEuler(tmpEuler);
      const sc = b.scale * (0.6 + 0.4 * dayActivity);
      tmpScale.set(sc, sc, sc);
      tmpMat.compose(tmpPos, tmpQuat, tmpScale);
      beeInst.setMatrixAt(i, tmpMat);
    }
    beeInst.instanceMatrix.needsUpdate = true;
  }

  function dispose(): void {
    scene.remove(group);
    for (const d of disposables) {
      d.dispose();
    }
  }

  return { group, update, dispose };
}
