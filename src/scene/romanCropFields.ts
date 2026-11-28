import * as THREE from "three";
import {
  FARM_FENCE_SEGMENTS,
  GOAT_ROCK_LEDGES,
  GRAIN_FIELD_BOUNDS,
  HEN_ARK_BOX,
  HORTUS_BEDS,
  PADDOCK_GATE,
  PADDOCK_MANGER_BOX,
  PADDOCK_TROUGH_BOX,
  PIG_WALLOW,
  SHEEP_MILKING_SPOT,
  THRESHING_FLOOR,
  VINEYARD_ROW_X,
  VINEYARD_ROW_Z_MIN,
  VINEYARD_Z_MAX,
  WATERFOWL_POND,
  WHEAT_STOOK_SPOTS,
  getPondWaterSurfaceY,
  samplePondEllipticalDist,
} from "./farmEstateLayout";
import { clamp01, fbm2D, mulberry32, sampleGladeField } from "./noise";
import type { AtmosphereState } from "./skyAndLighting";
import type { VillaAnchors } from "./villaEnhancer";

export interface PondSwimmerRipple {
  x: number;
  z: number;
  speed: number;
}

export interface RomanCropFieldsSystem {
  group: THREE.Group;
  update: (
    elapsed: number,
    windStrength: number,
    atmo: AtmosphereState,
    pondSwimmers?: PondSwimmerRipple[]
  ) => void;
  dispose: () => void;
}

const GLSL_AGRICULTURAL_NOISE = /* glsl */ `
  float agHash2(vec2 p) {
    p = fract(p * vec2(123.34, 456.21));
    p += dot(p, p + 45.32);
    return fract(p.x * p.y);
  }

  float agNoise2(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(agHash2(i), agHash2(i + vec2(1.0, 0.0)), f.x),
      mix(agHash2(i + vec2(0.0, 1.0)), agHash2(i + vec2(1.0, 1.0)), f.x),
      f.y
    );
  }

  float agFbmWind(vec2 p) {
    return agNoise2(p) * 0.62 + agNoise2(p * 2.13 + 5.7) * 0.38;
  }

  float agHash3(vec3 p) {
    p = fract(p * 0.3183099 + vec3(0.11, 0.23, 0.37));
    p *= 17.0;
    return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
  }

  float agNoise3(vec3 x) {
    vec3 i = floor(x);
    vec3 f = fract(x);
    f = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(
        mix(agHash3(i + vec3(0.0, 0.0, 0.0)), agHash3(i + vec3(1.0, 0.0, 0.0)), f.x),
        mix(agHash3(i + vec3(0.0, 1.0, 0.0)), agHash3(i + vec3(1.0, 1.0, 0.0)), f.x),
        f.y
      ),
      mix(
        mix(agHash3(i + vec3(0.0, 0.0, 1.0)), agHash3(i + vec3(1.0, 0.0, 1.0)), f.x),
        mix(agHash3(i + vec3(0.0, 1.0, 1.0)), agHash3(i + vec3(1.0, 1.0, 1.0)), f.x),
        f.y
      ),
      f.z
    );
  }
`;

type ColorEvalFn = (
  wx: number,
  wy: number,
  wz: number,
  lx: number,
  ly: number,
  lz: number,
  u: number,
  v: number,
  out: THREE.Color
) => void;

/**
 * High-speed static BufferGeometry accumulator supporting vertex colors, UVs,
 * curved 3D swept tubes, tapered poles, beveled boxes, spheroids, and sculpted quads.
 */
class GeometryBatch {
  private pos: number[] = [];
  private norm: number[] = [];
  private col: number[] = [];
  private uv: number[] = [];
  private idx: number[] = [];

  private readonly tmpV = new THREE.Vector3();
  private readonly tmpN = new THREE.Vector3();
  private readonly tmpA = new THREE.Vector3();
  private readonly tmpB = new THREE.Vector3();
  private readonly tmpC = new THREE.Color();
  private readonly normalMat = new THREE.Matrix3();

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
    u = 0.5,
    v = 0.5
  ): number {
    const id = this.pos.length / 3;
    this.pos.push(px, py, pz);
    this.norm.push(nx, ny, nz);
    this.col.push(c.r, c.g, c.b);
    this.uv.push(u, v);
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
    uv0: [number, number] = [0, 0],
    uv1: [number, number] = [1, 0],
    uv2: [number, number] = [0.5, 1]
  ): void {
    this.tmpA.subVectors(p1, p0);
    this.tmpB.subVectors(p2, p0);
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
      uv0[0],
      uv0[1]
    );
    const i1 = this.pushVertex(
      p1.x,
      p1.y,
      p1.z,
      this.tmpN.x,
      this.tmpN.y,
      this.tmpN.z,
      c1,
      uv1[0],
      uv1[1]
    );
    const i2 = this.pushVertex(
      p2.x,
      p2.y,
      p2.z,
      this.tmpN.x,
      this.tmpN.y,
      this.tmpN.z,
      c2,
      uv2[0],
      uv2[1]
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
    uv0: [number, number] = [0, 0],
    uv1: [number, number] = [1, 0],
    uv2: [number, number] = [1, 1],
    uv3: [number, number] = [0, 1]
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
      uv0[0],
      uv0[1]
    );
    const i1 = this.pushVertex(
      p1.x,
      p1.y,
      p1.z,
      this.tmpN.x,
      this.tmpN.y,
      this.tmpN.z,
      c1,
      uv1[0],
      uv1[1]
    );
    const i2 = this.pushVertex(
      p2.x,
      p2.y,
      p2.z,
      this.tmpN.x,
      this.tmpN.y,
      this.tmpN.z,
      c2,
      uv2[0],
      uv2[1]
    );
    const i3 = this.pushVertex(
      p3.x,
      p3.y,
      p3.z,
      this.tmpN.x,
      this.tmpN.y,
      this.tmpN.z,
      c3,
      uv3[0],
      uv3[1]
    );
    this.idx.push(i0, i1, i2, i0, i2, i3);
  }

  addGeometry(
    geo: THREE.BufferGeometry,
    matrix: THREE.Matrix4,
    colorOrFn: THREE.Color | ColorEvalFn,
    disposeSource = false
  ): void {
    const pAttr = geo.getAttribute("position") as THREE.BufferAttribute;
    const nAttr = geo.getAttribute("normal") as THREE.BufferAttribute | undefined;
    const uAttr = geo.getAttribute("uv") as THREE.BufferAttribute | undefined;
    this.normalMat.getNormalMatrix(matrix);

    const base = this.pos.length / 3;
    const isColorObj = colorOrFn instanceof THREE.Color;

    for (let i = 0; i < pAttr.count; i++) {
      const lx = pAttr.getX(i);
      const ly = pAttr.getY(i);
      const lz = pAttr.getZ(i);
      this.tmpV.set(lx, ly, lz).applyMatrix4(matrix);

      if (nAttr) {
        this.tmpN
          .set(nAttr.getX(i), nAttr.getY(i), nAttr.getZ(i))
          .applyMatrix3(this.normalMat)
          .normalize();
      } else {
        this.tmpN.set(0, 1, 0);
      }

      const u = uAttr ? uAttr.getX(i) : 0.5;
      const v = uAttr ? uAttr.getY(i) : 0.5;

      if (isColorObj) {
        this.tmpC.copy(colorOrFn);
      } else {
        colorOrFn(
          this.tmpV.x,
          this.tmpV.y,
          this.tmpV.z,
          lx,
          ly,
          lz,
          u,
          v,
          this.tmpC
        );
      }

      this.pushVertex(
        this.tmpV.x,
        this.tmpV.y,
        this.tmpV.z,
        this.tmpN.x,
        this.tmpN.y,
        this.tmpN.z,
        this.tmpC,
        u,
        v
      );
    }

    const index = geo.getIndex();
    if (index) {
      const arr = index.array;
      for (let k = 0; k < arr.length; k++) {
        this.idx.push(base + arr[k]);
      }
    } else {
      for (let k = 0; k < pAttr.count; k++) {
        this.idx.push(base + k);
      }
    }

    if (disposeSource) {
      geo.dispose();
    }
  }

  /**
   * Sweeps a 3D circular/polygonal tube along a sequence of world points with variable radius.
   */
  addTube(
    points: THREE.Vector3[],
    radii: number[],
    radialSegs: number,
    colorAtT: (t: number, ringAngle: number, out: THREE.Color) => void,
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
        // Project previous normal orthogonal to new tangent for twist-free framing
        normal
          .copy(prevNormal)
          .addScaledVector(tangent, -prevNormal.dot(tangent));
        if (normal.lengthSq() < 1e-6) {
          normal
            .set(-tangent.y, tangent.x, tangent.z)
            .addScaledVector(tangent, -tangent.z)
            .normalize();
        } else {
          normal.normalize();
        }
      }
      prevNormal.copy(normal);
      binormal.crossVectors(tangent, normal).normalize();

      const r = radii[Math.min(i, radii.length - 1)];
      const t = i / (nPts - 1);
      const ringStart = this.vertexCount;
      ringBases.push(ringStart);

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
          t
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
      if (radii[0] > 0.0015) {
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
          0
        );
        const r0 = ringBases[0];
        for (let s = 0; s < radialSegs; s++) {
          const sn = (s + 1) % radialSegs;
          this.idx.push(cStart, r0 + sn, r0 + s);
        }
      }
      if (radii[radii.length - 1] > 0.0015) {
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
          1
        );
        const rLast = ringBases[nPts - 1];
        for (let s = 0; s < radialSegs; s++) {
          const sn = (s + 1) % radialSegs;
          this.idx.push(cEnd, rLast + s, rLast + sn);
        }
      }
    }
  }

  addOrientedBox(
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
    colTop: THREE.Color
  ): void {
    const box = SHARED_UNIT_BOX;
    const mat = TEMP_MAT4;
    TEMP_EULER.set(pitch, yaw, roll, "YXZ");
    TEMP_QUAT.setFromEuler(TEMP_EULER);
    TEMP_POS.set(cx, cy, cz);
    TEMP_SCALE.set(sx, sy, sz);
    mat.compose(TEMP_POS, TEMP_QUAT, TEMP_SCALE);
    this.addGeometry(box, mat, (_wx, _wy, _wz, _lx, ly, _lz, _u, _v, out) => {
      out.copy(colBottom).lerp(colTop, clamp01(ly + 0.5));
    });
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
    capTop = true
  ): void {
    const p0 = new THREE.Vector3(ax, ay, az);
    const p1 = new THREE.Vector3(bx, by, bz);
    this.addTube(
      [p0, p1],
      [rBottom, rTop],
      segs,
      (t, _ang, out) => {
        out.copy(colBottom).lerp(colTop, t);
      },
      capTop
    );
  }

  addSpheroid(
    cx: number,
    cy: number,
    cz: number,
    rx: number,
    ry: number,
    rz: number,
    yaw: number,
    colorFn: ColorEvalFn,
    detail: "low" | "med" = "low"
  ): void {
    const src = detail === "med" ? SHARED_SPHERE_MED : SHARED_SPHERE_LOW;
    TEMP_EULER.set(0, yaw, 0);
    TEMP_QUAT.setFromEuler(TEMP_EULER);
    TEMP_POS.set(cx, cy, cz);
    TEMP_SCALE.set(rx, ry, rz);
    TEMP_MAT4.compose(TEMP_POS, TEMP_QUAT, TEMP_SCALE);
    this.addGeometry(src, TEMP_MAT4, colorFn);
  }

  build(): THREE.BufferGeometry {
    const geo = new THREE.BufferGeometry();
    if (this.pos.length === 0) {
      geo.setAttribute(
        "position",
        new THREE.BufferAttribute(new Float32Array([0, -100, 0, 0, -100, 0, 0, -100, 0]), 3)
      );
      geo.setAttribute(
        "normal",
        new THREE.BufferAttribute(new Float32Array([0, 1, 0, 0, 1, 0, 0, 1, 0]), 3)
      );
      geo.setAttribute(
        "color",
        new THREE.BufferAttribute(new Float32Array([0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5]), 3)
      );
      geo.setAttribute(
        "uv",
        new THREE.BufferAttribute(new Float32Array([0, 0, 1, 0, 0, 1]), 2)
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

const SHARED_UNIT_BOX = new THREE.BoxGeometry(1, 1, 1);
const SHARED_SPHERE_LOW = new THREE.SphereGeometry(1, 8, 6);
const SHARED_SPHERE_MED = new THREE.SphereGeometry(1, 12, 9);
const TEMP_MAT4 = new THREE.Matrix4();
const TEMP_QUAT = new THREE.Quaternion();
const TEMP_EULER = new THREE.Euler();
const TEMP_POS = new THREE.Vector3();
const TEMP_SCALE = new THREE.Vector3();

/**
 * Adds a sculpted 3D arched botanical leaf blade (with V-creased pale midrib & wavy lobes)
 * directly into a GeometryBatch. Used for Brassica cabbages, Porrum leeks, Cynara cardoons,
 * Rapum/Pastinaca tufts, Typha reeds, and Iris flags!
 */
function addArchingLeafBlade(
  batch: GeometryBatch,
  rootX: number,
  rootY: number,
  rootZ: number,
  yaw: number,
  tiltUp: number,
  droop: number,
  length: number,
  maxHalfWidth: number,
  vCreaseDepth: number,
  crinkleAmp: number,
  colBase: THREE.Color,
  colTip: THREE.Color,
  colMidrib: THREE.Color,
  segs = 4
): void {
  const dirX = Math.cos(yaw);
  const dirZ = Math.sin(yaw);
  const sideX = -dirZ;
  const sideZ = dirX;

  const pL: THREE.Vector3[] = [];
  const pM: THREE.Vector3[] = [];
  const pR: THREE.Vector3[] = [];
  const cEdge: THREE.Color[] = [];
  const cMid: THREE.Color[] = [];

  for (let s = 0; s <= segs; s++) {
    const t = s / segs;
    const reach =
      length * (t * Math.cos(tiltUp) + t * t * droop * 0.42);
    const rise =
      length * (t * Math.sin(tiltUp) - t * t * droop * 0.68);
    const widthProfile =
      Math.sin(Math.pow(t, 0.72) * Math.PI) * (1.0 - 0.12 * t) +
      (t < 0.2 ? 0.22 * (1.0 - t / 0.2) : 0.0);
    const crinkle =
      crinkleAmp * Math.sin(t * Math.PI * 3.5) * Math.sin(t * Math.PI);
    const hw = Math.max(0.003, maxHalfWidth * widthProfile);

    const mx = rootX + dirX * reach;
    const my = rootY + rise;
    const mz = rootZ + dirZ * reach;

    pM.push(new THREE.Vector3(mx, my - vCreaseDepth * Math.sin(t * Math.PI), mz));
    pL.push(
      new THREE.Vector3(
        mx - sideX * hw,
        my + vCreaseDepth * 0.65 + crinkle,
        mz - sideZ * hw
      )
    );
    pR.push(
      new THREE.Vector3(
        mx + sideX * hw,
        my + vCreaseDepth * 0.65 - crinkle,
        mz + sideZ * hw
      )
    );

    const ec = colBase.clone().lerp(colTip, t);
    const mc = colMidrib.clone().lerp(ec, t * 0.58);
    cEdge.push(ec);
    cMid.push(mc);
  }

  for (let s = 0; s < segs; s++) {
    const t0 = s / segs;
    const t1 = (s + 1) / segs;
    if (s === segs - 1) {
      batch.addTri(
        pL[s],
        pM[s],
        pM[s + 1],
        cEdge[s],
        cMid[s],
        cEdge[s + 1],
        [0, t0],
        [0.5, t0],
        [0.5, 1]
      );
      batch.addTri(
        pM[s],
        pR[s],
        pM[s + 1],
        cMid[s],
        cEdge[s],
        cEdge[s + 1],
        [0.5, t0],
        [1, t0],
        [0.5, 1]
      );
    } else {
      batch.addQuad(
        pL[s],
        pM[s],
        pM[s + 1],
        pL[s + 1],
        cEdge[s],
        cMid[s],
        cMid[s + 1],
        cEdge[s + 1],
        [0, t0],
        [0.5, t0],
        [0.5, t1],
        [0, t1]
      );
      batch.addQuad(
        pM[s],
        pR[s],
        pR[s + 1],
        pM[s + 1],
        cMid[s],
        cEdge[s],
        cEdge[s + 1],
        cMid[s + 1],
        [0.5, t0],
        [1, t0],
        [1, t1],
        [0.5, t1]
      );
    }
  }
}

/**
 * Carves the sunken Piscina pond concavity smoothly into TinyGladeWoodland's terrain mesh
 * so the terrain surface never pokes above `getPondWaterSurfaceY()` inside the pond bowl.
 */
function carvePondBasinIntoTerrain(scene: THREE.Scene): boolean {
  const woodland = scene.getObjectByName("TinyGladeWoodland");
  if (!woodland) return false;

  const waterY = getPondWaterSurfaceY();
  let carved = false;

  woodland.traverse((obj) => {
    if (carved || !(obj instanceof THREE.Mesh)) return;
    const geo = obj.geometry as THREE.BufferGeometry | undefined;
    if (!geo || !geo.getAttribute("aGladeWeights")) return;

    const posAttr = geo.getAttribute("position") as THREE.BufferAttribute;
    let modified = false;
    for (let i = 0; i < posAttr.count; i++) {
      const x = posAttr.getX(i);
      const z = posAttr.getZ(i);
      const eDist = samplePondEllipticalDist(x, z);
      if (eDist < 1.24) {
        const bowl = Math.max(0, 1.0 - (eDist / 1.16) * (eDist / 1.16));
        const targetY = waterY - 0.045 - WATERFOWL_POND.depth * bowl;
        if (posAttr.getY(i) > targetY) {
          posAttr.setY(i, targetY);
          modified = true;
        }
      }
    }
    if (modified) {
      posAttr.needsUpdate = true;
      geo.computeVertexNormals();
    }
    carved = true;
  });

  return carved;
}

/**
 * Builds a woven hazel-wattle fence/hurdle segment (*crates*) following terrain height:
 * Barked oak upright stakes with mossy tips + 3D sinusoidal interwoven osier weaver rods!
 */
function buildWattleHurdleSegment(
  woodBatch: GeometryBatch,
  ax: number,
  az: number,
  bx: number,
  bz: number,
  height: number,
  stakeSpacing: number,
  weaverRows: number,
  rodRadius: number,
  rng: () => number,
  groundOffsetY = 0.0
): void {
  const dx = bx - ax;
  const dz = bz - az;
  const segLen = Math.hypot(dx, dz);
  if (segLen < 0.08) return;

  const tx = dx / segLen;
  const tz = dz / segLen;
  const nx = -tz;
  const nz = tx;

  const stakeCount = Math.max(3, Math.round(segLen / stakeSpacing) + 1);
  const cStakeDark = new THREE.Color("#4d3624");
  const cStakeMid = new THREE.Color("#694c34");
  const cStakeMoss = new THREE.Color("#526b30");
  const cRodA = new THREE.Color("#7c5b3e");
  const cRodB = new THREE.Color("#664930");
  const cRodGold = new THREE.Color("#8d6b4a");

  for (let i = 0; i < stakeCount; i++) {
    const frac = i / (stakeCount - 1);
    const sx = ax + dx * frac;
    const sz = az + dz * frac;
    const gy = sampleGladeField(sx, sz).height + groundOffsetY;
    const isEnd = i === 0 || i === stakeCount - 1;
    const rStake = isEnd ? rodRadius * 2.05 : rodRadius * 1.55;
    const hStake =
      height + (isEnd ? 0.045 : (rng() - 0.5) * 0.025);
    const leanX = (rng() - 0.5) * 0.012;
    const leanZ = (rng() - 0.5) * 0.012;

    woodBatch.addPoleBetween(
      sx,
      gy - 0.05,
      sz,
      sx + leanX,
      gy + hStake,
      sz + leanZ,
      rStake * 1.12,
      rStake * 0.82,
      6,
      cStakeDark,
      rng() < 0.42 ? cStakeMoss : cStakeMid,
      true
    );
  }

  // Genuine 3D sinusoidal interwoven hazel/osier rods weaving alternately past each stake!
  const samples = Math.max(10, (stakeCount - 1) * 3 + 1);
  const waveAmp = rodRadius * 1.85;

  for (let row = 0; row < weaverRows; row++) {
    const rowFrac = (row + 0.65) / (weaverRows + 0.45);
    const yRel = height * 0.86 * rowFrac;
    const parity = row % 2 === 0 ? 1 : -1;
    const rowTint =
      row % 3 === 0 ? cRodA : row % 3 === 1 ? cRodB : cRodGold;
    const rowShade = rowTint.clone().multiplyScalar(0.84);

    const pts: THREE.Vector3[] = [];
    const radii: number[] = [];
    for (let s = 0; s < samples; s++) {
      const f = s / (samples - 1);
      const px = ax + dx * f;
      const pz = az + dz * f;
      const gy = sampleGladeField(px, pz).height + groundOffsetY;
      const weave =
        Math.cos(f * (stakeCount - 1) * Math.PI) * waveAmp * parity;
      const sag = Math.sin(f * Math.PI * 3.0 + row) * 0.004;
      pts.push(new THREE.Vector3(px + nx * weave, gy + yRel + sag, pz + nz * weave));
      radii.push(rodRadius * (row === weaverRows - 1 ? 1.18 : 0.96));
    }

    woodBatch.addTube(
      pts,
      radii,
      5,
      (t, _ang, out) => {
        out.copy(rowShade).lerp(rowTint, 0.35 + 0.65 * Math.sin(t * Math.PI * 5.0) * 0.5 + 0.32);
      },
      true
    );
  }

  // Top braided selvedge binder rod for authentic Roman hurdle finish
  const topPtsA: THREE.Vector3[] = [];
  const topPtsB: THREE.Vector3[] = [];
  const topRadii: number[] = [];
  for (let s = 0; s < samples; s++) {
    const f = s / (samples - 1);
    const px = ax + dx * f;
    const pz = az + dz * f;
    const gy = sampleGladeField(px, pz).height + groundOffsetY;
    const twist = Math.sin(f * (stakeCount - 1) * Math.PI * 2.0) * rodRadius * 1.1;
    topPtsA.push(new THREE.Vector3(px + nx * twist, gy + height * 0.91, pz + nz * twist));
    topPtsB.push(new THREE.Vector3(px - nx * twist, gy + height * 0.93, pz - nz * twist));
    topRadii.push(rodRadius * 0.85);
  }
  woodBatch.addTube(topPtsA, topRadii, 4, (_t, _a, out) => out.copy(cRodGold), false);
  woodBatch.addTube(topPtsB, topRadii, 4, (_t, _a, out) => out.copy(cRodB), false);
}

/**
 * Builds sturdy split-chestnut Roman post-and-rail fencing (*cancelli*) for the horse & cattle paddock.
 */
function buildPostAndRailSegment(
  woodBatch: GeometryBatch,
  ax: number,
  az: number,
  bx: number,
  bz: number,
  rng: () => number,
  heavyStartGatePost = false,
  heavyEndGatePost = false
): void {
  const dx = bx - ax;
  const dz = bz - az;
  const segLen = Math.hypot(dx, dz);
  if (segLen < 0.2) return;

  const yaw = Math.atan2(dx, dz);
  const bayCount = Math.max(1, Math.round(segLen / 1.65));

  const cPostBase = new THREE.Color("#523b28");
  const cPostTop = new THREE.Color("#7d6247");
  const cCapMoss = new THREE.Color("#6b6a45");
  const cRailA = new THREE.Color("#846648");
  const cRailB = new THREE.Color("#6e5238");

  const postHeights: number[] = [];
  const postCoords: [number, number, number][] = [];

  for (let i = 0; i <= bayCount; i++) {
    const f = i / bayCount;
    const px = ax + dx * f;
    const pz = az + dz * f;
    const gy = sampleGladeField(px, pz).height;
    const isHeavy =
      (i === 0 && heavyStartGatePost) || (i === bayCount && heavyEndGatePost);
    const pH = isHeavy ? 1.18 : 1.04 + (rng() - 0.5) * 0.03;
    const pW = isHeavy ? 0.135 : 0.105;

    postCoords.push([px, gy, pz]);
    postHeights.push(pH);

    // Chamfered square chestnut post
    woodBatch.addOrientedBox(
      px,
      gy + pH * 0.5 - 0.04,
      pz,
      pW,
      pH + 0.08,
      pW,
      yaw + (rng() - 0.5) * 0.04,
      0,
      0,
      cPostBase,
      cPostTop
    );

    // Beveled rain-shedding post cap
    woodBatch.addOrientedBox(
      px,
      gy + pH + 0.025,
      pz,
      pW * 1.18,
      0.042,
      pW * 1.18,
      yaw,
      0,
      0,
      cPostTop,
      cCapMoss
    );
  }

  // Twin mortised horizontal split-chestnut rails + diagonal braces on end/gate bays
  const railLevels = [0.42, 0.82];
  for (let b = 0; b < bayCount; b++) {
    const [x0, y0, z0] = postCoords[b];
    const [x1, y1, z1] = postCoords[b + 1];
    const mx = (x0 + x1) * 0.5;
    const mz = (z0 + z1) * 0.5;
    const span = Math.hypot(x1 - x0, z1 - z0);

    for (let r = 0; r < railLevels.length; r++) {
      const hRel = railLevels[r];
      const ry0 = y0 + hRel;
      const ry1 = y1 + hRel;
      const my = (ry0 + ry1) * 0.5;
      const slopePitch = -Math.atan2(ry1 - ry0, span);
      woodBatch.addOrientedBox(
        mx,
        my,
        mz,
        0.048,
        0.086,
        span + 0.04,
        yaw,
        slopePitch,
        (rng() - 0.5) * 0.03,
        cRailB,
        cRailA
      );
    }

    // Diagonal brace on gate bays or corner bays
    if (
      (b === 0 && heavyStartGatePost) ||
      (b === bayCount - 1 && heavyEndGatePost) ||
      (bayCount >= 3 && (b === 0 || b === bayCount - 1))
    ) {
      const fromLowFirst = b === 0;
      const sy0 = y0 + (fromLowFirst ? 0.16 : 0.80);
      const sy1 = y1 + (fromLowFirst ? 0.80 : 0.16);
      woodBatch.addPoleBetween(
        x0,
        sy0,
        z0,
        x1,
        sy1,
        z1,
        0.034,
        0.034,
        5,
        cRailB,
        cRailA,
        false
      );
    }
  }
}

/**
 * Builds an irregular multi-faceted flat-topped mossy Campanian limestone slab
 * for natural clustered pond banks (replacing uniform egg-pebble spheroids).
 */
function addFlatLimestoneSlab(
  stoneBatch: GeometryBatch,
  cx: number,
  baseY: number,
  cz: number,
  rx: number,
  rz: number,
  thickness: number,
  yaw: number,
  tiltPitch: number,
  waterY: number,
  mossStrength: number,
  seed: number
): void {
  const sides = 8;
  const cosY = Math.cos(yaw);
  const sinY = Math.sin(yaw);
  const cTopLight = new THREE.Color("#c0b7a5");
  const cTopMid = new THREE.Color("#9e9686");
  const cSideShade = new THREE.Color("#7a7568");
  const cWetDark = new THREE.Color("#485247");
  const cSlabMoss = new THREE.Color("#567a2c");

  const xf = (lx: number, ly: number, lz: number): THREE.Vector3 => {
    const tiltedY = ly + lz * Math.sin(tiltPitch);
    const tiltedZ = lz * Math.cos(tiltPitch);
    return new THREE.Vector3(
      cx + lx * cosY + tiltedZ * sinY,
      baseY + tiltedY,
      cz - lx * sinY + tiltedZ * cosY
    );
  };

  const botIds: number[] = [];
  const midIds: number[] = [];
  const topIds: number[] = [];

  for (let s = 0; s < sides; s++) {
    const a = (s / sides) * Math.PI * 2 + 0.18;
    const facet =
      1.0 +
      Math.sin(a * 2.0 + seed * 1.7) * 0.14 +
      Math.cos(a * 3.0 - seed * 2.3) * 0.09;
    const ca = Math.cos(a) * facet;
    const sa = Math.sin(a) * facet;

    const pBot = xf(ca * rx * 1.04, -0.025, sa * rz * 1.04);
    const pMid = xf(ca * rx, thickness * 0.68, sa * rz);
    const pTop = xf(ca * rx * 0.86, thickness, sa * rz * 0.86);

    const outNx = ca * cosY + sa * sinY;
    const outNz = -ca * sinY + sa * cosY;
    const nLen = Math.hypot(outNx, 0.35, outNz) || 1.0;

    const wetBot = smoothstepLocal(waterY + 0.045, waterY - 0.02, pBot.y);
    const wetMid = smoothstepLocal(waterY + 0.055, waterY - 0.015, pMid.y);
    const cBot = cSideShade.clone().lerp(cWetDark, 0.45 + wetBot * 0.5);
    const mossRim =
      mossStrength *
      clamp01(0.45 + 0.55 * Math.sin(a * 2.0 + seed * 3.1)) *
      (1.0 - wetMid * 0.7);
    const cMid = cSideShade
      .clone()
      .lerp(cTopMid, 0.45)
      .lerp(cSlabMoss, mossRim * 0.68)
      .lerp(cWetDark, wetMid * 0.65);
    const cTop = cTopMid
      .clone()
      .lerp(cTopLight, 0.55 + 0.35 * Math.cos(a + seed))
      .lerp(cSlabMoss, mossRim * 0.45);

    const u = 0.5 + Math.cos(a) * 0.45;
    const v = 0.5 + Math.sin(a) * 0.45;

    botIds.push(
      stoneBatch.pushVertex(
        pBot.x,
        pBot.y,
        pBot.z,
        outNx / nLen,
        0.35 / nLen,
        outNz / nLen,
        cBot,
        u,
        0.0
      )
    );
    midIds.push(
      stoneBatch.pushVertex(
        pMid.x,
        pMid.y,
        pMid.z,
        outNx / nLen,
        0.55 / nLen,
        outNz / nLen,
        cMid,
        u,
        0.65
      )
    );
    topIds.push(
      stoneBatch.pushVertex(
        pTop.x,
        pTop.y,
        pTop.z,
        outNx * 0.16,
        0.97,
        outNz * 0.16,
        cTop,
        u,
        v
      )
    );
  }

  const pCenter = xf(0, thickness + 0.005, 0);
  const cCenter = cTopLight.clone().lerp(cSlabMoss, mossStrength * 0.18);
  const centerId = stoneBatch.pushVertex(
    pCenter.x,
    pCenter.y,
    pCenter.z,
    0,
    1,
    0,
    cCenter,
    0.5,
    0.5
  );

  for (let s = 0; s < sides; s++) {
    const sn = (s + 1) % sides;
    stoneBatch.pushIndex3(botIds[s], midIds[s], midIds[sn]);
    stoneBatch.pushIndex3(botIds[s], midIds[sn], botIds[sn]);
    stoneBatch.pushIndex3(midIds[s], topIds[s], topIds[sn]);
    stoneBatch.pushIndex3(midIds[s], topIds[sn], midIds[sn]);
    stoneBatch.pushIndex3(centerId, topIds[sn], topIds[s]);
  }
}

interface CozyThatchRoofOpts {
  cx: number;
  baseY: number;
  cz: number;
  ridgeYaw: number;
  ridgeLen: number;
  halfSpan: number;
  eaveRelY: number;
  apexRelY: number;
  tierCount: number;
  eaveRollThick: number;
  sagAmp: number;
  wispCount: number;
  mossCount: number;
  rng: () => number;
}

/**
 * Builds a plush Tiny Glade procedural layered straw-thatch roof:
 * - 4–5 stepped, overlapping, pillowy curved straw tiers per slope with 0.10..0.13m rolled eaves,
 *   gentle saddle sag, warm honey-oatmeal (#b69146) -> sunlit straw (#d8b96a) & damp umber (#694e26) step tucks
 * - 28–36 shaggy protruding 3D reed/straw bundle wisps along eaves drip-lines and gable verges
 * - Bundled straw ridge roll lashed down with criss-cross hazel spargana rods & crossed gable pegs
 * - 3–4 plump 3D chartreuse-green moss cushions nestled on the lower eaves
 */
function addLayeredCozyThatchRoof(
  woodBatch: GeometryBatch,
  stoneBatch: GeometryBatch,
  opts: CozyThatchRoofOpts
): void {
  const {
    cx,
    baseY,
    cz,
    ridgeYaw,
    ridgeLen,
    halfSpan,
    eaveRelY,
    apexRelY,
    tierCount,
    eaveRollThick,
    sagAmp,
    wispCount,
    mossCount,
    rng,
  } = opts;

  const cosY = Math.cos(ridgeYaw);
  const sinY = Math.sin(ridgeYaw);
  const halfLen = ridgeLen * 0.5;
  const rise = apexRelY - eaveRelY;

  // Local frame: u along ridge, v across slope (±halfSpan), y vertical above baseY
  const toWorld = (u: number, yRel: number, v: number): THREE.Vector3 =>
    new THREE.Vector3(
      cx + v * cosY + u * sinY,
      baseY + yRel,
      cz - v * sinY + u * cosY
    );

  const toWorldNorm = (nu: number, ny: number, nv: number): THREE.Vector3 => {
    const wx = nv * cosY + nu * sinY;
    const wz = -nv * sinY + nu * cosY;
    const len = Math.hypot(wx, ny, wz) || 1.0;
    return new THREE.Vector3(wx / len, ny / len, wz / len);
  };

  const cShadowUmber = new THREE.Color("#694e26");
  const cSoffitDark = new THREE.Color("#4f381b");
  const cThatchHoney = new THREE.Color("#b69146");
  const cThatchMid = new THREE.Color("#c8a658");
  const cThatchSun = new THREE.Color("#d8b96a");
  const cThatchPale = new THREE.Color("#e4ca7e");
  const cHazelRod = new THREE.Color("#6c4d31");
  const cHazelLight = new THREE.Color("#8d6945");
  const cLashDark = new THREE.Color("#3e2a19");
  const cMossDeep = new THREE.Color("#3b5c1e");
  const cMossMid = new THREE.Color("#678f2d");
  const cMossChartreuse = new THREE.Color("#93b83c");

  const slopeHorizontal = halfSpan;
  const slopePitch = Math.atan2(rise, slopeHorizontal);
  const outNormV = Math.sin(slopePitch);
  const outNormY = Math.cos(slopePitch);

  // Dark underside soffit deck under the thatch courses so upwards views never see sky gaps
  const soffitSegsU = 8;
  for (const side of [-1, 1]) {
    for (let iu = 0; iu < soffitSegsU; iu++) {
      const u0 = -halfLen + 0.03 + (iu / soffitSegsU) * (ridgeLen - 0.06);
      const u1 = -halfLen + 0.03 + ((iu + 1) / soffitSegsU) * (ridgeLen - 0.06);
      const sag0 = -sagAmp * (1.0 - (u0 / halfLen) * (u0 / halfLen));
      const sag1 = -sagAmp * (1.0 - (u1 / halfLen) * (u1 / halfLen));
      const pRidge0 = toWorld(u0, apexRelY - 0.02 + sag0, 0);
      const pRidge1 = toWorld(u1, apexRelY - 0.02 + sag1, 0);
      const pEave0 = toWorld(u0, eaveRelY - 0.015 + sag0 * 0.7, side * (halfSpan * 0.96));
      const pEave1 = toWorld(u1, eaveRelY - 0.015 + sag1 * 0.7, side * (halfSpan * 0.96));
      if (side > 0) {
        woodBatch.addQuad(
          pRidge0,
          pRidge1,
          pEave1,
          pEave0,
          cSoffitDark,
          cSoffitDark,
          cShadowUmber,
          cShadowUmber
        );
      } else {
        woodBatch.addQuad(
          pRidge1,
          pRidge0,
          pEave0,
          pEave1,
          cSoffitDark,
          cSoffitDark,
          cShadowUmber,
          cShadowUmber
        );
      }
    }
  }

  // 1. Stepped, overlapping, pillowy curved straw-thatch tiers (tier 0 = plump lower eave -> tierCount-1 = upper course)
  const uSegs = 14;
  for (const side of [-1, 1]) {
    for (let t = 0; t < tierCount; t++) {
      // s = 0 at ridge apex, s = 1 at outer eave drip-line; each tier overlaps ~32% of the course below!
      const sSpan = 1.0 / tierCount;
      const sTop = Math.max(0.0, (tierCount - 1 - t) * sSpan - 0.06);
      const sBot = Math.min(1.04, (tierCount - t) * sSpan + (t === 0 ? 0.04 : 0.05));
      const tierThick =
        t === 0 ? eaveRollThick : eaveRollThick * (0.86 - (t / tierCount) * 0.16);
      const tierSunT = t / Math.max(1, tierCount - 1);

      // 5 cross-sectional profile stations per tier:
      // 0: upper tucked feather, 1: upper-mid pillow, 2: plump lower belly, 3: rolled drip nose, 4: recessed shadow-tuck step
      const profGrid: number[][] = [];
      const profPosCols: THREE.Vector3[][] = [];

      for (let iu = 0; iu <= uSegs; iu++) {
        const fu = iu / uSegs;
        const u = -halfLen + fu * ridgeLen;
        const uNorm = u / Math.max(0.01, halfLen);
        const ridgeSag = -sagAmp * (1.0 - uNorm * uNorm);
        // Gentle organic bundle undulation along the drip-line
        const dripWave =
          Math.sin(fu * Math.PI * 5.0 + t * 1.85 + side * 0.7) * 0.011 +
          Math.cos(fu * Math.PI * 9.0 - t * 1.3) * 0.005;
        const reedFlute = Math.sin(u * 28.0 + t * 2.1) * 0.0045;
        // Slight cozy downturn at the very gable tips
        const vergeCurl = Math.pow(Math.abs(uNorm), 4.0) * 0.014;

        const evalBaseSlope = (s: number): [number, number] => {
          const curveSag = Math.sin(s * Math.PI) * -0.016;
          const vMag = s * halfSpan;
          const yVal =
            apexRelY -
            s * rise +
            ridgeSag * (1.0 - s * 0.25) +
            curveSag -
            vergeCurl;
          return [vMag, yVal];
        };

        const [v0, y0] = evalBaseSlope(sTop);
        const [v1, y1] = evalBaseSlope(sTop + (sBot - sTop) * 0.42);
        const [v2, y2] = evalBaseSlope(sTop + (sBot - sTop) * 0.84);
        const [v3, y3] = evalBaseSlope(sBot + dripWave * 0.45);
        const [v4, y4] = evalBaseSlope(Math.max(sTop + 0.04, sBot - 0.075));

        const lift0 = t === tierCount - 1 ? tierThick * 0.38 : tierThick * 0.16;
        const lift1 = tierThick * 0.82 + reedFlute;
        const lift2 = tierThick * 1.02 + reedFlute + dripWave * 0.25;
        const lift3 = tierThick * 0.52 + dripWave * 0.2;
        const lift4 = -0.012;

        const pts: THREE.Vector3[] = [
          toWorld(u, y0 + outNormY * lift0, side * (v0 + outNormV * lift0)),
          toWorld(u, y1 + outNormY * lift1, side * (v1 + outNormV * lift1)),
          toWorld(u, y2 + outNormY * lift2, side * (v2 + outNormV * lift2)),
          toWorld(
            u,
            y3 + outNormY * lift3 - tierThick * 0.18,
            side * (v3 + outNormV * lift3 + 0.012)
          ),
          toWorld(u, y4 + outNormY * lift4, side * (v4 + outNormV * lift4)),
        ];

        const norms: THREE.Vector3[] = [
          toWorldNorm(0, outNormY, side * outNormV),
          toWorldNorm(0, outNormY * 0.96 + 0.12, side * outNormV * 0.92),
          toWorldNorm(0, outNormY * 0.72, side * (outNormV * 0.95 + 0.35)),
          toWorldNorm(0, -0.18, side * 0.98),
          toWorldNorm(0, -0.88, side * 0.46),
        ];

        const fluteShade = clamp01(0.5 + reedFlute * 75.0);
        const cUpper = cThatchHoney
          .clone()
          .lerp(cThatchMid, 0.35 + tierSunT * 0.45)
          .lerp(cShadowUmber, t < tierCount - 1 ? 0.22 : 0.0);
        const cMidBelly = cThatchHoney
          .clone()
          .lerp(cThatchSun, 0.32 + tierSunT * 0.56 + fluteShade * 0.12)
          .lerp(cThatchPale, tierSunT * fluteShade * 0.22);
        const cRollCrown = cThatchHoney
          .clone()
          .lerp(cThatchSun, 0.22 + tierSunT * 0.48);
        const cDripLip = cThatchHoney.clone().lerp(cShadowUmber, 0.48);

        const cols: THREE.Color[] = [
          cUpper,
          cMidBelly,
          cRollCrown,
          cDripLip,
          cShadowUmber,
        ];

        const colIds: number[] = [];
        for (let p = 0; p < 5; p++) {
          colIds.push(
            woodBatch.pushVertex(
              pts[p].x,
              pts[p].y,
              pts[p].z,
              norms[p].x,
              norms[p].y,
              norms[p].z,
              cols[p],
              fu,
              p / 4
            )
          );
        }
        profGrid.push(colIds);
        profPosCols.push(pts);
      }

      for (let iu = 0; iu < uSegs; iu++) {
        for (let p = 0; p < 4; p++) {
          const a = profGrid[iu][p];
          const b = profGrid[iu + 1][p];
          const c = profGrid[iu + 1][p + 1];
          const d = profGrid[iu][p + 1];
          if (side > 0) {
            woodBatch.pushIndex3(a, b, c);
            woodBatch.pushIndex3(a, c, d);
          } else {
            woodBatch.pushIndex3(b, a, d);
            woodBatch.pushIndex3(b, d, c);
          }
        }
      }

      // Sculpted thick straw gable verge end-caps at iu = 0 (-halfLen) and iu = uSegs (+halfLen)
      for (const endIdx of [0, uSegs]) {
        const endPts = profPosCols[endIdx];
        const isPosEnd = endIdx === uSegs;
        const cVergeTop = cThatchHoney.clone().lerp(cThatchMid, 0.45);
        const cVergeLip = cThatchHoney.clone().lerp(cShadowUmber, 0.48);
        if ((side > 0) === isPosEnd) {
          woodBatch.addTri(
            endPts[0],
            endPts[1],
            endPts[4],
            cShadowUmber,
            cVergeTop,
            cShadowUmber
          );
          woodBatch.addQuad(
            endPts[1],
            endPts[2],
            endPts[3],
            endPts[4],
            cVergeTop,
            cVergeTop,
            cVergeLip,
            cShadowUmber
          );
        } else {
          woodBatch.addTri(
            endPts[1],
            endPts[0],
            endPts[4],
            cVergeTop,
            cShadowUmber,
            cShadowUmber
          );
          woodBatch.addQuad(
            endPts[2],
            endPts[1],
            endPts[4],
            endPts[3],
            cVergeTop,
            cVergeTop,
            cShadowUmber,
            cVergeLip
          );
        }
      }
    }
  }

  // 2. 28–36 Shaggy Protruding 3D Reed/Straw Bundle Wisps along Eaves Drip-Line & Gable Verges!
  const eaveWispsPerSide = Math.max(11, Math.round((wispCount - 8) * 0.5));
  for (const side of [-1, 1]) {
    for (let w = 0; w < eaveWispsPerSide; w++) {
      const fu = (w + 0.35 + (rng() - 0.5) * 0.45) / eaveWispsPerSide;
      const u = -halfLen * 0.94 + fu * ridgeLen * 0.94;
      const uNorm = u / Math.max(0.01, halfLen);
      const sag = -sagAmp * (1.0 - uNorm * uNorm);
      // Alternate wisps between lowest eave drip-line (75%) and tier-1 step (25%) for shaggy depth!
      const onSecondTier = w % 4 === 2;
      const sStart = onSecondTier ? 0.78 : 0.99;
      const vStart = sStart * halfSpan + (onSecondTier ? 0.02 : 0.015);
      const yStart =
        apexRelY -
        sStart * rise +
        sag * 0.75 +
        eaveRollThick * (onSecondTier ? 0.55 : 0.28);

      const wispLen = 0.075 + rng() * 0.055;
      const uJitter = (rng() - 0.5) * 0.038;
      const droopExtra = 0.022 + rng() * 0.028;

      const p0 = toWorld(u, yStart, side * vStart);
      const p1 = toWorld(
        u + uJitter * 0.5,
        yStart - Math.sin(slopePitch) * wispLen * 0.52 - droopExtra * 0.35,
        side * (vStart + Math.cos(slopePitch) * wispLen * 0.52)
      );
      const p2 = toWorld(
        u + uJitter,
        yStart - Math.sin(slopePitch) * wispLen - droopExtra,
        side * (vStart + Math.cos(slopePitch) * wispLen)
      );

      const cWispTip = rng() < 0.45 ? cThatchPale : cThatchSun;
      woodBatch.addTube(
        [p0, p1, p2],
        [0.015, 0.010, 0.003],
        5,
        (t, _a, out) => out.copy(cShadowUmber).lerp(cThatchHoney, 0.45).lerp(cWispTip, t),
        true
      );
    }
  }

  // 8 Gable Verge Shaggy Straw Bundle Wisps projecting slightly past both gable ends
  for (const endSign of [-1, 1]) {
    for (const side of [-1, 1]) {
      for (let vw = 0; vw < 2; vw++) {
        const sPos = 0.34 + vw * 0.38 + (rng() - 0.5) * 0.08;
        const vPos = sPos * halfSpan;
        const yPos = apexRelY - sPos * rise + eaveRollThick * 0.45;
        const uBase = endSign * (halfLen - 0.02);
        const p0 = toWorld(uBase, yPos, side * vPos);
        const p1 = toWorld(
          uBase + endSign * 0.055,
          yPos - 0.022,
          side * (vPos + 0.022)
        );
        const p2 = toWorld(
          uBase + endSign * 0.105,
          yPos - 0.058,
          side * (vPos + 0.042)
        );
        woodBatch.addTube(
          [p0, p1, p2],
          [0.014, 0.0095, 0.003],
          5,
          (t, _a, out) => out.copy(cThatchHoney).lerp(cThatchSun, t),
          true
        );
      }
    }
  }

  // 3. Plump Bundled Straw Ridge Roll (*Culmen*) + Criss-Cross Hazel *Spargana* Rods & Crossed Gable Pegs!
  const ridgeSegs = 16;
  const ridgePts: THREE.Vector3[] = [];
  const ridgeRadii: number[] = [];
  const ridgeTopLift = eaveRollThick * 0.58;
  for (let ir = 0; ir <= ridgeSegs; ir++) {
    const fr = ir / ridgeSegs;
    const u = -halfLen - 0.035 + fr * (ridgeLen + 0.07);
    const uNorm = clamp01(Math.abs(u) / Math.max(0.01, halfLen));
    const sag = -sagAmp * (1.0 - uNorm * uNorm);
    // Cinched bundle swell between hazel bindings
    const cinch = 1.0 + Math.sin(fr * Math.PI * 6.0) * 0.09;
    ridgePts.push(toWorld(u, apexRelY + ridgeTopLift + sag, 0));
    ridgeRadii.push(eaveRollThick * 0.54 * cinch);
  }
  woodBatch.addTube(
    ridgePts,
    ridgeRadii,
    8,
    (t, ang, out) => {
      const topSun = clamp01(Math.sin(ang) * 0.5 + 0.55);
      const band = Math.abs(Math.sin(t * Math.PI * 6.0)) < 0.18 ? 0.35 : 0.0;
      out
        .copy(cThatchHoney)
        .lerp(cThatchSun, topSun * 0.85)
        .lerp(cShadowUmber, band);
    },
    true
  );

  // Longitudinal hazel *spargana* ledger sway-rods along both flanks of the ridge roll
  const rodV = eaveRollThick * 0.52;
  for (const side of [-1, 1]) {
    const rodPts: THREE.Vector3[] = [];
    const rodRad: number[] = [];
    for (let ir = 0; ir <= 10; ir++) {
      const fr = ir / 10;
      const u = -halfLen - 0.02 + fr * (ridgeLen + 0.04);
      const uNorm = clamp01(Math.abs(u) / Math.max(0.01, halfLen));
      const sag = -sagAmp * (1.0 - uNorm * uNorm);
      rodPts.push(
        toWorld(u, apexRelY + ridgeTopLift * 0.58 + sag, side * rodV)
      );
      rodRad.push(0.0105);
    }
    woodBatch.addTube(
      rodPts,
      rodRad,
      5,
      (_t, _a, out) => out.copy(cHazelRod).lerp(cHazelLight, 0.45),
      true
    );
  }

  // Criss-cross X-lashed hazel *spargana* saddle straps & staples over the ridge roll
  const crossCount = Math.max(5, Math.round(ridgeLen / 0.24));
  for (let cr = 0; cr < crossCount; cr++) {
    const fc = (cr + 0.5) / crossCount;
    const uMid = -halfLen * 0.88 + fc * ridgeLen * 0.88;
    const uNorm = uMid / Math.max(0.01, halfLen);
    const sag = -sagAmp * (1.0 - uNorm * uNorm);
    const rRoll = eaveRollThick * 0.62;

    for (const diag of [-1, 1]) {
      const uA = uMid - diag * 0.055;
      const uB = uMid + diag * 0.055;
      const pL = toWorld(uA, apexRelY + ridgeTopLift * 0.22 + sag, -rodV * 1.32);
      const pTop = toWorld(uMid, apexRelY + ridgeTopLift + rRoll + sag, 0);
      const pR = toWorld(uB, apexRelY + ridgeTopLift * 0.22 + sag, rodV * 1.32);
      woodBatch.addTube(
        [pL, pTop, pR],
        [0.0085, 0.0095, 0.0085],
        4,
        (t, _a, out) =>
          out.copy(cHazelRod).lerp(cHazelLight, Math.sin(t * Math.PI)),
        true
      );
    }
    // Dark osier lashing knot at ridge crest intersection
    const pKnot = toWorld(uMid, apexRelY + ridgeTopLift + rRoll + sag, 0);
    woodBatch.addSpheroid(
      pKnot.x,
      pKnot.y,
      pKnot.z,
      0.016,
      0.012,
      0.016,
      ridgeYaw,
      (_wx, _wy, _wz, _lx, _ly, _lz, _u, _v, out) => out.copy(cLashDark)
    );
  }

  // Crossed X-gable pegs (*furcae*) pinning both gable ends of the ridge roll!
  for (const endSign of [-1, 1]) {
    const uGable = endSign * (halfLen - 0.025);
    for (const side of [-1, 1]) {
      const pFoot = toWorld(
        uGable,
        apexRelY - rise * 0.22,
        side * (halfSpan * 0.26)
      );
      const pTip = toWorld(
        uGable + endSign * 0.015,
        apexRelY + ridgeTopLift + eaveRollThick * 0.92,
        -side * 0.068
      );
      woodBatch.addPoleBetween(
        pFoot.x,
        pFoot.y,
        pFoot.z,
        pTip.x,
        pTip.y,
        pTip.z,
        0.013,
        0.0095,
        5,
        cHazelRod,
        cHazelLight,
        true
      );
    }
  }

  // 4. 3–4 Plump 3D Chartreuse-Green Bryophyte Moss Cushions nestled on the lower eaves!
  for (let mc = 0; mc < mossCount; mc++) {
    const side = mc % 2 === 0 ? 1 : -1;
    const fu = 0.16 + ((mc * 0.618 + 0.19) % 0.68);
    const u = -halfLen * 0.85 + fu * ridgeLen * 0.85;
    const uNorm = u / Math.max(0.01, halfLen);
    const sag = -sagAmp * (1.0 - uNorm * uNorm);
    const sMoss = 0.72 + (mc % 2) * 0.14;
    const vMoss = sMoss * halfSpan;
    const yMoss =
      apexRelY - sMoss * rise + sag * 0.8 + eaveRollThick * 0.92;

    // Multi-lobe plump moss cushion (main pillow + 2 smaller nestled puffs)
    for (let puff = 0; puff < 3; puff++) {
      const uOff = puff === 0 ? 0 : (puff === 1 ? -0.055 : 0.052);
      const sOff = puff === 0 ? 0 : (puff === 1 ? 0.035 : -0.025);
      const pM = toWorld(
        u + uOff,
        yMoss - sOff * rise,
        side * (vMoss + sOff * halfSpan)
      );
      const pScale = puff === 0 ? 1.0 : 0.68;
      stoneBatch.addSpheroid(
        pM.x,
        pM.y,
        pM.z,
        (0.088 + rng() * 0.025) * pScale,
        (0.044 + rng() * 0.012) * pScale,
        (0.072 + rng() * 0.022) * pScale,
        ridgeYaw + puff * 0.9,
        (_wx, _wy, _wz, _lx, ly, _lz, _u, _v, out) => {
          const crownT = clamp01(ly * 0.55 + 0.5);
          out
            .copy(cMossDeep)
            .lerp(cMossMid, smoothstepLocal(0.1, 0.65, crownT))
            .lerp(cMossChartreuse, smoothstepLocal(0.55, 0.98, crownT));
        },
        "med"
      );
    }
  }
}

/**
 * Sculpted 12-vertex 3D 5-lobed palmate Vitis vinifera grapevine leaf:
 * Petiole pinned at (0, 0, 0), midrib extending along +Y, outward blade normal +Z.
 */
function createVineLeaf3DGeometry(): THREE.BufferGeometry {
  const verts: [number, number, number][] = [
    [0.0, 0.0, 0.0], // 0: petiole attachment
    [-0.36, -0.06, 0.032], // 1: left basal lobe
    [0.36, -0.06, 0.032], // 2: right basal lobe
    [-0.22, 0.19, 0.012], // 3: lower-left sinus
    [0.22, 0.19, 0.012], // 4: lower-right sinus
    [0.0, 0.32, -0.032], // 5: V-folded central palmate hub
    [-0.56, 0.42, 0.048], // 6: wide left lateral Vitis lobe
    [0.56, 0.42, 0.048], // 7: wide right lateral Vitis lobe
    [-0.26, 0.62, 0.016], // 8: upper-left deep grape sinus
    [0.26, 0.62, 0.016], // 9: upper-right deep grape sinus
    [0.0, 0.72, -0.022], // 10: upper midrib
    [0.0, 1.0, -0.048], // 11: serrated apical tip
  ];

  const positions = new Float32Array(verts.length * 3);
  const uvs = new Float32Array(verts.length * 2);
  for (let i = 0; i < verts.length; i++) {
    const [x, y, z] = verts[i];
    positions[i * 3 + 0] = x;
    positions[i * 3 + 1] = y;
    positions[i * 3 + 2] = z;
    uvs[i * 2 + 0] = clamp01(x * 0.88 + 0.5);
    uvs[i * 2 + 1] = clamp01(y);
  }

  const indices = new Uint16Array([
    // Right half
    0, 2, 4,
    0, 4, 5,
    5, 4, 7,
    5, 7, 9,
    5, 9, 10,
    10, 9, 11,
    // Left half
    0, 3, 1,
    0, 5, 3,
    5, 6, 3,
    5, 8, 6,
    5, 10, 8,
    10, 11, 8,
  ]);

  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  geo.setAttribute("uv", new THREE.BufferAttribute(uvs, 2));
  geo.setIndex(new THREE.BufferAttribute(indices, 1));
  geo.computeVertexNormals();
  return geo;
}

/**
 * Sculpted 3D conical hanging 16-berry Roman grape cluster (*uva*) with woody peduncle stem.
 * Origin (0, 0, 0) is the top stem attachment so clusters swing naturally in the breeze!
 * uv.y = 0 marks woody stem; uv.y > 0.15 marks plump waxy-bloom grape berries.
 */
function createGrapeCluster3DGeometry(): THREE.BufferGeometry {
  const batch = new GeometryBatch();
  const cWhite = new THREE.Color("#ffffff");
  const sphere = new THREE.IcosahedronGeometry(1, 1);

  // Woody peduncle stem at top (0, 0, 0) -> (0, -0.035, 0)
  const stemGeo = new THREE.CylinderGeometry(0.0055, 0.0045, 0.038, 5, 1);
  TEMP_MAT4.makeTranslation(0, -0.018, 0);
  const stemUvs = stemGeo.getAttribute("uv") as THREE.BufferAttribute;
  for (let i = 0; i < stemUvs.count; i++) {
    stemUvs.setXY(i, 0.0, 0.05);
  }
  batch.addGeometry(stemGeo, TEMP_MAT4, cWhite, true);

  // 4 graduated tiers of plump tightly packed 3D grape berries (16 berries total)
  const berrySpecs: [number, number, number, number][] = [
    // Tier 1 (broad shoulder: 6 berries)
    [0.026, -0.042, 0.0, 0.0185],
    [0.008, -0.044, 0.025, 0.018],
    [-0.021, -0.041, 0.016, 0.0185],
    [-0.022, -0.045, -0.015, 0.018],
    [0.007, -0.043, -0.025, 0.0185],
    [0.0, -0.052, 0.0, 0.017],
    // Tier 2 (mid bunch: 5 berries)
    [0.021, -0.070, 0.009, 0.0175],
    [-0.006, -0.072, 0.021, 0.0175],
    [-0.021, -0.069, -0.004, 0.017],
    [0.002, -0.071, -0.020, 0.0175],
    [0.016, -0.074, -0.012, 0.0165],
    // Tier 3 (taper: 3 berries)
    [0.012, -0.098, 0.008, 0.0165],
    [-0.013, -0.099, 0.005, 0.016],
    [0.0, -0.101, -0.012, 0.0165],
    // Tier 4 (tip berries: 2 berries)
    [0.005, -0.123, 0.003, 0.0155],
    [-0.003, -0.141, -0.002, 0.0145],
  ];

  const bUvs = sphere.getAttribute("uv") as THREE.BufferAttribute;
  for (let i = 0; i < bUvs.count; i++) {
    bUvs.setXY(i, 1.0, 0.65);
  }

  for (let b = 0; b < berrySpecs.length; b++) {
    const [bx, by, bz, br] = berrySpecs[b];
    TEMP_POS.set(bx, by, bz);
    TEMP_QUAT.identity();
    TEMP_SCALE.set(br, br * 1.08, br);
    TEMP_MAT4.compose(TEMP_POS, TEMP_QUAT, TEMP_SCALE);
    batch.addGeometry(sphere, TEMP_MAT4, cWhite, false);
  }
  sphere.dispose();

  return batch.build();
}

/**
 * Builds a single 3D Roman *Far* (emmer wheat) / bearded *Hordeum* (barley) stalk:
 * - Slender arched hollow straw culm (y = 0 .. 0.66m)
 * - 2 arching flag leaves (uv.x < 0.25)
 * - Segmented plump chevron spikelet ear (*spica*, y = 0.66 .. 0.85m, uv.x in [0.5, 0.8])
 * - 6 fine diverging golden beard awns (*aristae*, y = 0.76 .. 0.98m, uv.x > 0.85)
 */
function createRomanWheatStalkGeometry(): THREE.BufferGeometry {
  const pos: number[] = [];
  const norm: number[] = [];
  const uv: number[] = [];
  const idx: number[] = [];

  const pushQuadRibbon = (
    x0: number,
    y0: number,
    z0: number,
    x1: number,
    y1: number,
    z1: number,
    hw0: number,
    hw1: number,
    sx: number,
    sz: number,
    uTag: number,
    v0: number,
    v1: number
  ) => {
    const base = pos.length / 3;
    pos.push(
      x0 - sx * hw0, y0, z0 - sz * hw0,
      x0 + sx * hw0, y0, z0 + sz * hw0,
      x1 + sx * hw1, y1, z1 + sz * hw1,
      x1 - sx * hw1, y1, z1 - sz * hw1
    );
    norm.push(0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0);
    uv.push(uTag, v0, uTag, v0, uTag, v1, uTag, v1);
    idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
  };

  // 1. Arched hollow culm in 2 crossed planes so it reads round from any 360° camera angle
  const culmPts: [number, number, number, number][] = [
    [0.0, 0.0, 0.0, 0.0085],
    [0.012, 0.24, 0.004, 0.0072],
    [0.036, 0.48, 0.010, 0.0058],
    [0.072, 0.67, 0.018, 0.0046],
  ];
  for (let s = 0; s < culmPts.length - 1; s++) {
    const [x0, y0, z0, w0] = culmPts[s];
    const [x1, y1, z1, w1] = culmPts[s + 1];
    pushQuadRibbon(x0, y0, z0, x1, y1, z1, w0, w1, 0, 1, 0.4, y0, y1);
    pushQuadRibbon(x0, y0, z0, x1, y1, z1, w0, w1, 1, 0, 0.4, y0, y1);
  }

  // 2. Two graceful arching flag leaves
  pushQuadRibbon(0.020, 0.30, 0.006, -0.055, 0.44, 0.048, 0.011, 0.006, 0.6, 0.8, 0.12, 0.30, 0.44);
  pushQuadRibbon(-0.055, 0.44, 0.048, -0.105, 0.39, 0.075, 0.006, 0.0015, 0.6, 0.8, 0.12, 0.44, 0.52);

  pushQuadRibbon(0.044, 0.51, 0.012, 0.115, 0.62, -0.042, 0.010, 0.005, -0.5, 0.86, 0.12, 0.51, 0.62);
  pushQuadRibbon(0.115, 0.62, -0.042, 0.162, 0.56, -0.072, 0.005, 0.0015, -0.5, 0.86, 0.12, 0.62, 0.68);

  // 3. Plump segmented distichous chevron grain ear (*spica*: 5 pairs of alternating spikelets!)
  const earSpine: [number, number, number][] = [
    [0.072, 0.67, 0.018],
    [0.095, 0.73, 0.024],
    [0.122, 0.785, 0.030],
    [0.152, 0.832, 0.036],
    [0.184, 0.868, 0.042],
    [0.214, 0.892, 0.046],
  ];

  for (let k = 0; k < earSpine.length - 1; k++) {
    const [ex0, ey0, ez0] = earSpine[k];
    const [ex1, ey1, ez1] = earSpine[k + 1];
    const plump = 0.016 * (1.0 - Math.abs(k - 1.8) * 0.16);
    // Crossed plump spikelet glumes
    pushQuadRibbon(ex0, ey0, ez0, ex1, ey1, ez1, plump, plump * 0.85, 0, 1, 0.68, 0.70 + k * 0.05, 0.75 + k * 0.05);
    pushQuadRibbon(ex0, ey0, ez0, ex1, ey1, ez1, plump * 0.92, plump * 0.78, 0.35, 0.93, 0.68, 0.70 + k * 0.05, 0.75 + k * 0.05);
  }

  // 4. Six fine diverging golden beard awns (*aristae*) catching low sunset backlight!
  const awnOrigins: [number, number, number, number, number, number][] = [
    [0.102, 0.74, 0.025, 0.175, 0.89, 0.058],
    [0.118, 0.77, 0.028, 0.195, 0.92, 0.012],
    [0.140, 0.81, 0.033, 0.232, 0.95, 0.068],
    [0.158, 0.84, 0.037, 0.252, 0.96, 0.018],
    [0.184, 0.868, 0.042, 0.282, 0.975, 0.064],
    [0.208, 0.888, 0.045, 0.305, 0.985, 0.038],
  ];
  for (const [ax0, ay0, az0, ax1, ay1, az1] of awnOrigins) {
    pushQuadRibbon(ax0, ay0, az0, ax1, ay1, az1, 0.0028, 0.0008, 0.25, 0.96, 0.95, 0.82, 1.0);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(new Float32Array(pos), 3));
  geo.setAttribute("normal", new THREE.BufferAttribute(new Float32Array(norm), 3));
  geo.setAttribute("uv", new THREE.BufferAttribute(new Float32Array(uv), 2));
  geo.setIndex(new THREE.BufferAttribute(new Uint16Array(idx), 1));
  return geo;
}

/**
 * Short freshly-reaped golden straw stubble cluster (for the reaper's cut swath!).
 */
function createStubbleTuftGeometry(): THREE.BufferGeometry {
  const pos: number[] = [];
  const norm: number[] = [];
  const uv: number[] = [];
  const idx: number[] = [];
  const rng = mulberry32(4419);

  for (let s = 0; s < 7; s++) {
    const ang = (s / 7) * Math.PI * 2 + rng() * 0.45;
    const rx = Math.cos(ang) * (0.014 + rng() * 0.042);
    const rz = Math.sin(ang) * (0.014 + rng() * 0.042);
    const h = 0.105 + rng() * 0.068;
    const splay = 0.018 + rng() * 0.026;
    const leanX = Math.cos(ang) * splay + (rng() - 0.5) * 0.016;
    const leanZ = Math.sin(ang) * splay + (rng() - 0.5) * 0.016;
    const hw = 0.0085;

    for (let plane = 0; plane < 2; plane++) {
      const sx = plane === 0 ? 1 : 0;
      const sz = plane === 0 ? 0 : 1;
      const b = pos.length / 3;
      pos.push(
        rx - sx * hw, 0, rz - sz * hw,
        rx + sx * hw, 0, rz + sz * hw,
        rx + leanX + sx * hw * 0.55, h, rz + leanZ + sz * hw * 0.55,
        rx + leanX - sx * hw * 0.55, h, rz + leanZ - sz * hw * 0.55
      );
      norm.push(0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0);
      uv.push(0.42, 0.0, 0.42, 0.0, 0.58, 0.52, 0.58, 0.52);
      idx.push(b, b + 1, b + 2, b, b + 2, b + 3);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(new Float32Array(pos), 3));
  geo.setAttribute("normal", new THREE.BufferAttribute(new Float32Array(norm), 3));
  geo.setAttribute("uv", new THREE.BufferAttribute(new Float32Array(uv), 2));
  geo.setIndex(new THREE.BufferAttribute(new Uint16Array(idx), 1));
  return geo;
}

/**
 * Sculpted 3D wild arable field flower (*Papaver rhoeas* poppy / *Centaurea cyanus* cornflower):
 * Slender green stem + cupped 5-petal blossom + dark central eye.
 * uv.x: 0.1 = green stem, 0.5 = dark velvet eye, 0.9 = vivid scarlet/cobalt petals.
 */
function createArableFlowerGeometry(): THREE.BufferGeometry {
  const pos: number[] = [];
  const norm: number[] = [];
  const uv: number[] = [];
  const idx: number[] = [];

  // Slender slightly curved stem (y = 0 .. 0.46m)
  const stemSegs: [number, number, number, number][] = [
    [0.0, 0.0, 0.0, 0.006],
    [0.012, 0.23, 0.005, 0.0048],
    [0.028, 0.46, 0.012, 0.0038],
  ];
  for (let s = 0; s < 2; s++) {
    const [x0, y0, z0, w0] = stemSegs[s];
    const [x1, y1, z1, w1] = stemSegs[s + 1];
    for (let pl = 0; pl < 2; pl++) {
      const sx = pl === 0 ? 1 : 0;
      const sz = pl === 0 ? 0 : 1;
      const b = pos.length / 3;
      pos.push(
        x0 - sx * w0, y0, z0 - sz * w0,
        x0 + sx * w0, y0, z0 + sz * w0,
        x1 + sx * w1, y1, z1 + sz * w1,
        x1 - sx * w1, y1, z1 - sz * w1
      );
      norm.push(0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0);
      uv.push(0.1, y0 * 2.0, 0.1, y0 * 2.0, 0.1, y1 * 2.0, 0.1, y1 * 2.0);
      idx.push(b, b + 1, b + 2, b, b + 2, b + 3);
    }
  }

  // Cupped 5-petal blossom head at (0.028, 0.465, 0.012)
  const cx = 0.028;
  const cy = 0.465;
  const cz = 0.012;
  const PETALS = 5;
  for (let p = 0; p < PETALS; p++) {
    const a = (p / PETALS) * Math.PI * 2;
    const b = pos.length / 3;
    const r0 = 0.011;
    const rMid = 0.042;
    const rTip = 0.058;
    pos.push(
      cx + Math.cos(a) * r0, cy + 0.004, cz + Math.sin(a) * r0,
      cx + Math.cos(a - 0.36) * rMid, cy + 0.024, cz + Math.sin(a - 0.36) * rMid,
      cx + Math.cos(a + 0.36) * rMid, cy + 0.024, cz + Math.sin(a + 0.36) * rMid,
      cx + Math.cos(a) * rTip, cy + 0.032, cz + Math.sin(a) * rTip
    );
    norm.push(0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0);
    uv.push(0.9, 0.85, 0.9, 0.92, 0.9, 0.92, 0.9, 1.0);
    idx.push(b, b + 1, b + 2, b + 1, b + 3, b + 2);
  }

  // Dark velvet poppy/cornflower eye button
  const eyeCenter = pos.length / 3;
  pos.push(cx, cy + 0.018, cz);
  norm.push(0, 1, 0);
  uv.push(0.5, 0.9);
  for (let p = 0; p < PETALS; p++) {
    const a = (p / PETALS) * Math.PI * 2;
    pos.push(cx + Math.cos(a) * 0.016, cy + 0.010, cz + Math.sin(a) * 0.016);
    norm.push(0, 1, 0);
    uv.push(0.5, 0.9);
  }
  for (let p = 0; p < PETALS; p++) {
    idx.push(eyeCenter, eyeCenter + 1 + p, eyeCenter + 1 + ((p + 1) % PETALS));
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(new Float32Array(pos), 3));
  geo.setAttribute("normal", new THREE.BufferAttribute(new Float32Array(norm), 3));
  geo.setAttribute("uv", new THREE.BufferAttribute(new Float32Array(uv), 2));
  geo.setIndex(new THREE.BufferAttribute(new Uint16Array(idx), 1));
  return geo;
}

export function createRomanCropFields(
  scene: THREE.Scene,
  anchors: VillaAnchors
): RomanCropFieldsSystem {
  const group = new THREE.Group();
  group.name = "RomanAgriculturalEstate";

  // Anchor reference for subtle courtyard-hearth soot/warmth alignment
  const villaCenter = new THREE.Vector2(
    anchors.villaFootprintCenter[0],
    anchors.villaFootprintCenter[2]
  );

  // Attempt initial terrain carve for the sunken Piscina pond (also checked on frame 1 if terrain mounts later)
  let pondCarvedIntoTerrain = carvePondBasinIntoTerrain(scene);

  const rng = mulberry32(107901);
  const disposables: { dispose: () => void }[] = [];

  // Shared live uniforms
  const uTime = { value: 0.0 };
  const uWind = { value: 1.0 };
  const uSunDir = { value: new THREE.Vector3(-0.62, 0.31, -0.72).normalize() };
  const uSunColor = { value: new THREE.Color("#ff9e58") };
  const uSkyTop = { value: new THREE.Color("#6b6ca8") };
  const uSkyHorizon = { value: new THREE.Color("#eb9cb2") };
  const uSunIntensity = { value: 3.15 };

  // 5 static vertex-colored batches
  const soilBatch = new GeometryBatch();
  const mudBatch = new GeometryBatch();
  const woodBatch = new GeometryBatch();
  const stoneBatch = new GeometryBatch();
  const cropBatch = new GeometryBatch();

  // Instance records for high-density wind-animated passes
  interface LeafInstanceSpec {
    px: number;
    py: number;
    pz: number;
    dx: number;
    dy: number;
    dz: number;
    nx: number;
    ny: number;
    nz: number;
    size: number;
    color: THREE.Color;
    phase: number;
  }
  interface ClusterInstanceSpec {
    x: number;
    y: number;
    z: number;
    yaw: number;
    tiltX: number;
    tiltZ: number;
    scale: number;
    color: THREE.Color;
    phase: number;
    isPurple: number;
  }
  interface StalkInstanceSpec {
    x: number;
    y: number;
    z: number;
    yaw: number;
    tiltX: number;
    tiltZ: number;
    scaleY: number;
    scaleXZ: number;
    color: THREE.Color;
    phase: number;
  }

  const vineLeafSpecs: LeafInstanceSpec[] = [];
  const grapeClusterSpecs: ClusterInstanceSpec[] = [];
  const wheatStalkSpecs: StalkInstanceSpec[] = [];
  const stubbleSpecs: StalkInstanceSpec[] = [];
  const arableWeedSpecs: StalkInstanceSpec[] = [];

  // ==========================================================================
  // ZONE 1: HORTUS RUSTICUS — 4 Raised Wattle-and-Plank Kitchen Garden Beds
  // Cruciform 0.90m alleys x in [-6.25, -5.35] and z in [-7.95, -7.05] stay 100% clear!
  // ==========================================================================
  const cLoamDark = new THREE.Color("#3b281c");
  const cLoamMid = new THREE.Color("#4d3626");
  const cLoamRidge = new THREE.Color("#5c4230");
  const cCornerPeg = new THREE.Color("#4a3423");

  for (const bed of HORTUS_BEDS) {
    const bw = bed.maxX - bed.minX;
    const bd = bed.maxZ - bed.minZ;
    const moundHeight = 0.165;

    // 1A. Sculpted beveled dark chocolate-loam bed with parallel raked soil ridges
    const nx = 18;
    const nz = 12;
    const gridIds: number[][] = [];

    for (let iz = 0; iz <= nz; iz++) {
      const rowIds: number[] = [];
      const fz = iz / nz;
      const wz = bed.minZ + bd * fz;
      const edgeZ = Math.min(fz / 0.14, (1.0 - fz) / 0.14, 1.0);

      for (let ix = 0; ix <= nx; ix++) {
        const fx = ix / nx;
        const wx = bed.minX + bw * fx;
        const edgeX = Math.min(fx / 0.10, (1.0 - fx) / 0.10, 1.0);
        const bevel = Math.pow(clamp01(Math.min(edgeX, edgeZ)), 0.65);

        // Parallel raked soil ridges across the top plateau
        const rakeWave =
          bevel > 0.72
            ? Math.sin(wx * 26.0 + (bed.id === "porrum_allium" ? Math.PI * 0.5 : 0.0)) *
              0.012 *
              (bevel - 0.72) *
              3.5
            : 0.0;
        const crumb = fbm2D(wx * 5.2, wz * 5.2, 2) * 0.008 * bevel;
        const baseTerrain = sampleGladeField(wx, wz).height;
        const wy =
          baseTerrain - 0.045 * (1.0 - bevel) + moundHeight * bevel + rakeWave + crumb;

        const crest = clamp01(0.5 + rakeWave * 36.0) * bevel;
        const vc = cLoamDark
          .clone()
          .lerp(cLoamMid, bevel * 0.75)
          .lerp(cLoamRidge, crest * 0.65);

        // Approximate smooth bevel normal
        const snx = fx < 0.1 ? -0.45 : fx > 0.9 ? 0.45 : 0.0;
        const snz = fz < 0.14 ? -0.45 : fz > 0.86 ? 0.45 : 0.0;
        const sny = 0.9;
        const inv = 1.0 / Math.hypot(snx, sny, snz);

        rowIds.push(
          soilBatch.pushVertex(
            wx,
            wy,
            wz,
            snx * inv,
            sny * inv,
            snz * inv,
            vc,
            fx,
            fz
          )
        );
      }
      gridIds.push(rowIds);
    }

    for (let iz = 0; iz < nz; iz++) {
      for (let ix = 0; ix < nx; ix++) {
        const a = gridIds[iz][ix];
        const b = gridIds[iz][ix + 1];
        const c = gridIds[iz + 1][ix + 1];
        const d = gridIds[iz + 1][ix];
        soilBatch.pushIndex3(a, d, c);
        soilBatch.pushIndex3(a, c, b);
      }
    }

    // 1B. Woven hazel-wattle border hurdle (*crates*) + 4 heavy chamfered corner oak pegs
    const inset = 0.018;
    const x0 = bed.minX + inset;
    const x1 = bed.maxX - inset;
    const z0 = bed.minZ + inset;
    const z1 = bed.maxZ - inset;

    buildWattleHurdleSegment(woodBatch, x0, z0, x1, z0, 0.21, 0.155, 4, 0.0095, rng);
    buildWattleHurdleSegment(woodBatch, x1, z0, x1, z1, 0.21, 0.155, 4, 0.0095, rng);
    buildWattleHurdleSegment(woodBatch, x1, z1, x0, z1, 0.21, 0.155, 4, 0.0095, rng);
    buildWattleHurdleSegment(woodBatch, x0, z1, x0, z0, 0.21, 0.155, 4, 0.0095, rng);

    const corners: [number, number][] = [
      [x0, z0],
      [x1, z0],
      [x1, z1],
      [x0, z1],
    ];
    for (const [cx, cz] of corners) {
      const cy = sampleGladeField(cx, cz).height;
      woodBatch.addPoleBetween(
        cx,
        cy - 0.05,
        cz,
        cx,
        cy + 0.255,
        cz,
        0.026,
        0.021,
        6,
        cCornerPeg,
        new THREE.Color("#7a5c40"),
        true
      );
    }

    const bedSoilTopY = (px: number, pz: number) =>
      sampleGladeField(px, pz).height + moundHeight + 0.004;

    // ------------------------------------------------------------------------
    // BED 1: BRASSICA OLERACEA (Cato's prized crinkled open-leaf Roman cabbages)
    // ------------------------------------------------------------------------
    if (bed.id === "brassica") {
      const cHeartA = new THREE.Color("#a5cb92");
      const cHeartB = new THREE.Color("#84b078");
      const cMidLeaf = new THREE.Color("#689973");
      const cOuterA = new THREE.Color("#4d7d5e");
      const cOuterB = new THREE.Color("#3f6b50");
      const cMidrib = new THREE.Color("#b4d1a5");
      const cBoltYellow = new THREE.Color("#ebca3d");
      const cStem = new THREE.Color("#7ca36b");

      // 3 neat rows x 7 plants = 21 lush multi-layered Roman crinkled cabbages
      for (let r = 0; r < 3; r++) {
        for (let c = 0; c < 7; c++) {
          const px =
            bed.minX + 0.22 + (c / 6) * (bw - 0.44) + (rng() - 0.5) * 0.028;
          const pz =
            bed.minZ + 0.20 + (r / 2) * (bd - 0.40) + (rng() - 0.5) * 0.028;
          // Leave tiny pocket at NW corner (r===2, c===0) for resting wooden garden trug
          if (r === 2 && c === 0) continue;

          const py = bedSoilTopY(px, pz);
          const plantScale = 0.88 + rng() * 0.24;
          const yawOff = rng() * Math.PI * 2;

          // Short pale brassica stalk
          cropBatch.addPoleBetween(
            px,
            py - 0.01,
            pz,
            px,
            py + 0.038 * plantScale,
            pz,
            0.014,
            0.018,
            5,
            cOuterB,
            cMidrib,
            false
          );

          // Pale-jade tightly cupped inner heart
          cropBatch.addSpheroid(
            px,
            py + 0.056 * plantScale,
            pz,
            0.038 * plantScale,
            0.044 * plantScale,
            0.038 * plantScale,
            yawOff,
            (_wx, _wy, _wz, _lx, ly, _lz, _u, _v, out) => {
              out.copy(cHeartB).lerp(cHeartA, clamp01(ly * 0.5 + 0.5));
            }
          );

          // 4 upright cupped inner leaves
          for (let k = 0; k < 4; k++) {
            const a = yawOff + (k / 4) * Math.PI * 2 + (rng() - 0.5) * 0.22;
            addArchingLeafBlade(
              cropBatch,
              px + Math.cos(a) * 0.012,
              py + 0.032 * plantScale,
              pz + Math.sin(a) * 0.012,
              a,
              1.08,
              0.24,
              0.082 * plantScale,
              0.038 * plantScale,
              0.008,
              0.006,
              cHeartB,
              cHeartA,
              cMidrib,
              3
            );
          }

          // 6 middle ruffled blue-green leaves
          for (let k = 0; k < 6; k++) {
            const a = yawOff + 0.4 + (k / 6) * Math.PI * 2 + (rng() - 0.5) * 0.25;
            addArchingLeafBlade(
              cropBatch,
              px + Math.cos(a) * 0.016,
              py + 0.028 * plantScale,
              pz + Math.sin(a) * 0.016,
              a,
              0.72,
              0.42,
              0.112 * plantScale,
              0.050 * plantScale,
              0.011,
              0.009,
              cOuterA,
              cMidLeaf,
              cMidrib,
              4
            );
          }

          // 7 outer spreading crinkled glaucous Roman Brassica leaves
          for (let k = 0; k < 7; k++) {
            const a = yawOff + 0.18 + (k / 7) * Math.PI * 2 + (rng() - 0.5) * 0.24;
            addArchingLeafBlade(
              cropBatch,
              px + Math.cos(a) * 0.018,
              py + 0.022 * plantScale,
              pz + Math.sin(a) * 0.018,
              a,
              0.38,
              0.52,
              0.135 * plantScale,
              0.058 * plantScale,
              0.012,
              0.011,
              cOuterB,
              cOuterA,
              cMidrib,
              4
            );
          }

          // 2 bolting yellow-flowering Brassica seed stalks at back row!
          if (r === 0 && (c === 1 || c === 5)) {
            const boltH = 0.36 + rng() * 0.08;
            cropBatch.addPoleBetween(
              px,
              py + 0.05,
              pz,
              px + 0.02,
              py + boltH,
              pz - 0.015,
              0.009,
              0.004,
              5,
              cOuterA,
              cStem,
              true
            );
            for (let fl = 0; fl < 9; fl++) {
              const ft = fl / 8;
              const fa = fl * 2.399;
              const fr = 0.016 + (1.0 - ft) * 0.022;
              const fx = px + 0.02 * ft + Math.cos(fa) * fr;
              const fy = py + boltH * (0.58 + 0.42 * ft);
              const fz = pz - 0.015 * ft + Math.sin(fa) * fr;
              cropBatch.addSpheroid(
                fx,
                fy,
                fz,
                0.014,
                0.010,
                0.014,
                fa,
                (_wx, _wy, _wz, _lx, _ly, _lz, _u, _v, out) => out.copy(cBoltYellow)
              );
            }
          }
        }
      }

      // Resting wooden slatted garden trug (*qualus*) at NW corner inside Bed 1 (-7.86, -6.22)
      const tx = bed.minX + 0.24;
      const tz = bed.maxZ - 0.22;
      const ty = bedSoilTopY(tx, tz);
      const tYaw = 0.38;
      const cTrugDark = new THREE.Color("#6b4e35");
      const cTrugLight = new THREE.Color("#8f6d4c");
      woodBatch.addOrientedBox(tx, ty + 0.016, tz, 0.28, 0.016, 0.18, tYaw, 0, 0, cTrugDark, cTrugLight);
      woodBatch.addOrientedBox(
        tx + Math.sin(tYaw) * 0.09,
        ty + 0.042,
        tz + Math.cos(tYaw) * 0.09,
        0.29,
        0.052,
        0.014,
        tYaw,
        0.18,
        0,
        cTrugDark,
        cTrugLight
      );
      woodBatch.addOrientedBox(
        tx - Math.sin(tYaw) * 0.09,
        ty + 0.042,
        tz - Math.cos(tYaw) * 0.09,
        0.29,
        0.052,
        0.014,
        tYaw,
        -0.18,
        0,
        cTrugDark,
        cTrugLight
      );
      // Bent hazel arched basket handle
      const handlePts: THREE.Vector3[] = [];
      for (let h = 0; h <= 6; h++) {
        const ht = h / 6;
        const offZ = (ht - 0.5) * 0.18;
        handlePts.push(
          new THREE.Vector3(
            tx + Math.sin(tYaw) * offZ,
            ty + 0.045 + Math.sin(ht * Math.PI) * 0.11,
            tz + Math.cos(tYaw) * offZ
          )
        );
      }
      woodBatch.addTube(
        handlePts,
        [0.008, 0.008, 0.008, 0.008, 0.008, 0.008, 0.008],
        5,
        (_t, _a, out) => out.copy(cTrugLight),
        false
      );
      // 2 freshly cut cabbages nestled inside the trug
      for (let hc = -1; hc <= 1; hc += 2) {
        const hcx = tx + Math.cos(tYaw) * hc * 0.058;
        const hcz = tz - Math.sin(tYaw) * hc * 0.058;
        cropBatch.addSpheroid(
          hcx,
          ty + 0.052,
          hcz,
          0.052,
          0.045,
          0.052,
          hc,
          (_wx, _wy, _wz, _lx, ly, _lz, _u, _v, out) =>
            out.copy(cOuterA).lerp(cHeartA, clamp01(ly * 0.5 + 0.5))
        );
      }
    }

    // ------------------------------------------------------------------------
    // BED 2: PORRUM, CEPAE & ALLIUM (Roman leeks, coppery/white onions & braided garlic)
    // ------------------------------------------------------------------------
    if (bed.id === "porrum_allium") {
      const cLeekWhite = new THREE.Color("#f0eadb");
      const cLeekNeck = new THREE.Color("#b5cfa4");
      const cLeekBlade = new THREE.Color("#56826d");
      const cLeekTip = new THREE.Color("#436b58");
      const cUmbelLilac = new THREE.Color("#9e7ebc");
      const cOnionCopper = new THREE.Color("#bd763e");
      const cOnionRose = new THREE.Color("#a45648");
      const cOnionWhite = new THREE.Color("#ebe2d0");
      const cShoot = new THREE.Color("#5c8d64");

      // Row 0 & Row 1 (south & middle-south): 16 blanched Roman Porrum leeks
      for (let r = 0; r < 2; r++) {
        for (let c = 0; c < 8; c++) {
          const px = bed.minX + 0.18 + (c / 7) * (bw - 0.52);
          const pz = bed.minZ + 0.18 + r * 0.25 + (rng() - 0.5) * 0.02;
          const py = bedSoilTopY(px, pz);
          const shaftH = 0.115 + rng() * 0.025;

          // Blanched white cylindrical leek shaft
          cropBatch.addPoleBetween(
            px,
            py - 0.015,
            pz,
            px,
            py + shaftH,
            pz,
            0.017,
            0.015,
            6,
            cLeekWhite,
            cLeekNeck,
            false
          );

          // Distichous fan of 7 V-folded glaucous blue-green strap leaves
          const fanYaw = 0.15 + (rng() - 0.5) * 0.35;
          for (let k = -3; k <= 3; k++) {
            const sideSign = k >= 0 ? 0 : Math.PI;
            const spread = Math.abs(k) / 3;
            const leafYaw = fanYaw + sideSign + (rng() - 0.5) * 0.16;
            addArchingLeafBlade(
              cropBatch,
              px,
              py + shaftH * (0.72 + (1.0 - spread) * 0.26),
              pz,
              leafYaw,
              1.18 - spread * 0.48,
              0.52 + spread * 0.35,
              0.19 + (1.0 - spread) * 0.05,
              0.018,
              0.007,
              0.002,
              cLeekNeck,
              k % 2 === 0 ? cLeekBlade : cLeekTip,
              cLeekNeck,
              4
            );
          }

          // 2 flowering purple-lilac Allium scapes
          if (r === 0 && (c === 2 || c === 6)) {
            cropBatch.addPoleBetween(
              px,
              py + shaftH,
              pz,
              px + 0.01,
              py + 0.44,
              pz,
              0.007,
              0.005,
              5,
              cLeekNeck,
              cLeekBlade,
              false
            );
            cropBatch.addSpheroid(
              px + 0.01,
              py + 0.455,
              pz,
              0.034,
              0.032,
              0.034,
              0,
              (_wx, _wy, _wz, _lx, ly, _lz, _u, _v, out) =>
                out.copy(cLeekNeck).lerp(cUmbelLilac, clamp01(ly * 0.6 + 0.65)),
              "med"
            );
          }
        }
      }

      // Row 2 & Row 3: 18 half-emerged Cepae onion bulbs (coppery, rose-bronze & white)
      for (let r = 0; r < 2; r++) {
        for (let c = 0; c < 9; c++) {
          const px = bed.minX + 0.16 + (c / 8) * (bw - 0.56);
          const pz = bed.minZ + 0.64 + r * 0.21 + (rng() - 0.5) * 0.02;
          const py = bedSoilTopY(px, pz);
          const bulbCol =
            (r + c) % 3 === 0
              ? cOnionCopper
              : (r + c) % 3 === 1
                ? cOnionWhite
                : cOnionRose;
          const bRad = 0.028 + rng() * 0.008;

          // Swollen oblate onion bulb half-emerged from dark humus
          cropBatch.addSpheroid(
            px,
            py + bRad * 0.42,
            pz,
            bRad,
            bRad * 0.82,
            bRad,
            rng() * Math.PI,
            (_wx, _wy, _wz, _lx, ly, _lz, _u, _v, out) =>
              out.copy(bulbCol).multiplyScalar(0.84 + 0.24 * clamp01(ly * 0.5 + 0.5))
          );

          // 5 hollow tubular sage-green onion shoots (with occasional natural bend)
          for (let s = 0; s < 5; s++) {
            const sa = (s / 5) * Math.PI * 2 + rng() * 0.5;
            const bent = s === 4 && rng() < 0.45;
            const shH = bent ? 0.09 : 0.17 + rng() * 0.06;
            const tipX = px + Math.cos(sa) * (bent ? 0.095 : 0.032);
            const tipZ = pz + Math.sin(sa) * (bent ? 0.095 : 0.032);
            cropBatch.addPoleBetween(
              px,
              py + bRad * 0.95,
              pz,
              tipX,
              py + shH,
              tipZ,
              0.0055,
              0.0018,
              4,
              cLeekNeck,
              cShoot,
              true
            );
          }
        }
      }

      // Rustic timber T-rack at NE corner (-3.68, -6.18) hung with 4 braided 3D strings of Roman garlic!
      const rx = bed.maxX - 0.19;
      const rz = bed.maxZ - 0.19;
      const ry = bedSoilTopY(rx, rz);
      const cRackWood = new THREE.Color("#6e5137");
      const cRackTop = new THREE.Color("#8c6b4b");
      const cStrawPlait = new THREE.Color("#cdb06d");
      const cGarlicWhite = new THREE.Color("#f3eee2");
      const cGarlicBlush = new THREE.Color("#cbb7bc");

      // Upright mortised post + mortised horizontal crossbar + diagonal knee-brace
      woodBatch.addOrientedBox(rx, ry + 0.39, rz, 0.052, 0.86, 0.052, 0.12, 0, 0, cRackWood, cRackTop);
      woodBatch.addOrientedBox(rx - 0.06, ry + 0.78, rz, 0.44, 0.046, 0.048, 0.12, 0, 0, cRackWood, cRackTop);
      woodBatch.addPoleBetween(rx, ry + 0.56, rz, rx - 0.14, ry + 0.77, rz - 0.015, 0.018, 0.018, 5, cRackWood, cRackTop, false);

      // 4 hanging braided strings (*restes allii*) x 9 clove-segmented white Roman garlic bulbs = 36 bulbs!
      const stringOffsets = [-0.22, -0.11, 0.01, 0.11];
      for (let st = 0; st < stringOffsets.length; st++) {
        const bx = rx + Math.cos(0.12) * stringOffsets[st];
        const bz = rz - Math.sin(0.12) * stringOffsets[st];
        const braidLen = 0.42 + (st % 2) * 0.06;

        // Twisted golden straw plait cord looped over the T-bar
        woodBatch.addPoleBetween(
          bx,
          ry + 0.81,
          bz,
          bx + (st % 2 === 0 ? 0.008 : -0.008),
          ry + 0.81 - braidLen,
          bz,
          0.013,
          0.008,
          6,
          cStrawPlait,
          cRackTop,
          true
        );

        for (let gb = 0; gb < 9; gb++) {
          const gt = gb / 8;
          const ga = gb * 2.15 + st * 1.1;
          const gyBulb = ry + 0.74 - gt * (braidLen - 0.08);
          const gxBulb = bx + Math.cos(ga) * 0.022;
          const gzBulb = bz + Math.sin(ga) * 0.022;

          // Multi-clove segmented Roman garlic bulb (central core + 5 plump outer cloves!)
          cropBatch.addSpheroid(
            gxBulb,
            gyBulb,
            gzBulb,
            0.018,
            0.016,
            0.018,
            ga,
            (_wx, _wy, _wz, _lx, ly, _lz, _u, _v, out) =>
              out.copy(cGarlicBlush).lerp(cGarlicWhite, clamp01(ly * 0.5 + 0.6))
          );
          for (let cl = 0; cl < 5; cl++) {
            const ca = ga + (cl / 5) * Math.PI * 2;
            cropBatch.addSpheroid(
              gxBulb + Math.cos(ca) * 0.011,
              gyBulb - 0.002,
              gzBulb + Math.sin(ca) * 0.011,
              0.010,
              0.014,
              0.010,
              ca,
              (_wx, _wy, _wz, _lx, _ly, _lz, _u, _v, out) => out.copy(cGarlicWhite)
            );
          }
        }
      }
    }

    // ------------------------------------------------------------------------
    // BED 3: VICIA FABA & CICER ARIETINUM (Staked broad beans & feathery chickpeas)
    // ------------------------------------------------------------------------
    if (bed.id === "faba_cicer") {
      const cPole = new THREE.Color("#785a3e");
      const cPoleDark = new THREE.Color("#59402b");
      const cReed = new THREE.Color("#bfa065");
      const cBeanStem = new THREE.Color("#56843f");
      const cBeanLeaf = new THREE.Color("#6b9c4e");
      const cPodGreen = new THREE.Color("#73a64b");
      const cPetalWhite = new THREE.Color("#f6f2e9");
      const cSpotBlack = new THREE.Color("#221c25");
      const cCicerSage = new THREE.Color("#638850");
      const cCicerPod = new THREE.Color("#8eb56c");

      // 6 rustic criss-cross hazel-pole tripods (2 rows x 3 tripods)
      const tripodCenters: [number, number][] = [];
      for (let r = 0; r < 2; r++) {
        for (let c = 0; c < 3; c++) {
          const tx = bed.minX + 0.34 + c * 0.58;
          const tz = bed.minZ + 0.36 + r * 0.42;
          const ty = bedSoilTopY(tx, tz);
          const apexY = ty + 0.68 + (rng() - 0.5) * 0.04;
          tripodCenters.push([tx, tz]);

          // 3 splayed hazel poles lashed at apex with dark osier tie
          for (let leg = 0; leg < 3; leg++) {
            const la = (leg / 3) * Math.PI * 2 + r * 0.5 + c * 0.25;
            const footX = tx + Math.cos(la) * 0.145;
            const footZ = tz + Math.sin(la) * 0.135;
            const topX = tx - Math.cos(la) * 0.025;
            const topZ = tz - Math.sin(la) * 0.025;
            woodBatch.addPoleBetween(
              footX,
              ty - 0.03,
              footZ,
              topX,
              apexY + 0.055,
              topZ,
              0.013,
              0.0085,
              5,
              cPoleDark,
              cPole,
              true
            );

            // Spiraling leafy Vicia faba bean vine climbing each pole!
            const vinePts: THREE.Vector3[] = [];
            const vineRadii: number[] = [];
            for (let vs = 0; vs <= 8; vs++) {
              const vt = vs / 8;
              const bx = footX + (topX - footX) * vt + Math.cos(vt * 11.0 + leg) * 0.022;
              const by = ty + (apexY - ty) * vt * 0.94;
              const bz = footZ + (topZ - footZ) * vt + Math.sin(vt * 11.0 + leg) * 0.022;
              vinePts.push(new THREE.Vector3(bx, by, bz));
              vineRadii.push(0.0055 * (1.0 - vt * 0.35));

              // Paired oval compound leaflets along vine
              if (vs >= 1 && vs <= 7) {
                for (let side = -1; side <= 1; side += 2) {
                  addArchingLeafBlade(
                    cropBatch,
                    bx,
                    by,
                    bz,
                    vt * 11.0 + leg + side * 1.35,
                    0.35,
                    0.32,
                    0.055,
                    0.022,
                    0.004,
                    0.002,
                    cBeanStem,
                    cBeanLeaf,
                    cPodGreen,
                    2
                  );
                }
              }

              // Iconic pied white-and-velvet-black Vicia faba blossoms!
              if (vs >= 3 && vs <= 7 && (vs + leg) % 2 === 0) {
                const flAng = vt * 9.0 + leg * 2.1;
                const flX = bx + Math.cos(flAng) * 0.024;
                const flY = by + 0.006;
                const flZ = bz + Math.sin(flAng) * 0.024;
                // White standard banner petal
                cropBatch.addSpheroid(
                  flX,
                  flY + 0.006,
                  flZ,
                  0.015,
                  0.018,
                  0.011,
                  flAng,
                  (_wx, _wy, _wz, _lx, _ly, _lz, _u, _v, out) => out.copy(cPetalWhite)
                );
                // Signature Roman velvet-black wing spot (*macula nigra*)
                cropBatch.addSpheroid(
                  flX + Math.cos(flAng) * 0.009,
                  flY,
                  flZ + Math.sin(flAng) * 0.009,
                  0.0085,
                  0.0075,
                  0.0085,
                  flAng,
                  (_wx, _wy, _wz, _lx, _ly, _lz, _u, _v, out) => out.copy(cSpotBlack)
                );
              }

              // Plump hanging 3D bumpy green fava bean pods (*legumina*)!
              if (vs >= 2 && vs <= 5 && (vs + leg + c) % 2 === 1) {
                const podX = bx + Math.cos(leg * 2.1) * 0.028;
                const podZ = bz + Math.sin(leg * 2.1) * 0.028;
                const podPts = [
                  new THREE.Vector3(podX, by, podZ),
                  new THREE.Vector3(podX + 0.008, by - 0.032, podZ + 0.005),
                  new THREE.Vector3(podX + 0.014, by - 0.066, podZ + 0.009),
                  new THREE.Vector3(podX + 0.010, by - 0.095, podZ + 0.006),
                ];
                cropBatch.addTube(
                  podPts,
                  [0.004, 0.0105, 0.0115, 0.0035],
                  5,
                  (pt, _a, out) => out.copy(cBeanStem).lerp(cPodGreen, Math.sin(pt * Math.PI)),
                  true
                );
              }
            }
            cropBatch.addTube(vinePts, vineRadii, 4, (_t, _a, out) => out.copy(cBeanStem), false);
          }

          // Dark osier apex lashing collar
          woodBatch.addSpheroid(
            tx,
            apexY,
            tz,
            0.022,
            0.016,
            0.022,
            0,
            (_wx, _wy, _wz, _lx, _ly, _lz, _u, _v, out) => out.copy(cPoleDark)
          );
        }

        // Horizontal Arundo reed ridge pole connecting the 3 tripods in each row
        const [rx0, rz0] = tripodCenters[r * 3];
        const [rx2, rz2] = tripodCenters[r * 3 + 2];
        woodBatch.addPoleBetween(
          rx0 - 0.08,
          bedSoilTopY(rx0, rz0) + 0.67,
          rz0,
          rx2 + 0.08,
          bedSoilTopY(rx2, rz2) + 0.67,
          rz2,
          0.009,
          0.0085,
          5,
          cReed,
          cReed,
          true
        );
      }

      // 10 feathery low Cicer arietinum (Roman ram's-head chickpea) bushes along sunny south margin
      for (let ch = 0; ch < 10; ch++) {
        const cx = bed.minX + 0.16 + (ch / 9) * (bw - 0.32);
        const cz = bed.minZ + 0.14 + (ch % 2) * 0.06;
        const cy = bedSoilTopY(cx, cz);

        for (let frond = 0; frond < 7; frond++) {
          const fa = (frond / 7) * Math.PI * 2 + ch * 0.7;
          addArchingLeafBlade(
            cropBatch,
            cx,
            cy + 0.015,
            cz,
            fa,
            0.82,
            0.48,
            0.125 + rng() * 0.03,
            0.024,
            0.004,
            0.007,
            cBeanStem,
            cCicerSage,
            cCicerPod,
            4
          );
        }
        // Inflated pale-green ram's-head chickpea bladder pods
        for (let pd = 0; pd < 3; pd++) {
          const pa = pd * 2.1 + ch;
          cropBatch.addSpheroid(
            cx + Math.cos(pa) * 0.045,
            cy + 0.075 + pd * 0.015,
            cz + Math.sin(pa) * 0.045,
            0.013,
            0.010,
            0.010,
            pa,
            (_wx, _wy, _wz, _lx, _ly, _lz, _u, _v, out) => out.copy(cCicerPod)
          );
        }
      }
    }

    // ------------------------------------------------------------------------
    // BED 4: RAPUM, PASTINACA & CYNARA (Turnips, parsnips, purple artichokes, poppies & rosemary)
    // ------------------------------------------------------------------------
    if (bed.id === "rapum_cinara") {
      const cTurnipWhite = new THREE.Color("#ede4d5");
      const cTurnipPurple = new THREE.Color("#8e5285");
      const cParsnipGold = new THREE.Color("#dfc894");
      const cTopGreen = new THREE.Color("#5d9142");
      const cTopBright = new THREE.Color("#79ad55");
      const cCynaraSage = new THREE.Color("#67856d");
      const cCynaraSilver = new THREE.Color("#8da893");
      const cCynaraSpine = new THREE.Color("#c8d6c3");
      const cArtichokeViolet = new THREE.Color("#6f4578");
      const cArtichokeDeep = new THREE.Color("#4e2c57");
      const cArtichokeTip = new THREE.Color("#698358");
      const cPoppyScarlet = new THREE.Color("#d93624");
      const cRosemary = new THREE.Color("#496b56");
      const cRosemaryBlue = new THREE.Color("#8ca9d8");

      // Row 0 (front-north along walkway): 12 purple-shouldered white Rapum turnip globes
      for (let t = 0; t < 12; t++) {
        const tx = bed.minX + 0.16 + (t / 11) * (bw - 0.36);
        const tz = bed.maxZ - 0.18 + (rng() - 0.5) * 0.025;
        const ty = bedSoilTopY(tx, tz);
        const rBulb = 0.032 + rng() * 0.008;

        cropBatch.addSpheroid(
          tx,
          ty + rBulb * 0.35,
          tz,
          rBulb,
          rBulb * 0.84,
          rBulb,
          t * 0.6,
          (_wx, _wy, _wz, _lx, ly, _lz, _u, _v, out) => {
            out.copy(cTurnipWhite).lerp(cTurnipPurple, smoothstepLocal(-0.05, 0.45, ly));
          },
          "med"
        );

        for (let lf = 0; lf < 6; lf++) {
          const la = (lf / 6) * Math.PI * 2 + rng() * 0.4;
          addArchingLeafBlade(
            cropBatch,
            tx,
            ty + rBulb * 0.95,
            tz,
            la,
            1.02,
            0.55,
            0.12 + rng() * 0.03,
            0.025,
            0.005,
            0.006,
            cTopGreen,
            cTopBright,
            cCynaraSpine,
            3
          );
        }
      }

      // Row 1 (middle): 10 golden-crowned Pastinaca Roman parsnips
      for (let p = 0; p < 10; p++) {
        const px = bed.minX + 0.18 + (p / 9) * (bw - 0.46);
        const pz = bed.maxZ - 0.43 + (rng() - 0.5) * 0.025;
        const py = bedSoilTopY(px, pz);

        cropBatch.addPoleBetween(
          px,
          py - 0.02,
          pz,
          px,
          py + 0.028,
          pz,
          0.026,
          0.018,
          6,
          cParsnipGold,
          cParsnipGold,
          true
        );
        for (let lf = 0; lf < 6; lf++) {
          const la = (lf / 6) * Math.PI * 2 + p * 0.5;
          addArchingLeafBlade(
            cropBatch,
            px,
            py + 0.024,
            pz,
            la,
            1.12,
            0.48,
            0.145 + rng() * 0.03,
            0.022,
            0.004,
            0.008,
            cTopGreen,
            cTopBright,
            cParsnipGold,
            3
          );
        }
      }

      // Back sunny south tier: 4 architectural silver-sage Cynara Roman artichoke/cardoon rosettes!
      for (let cyIdx = 0; cyIdx < 4; cyIdx++) {
        const ax = bed.minX + 0.28 + cyIdx * 0.39;
        const az = bed.minZ + 0.29;
        const ay = bedSoilTopY(ax, az);

        // 13 deeply serrated arching fountain silver-sage Cynara leaves
        for (let lf = 0; lf < 13; lf++) {
          const ring = lf < 6 ? 0 : 1;
          const la = (lf / (ring === 0 ? 6 : 7)) * Math.PI * 2 + ring * 0.45 + cyIdx * 0.3;
          addArchingLeafBlade(
            cropBatch,
            ax,
            ay + 0.03,
            az,
            la,
            ring === 0 ? 1.06 : 0.68,
            ring === 0 ? 0.52 : 0.66,
            ring === 0 ? 0.26 : 0.32,
            0.048,
            0.011,
            0.015,
            cCynaraSage,
            cCynaraSilver,
            cCynaraSpine,
            5
          );
        }

        // Central + lateral flower stems crowned with plump scaled violet-plum globe artichoke buds!
        const budCount = cyIdx % 2 === 0 ? 3 : 2;
        for (let b = 0; b < budCount; b++) {
          const bAng = b * 2.2 + cyIdx;
          const bOff = b === 0 ? 0.0 : 0.075;
          const bx = ax + Math.cos(bAng) * bOff;
          const bz = az + Math.sin(bAng) * bOff;
          const bTopY = ay + (b === 0 ? 0.46 : 0.35 + rng() * 0.04);
          const bScale = b === 0 ? 1.0 : 0.76;

          cropBatch.addPoleBetween(
            ax,
            ay + 0.03,
            az,
            bx,
            bTopY - 0.02,
            bz,
            0.015 * bScale,
            0.012 * bScale,
            5,
            cCynaraSage,
            cCynaraSilver,
            false
          );

          // Sculpted multi-bract imbricated violet-plum globe artichoke bud!
          cropBatch.addSpheroid(
            bx,
            bTopY + 0.022 * bScale,
            bz,
            0.036 * bScale,
            0.046 * bScale,
            0.036 * bScale,
            bAng,
            (_wx, _wy, _wz, _lx, ly, _lz, _u, _v, out) =>
              out.copy(cArtichokeDeep).lerp(cArtichokeViolet, clamp01(ly * 0.5 + 0.55))
          );
          for (let tier = 0; tier < 3; tier++) {
            const bracts = 6;
            const tyBract = bTopY + (tier * 0.018 - 0.004) * bScale;
            for (let br = 0; br < bracts; br++) {
              const ba = (br / bracts) * Math.PI * 2 + tier * 0.52;
              addArchingLeafBlade(
                cropBatch,
                bx + Math.cos(ba) * 0.024 * bScale,
                tyBract,
                bz + Math.sin(ba) * 0.024 * bScale,
                ba,
                1.32 - tier * 0.14,
                -0.25,
                0.042 * bScale,
                0.019 * bScale,
                0.004,
                0.0,
                cArtichokeDeep,
                tier === 0 ? cArtichokeTip : cArtichokeViolet,
                cArtichokeViolet,
                2
              );
            }
          }
        }
      }

      // SE border herbs & flowers: 3 fragrant Rosmarinus rosemary bushes + 5 scarlet Papaver poppies
      for (let rm = 0; rm < 3; rm++) {
        const rmx = bed.maxX - 0.20;
        const rmz = bed.minZ + 0.22 + rm * 0.24;
        const rmy = bedSoilTopY(rmx, rmz);
        for (let sp = 0; sp < 9; sp++) {
          const sa = (sp / 9) * Math.PI * 2 + rm;
          const sx = rmx + Math.cos(sa) * 0.075;
          const sz = rmz + Math.sin(sa) * 0.075;
          const sh = 0.20 + (sp % 3) * 0.045;
          cropBatch.addPoleBetween(rmx, rmy, rmz, sx, rmy + sh, sz, 0.008, 0.004, 4, cLoamRidge, cRosemary, true);
          if (sp % 2 === 0) {
            cropBatch.addSpheroid(
              sx * 0.7 + rmx * 0.3,
              rmy + sh * 0.82,
              sz * 0.7 + rmz * 0.3,
              0.014,
              0.018,
              0.014,
              sa,
              (_wx, _wy, _wz, _lx, _ly, _lz, _u, _v, out) => out.copy(cRosemaryBlue)
            );
          }
        }
      }

      for (let pp = 0; pp < 5; pp++) {
        const ppx = bed.maxX - 0.38 + (pp % 2) * 0.14;
        const ppz = bed.minZ + 0.15 + pp * 0.16;
        const ppy = bedSoilTopY(ppx, ppz);
        const ppH = 0.28 + rng() * 0.08;
        cropBatch.addPoleBetween(ppx, ppy, ppz, ppx + 0.015, ppy + ppH, ppz, 0.0045, 0.003, 4, cTopGreen, cTopGreen, false);
        cropBatch.addSpheroid(
          ppx + 0.015,
          ppy + ppH + 0.01,
          ppz,
          0.032,
          0.018,
          0.032,
          pp,
          (_wx, _wy, _wz, _lx, ly, _lz, _u, _v, out) =>
            out.copy(ly > 0.35 ? new THREE.Color("#1f1922") : cPoppyScarlet)
        );
      }
    }
  }

  // ==========================================================================
  // ZONE 2: VINEA JUGATA — 4 Terraced Campanian Staked Vineyard Rows
  // Jashemski Pompeii root casts + Columella De Re Rustica IV
  // 1.00m inter-row alleys (x = -8.85, -9.85, -10.85, -11.85) stay 100% unobstructed!
  // ==========================================================================
  const cPedamentumBase = new THREE.Color("#4f3a28");
  const cPedamentumTop = new THREE.Color("#7d6247");
  const cCantheriusA = new THREE.Color("#cbb06e");
  const cCantheriusNode = new THREE.Color("#9c7e47");
  const cWillowTie = new THREE.Color("#3e2b1d");
  const cVineBarkDark = new THREE.Color("#3c2a1d");
  const cVineBarkMid = new THREE.Color("#573e2c");
  const cTendril = new THREE.Color("#7ca344");

  const cVineLeafSun = new THREE.Color("#88ad44");
  const cVineLeafMid = new THREE.Color("#5b8534");
  const cVineLeafDeep = new THREE.Color("#3e6428");
  const cVineLeafGold = new THREE.Color("#b89a3e");

  const cAmineaDeep = new THREE.Color("#4b2b4f");
  const cAmineaBloom = new THREE.Color("#6b4070");
  const cApianaGold = new THREE.Color("#c9a64c");
  const cApianaAmber = new THREE.Color("#dfc067");

  for (let rIdx = 0; rIdx < VINEYARD_ROW_X.length; rIdx++) {
    const rowX = VINEYARD_ROW_X[rIdx];
    const rowZMin = VINEYARD_ROW_Z_MIN[rIdx];
    const rowSpan = VINEYARD_Z_MAX - rowZMin;
    const rowStations = Math.max(5, Math.round(rowSpan / 0.84));
    const zSpanVine = rowSpan - 0.56;
    const isPurpleRow = rIdx % 2 === 0;

    // 2A. Narrow cultivated soil strip directly under the vine row (halfWidth = 0.23m, z >= rowZMin!)
    const stripSegsZ = Math.max(14, Math.round(24 * (rowSpan / 5.9)));
    const stripGrid: number[][] = [];
    for (let iz = 0; iz <= stripSegsZ; iz++) {
      const fz = iz / stripSegsZ;
      const wz = rowZMin + 0.08 + fz * (rowSpan - 0.16);
      const endFade = Math.min(fz / 0.08, (1.0 - fz) / 0.08, 1.0);
      const rowVerts: number[] = [];
      for (let ix = 0; ix <= 4; ix++) {
        const fx = ix / 4;
        const wx = rowX + (fx - 0.5) * 0.46;
        const prof = Math.sin(fx * Math.PI) * endFade;
        const wy = sampleGladeField(wx, wz).height - 0.022 * (1.0 - prof) + 0.022 * prof;
        const vc = cLoamDark.clone().lerp(cLoamMid, prof * 0.85);
        rowVerts.push(soilBatch.pushVertex(wx, wy, wz, 0, 1, 0, vc, fx, fz));
      }
      stripGrid.push(rowVerts);
    }
    for (let iz = 0; iz < stripSegsZ; iz++) {
      for (let ix = 0; ix < 4; ix++) {
        const a = stripGrid[iz][ix];
        const b = stripGrid[iz][ix + 1];
        const c = stripGrid[iz + 1][ix + 1];
        const d = stripGrid[iz + 1][ix];
        soilBatch.pushIndex3(a, d, c);
        soilBatch.pushIndex3(a, c, b);
      }
    }

    const stationCoords: [number, number, number][] = [];

    // 2B. Vine stations per row: ablaqueatio root saucer + split-chestnut pedamentum + gnarled Vitis trunk
    for (let sIdx = 0; sIdx < rowStations; sIdx++) {
      const vz = rowZMin + 0.28 + (sIdx / (rowStations - 1)) * zSpanVine;
      const vy = sampleGladeField(rowX, vz).height;
      stationCoords.push([rowX, vy, vz]);
      const isRowEndPost = sIdx === 0 || sIdx === rowStations - 1;

      // Hoed circular ablaqueatio water-retaining root basin (Pompeii plaster cast signature!)
      const saucerRings = 3;
      const saucerSegs = 12;
      const sBase = soilBatch.vertexCount;
      soilBatch.pushVertex(rowX, vy + 0.008, vz, 0, 1, 0, cLoamDark, 0.5, 0.5);
      for (let rg = 1; rg <= saucerRings; rg++) {
        const rad = (rg / saucerRings) * 0.23;
        // Sunken inner basin (rg=1), raised hoed annular rim (rg=2), feathered outer skirt (rg=3)
        const lift = rg === 1 ? -0.004 : rg === 2 ? 0.044 : -0.012;
        const rc = rg === 2 ? cLoamRidge : cLoamDark;
        for (let sg = 0; sg < saucerSegs; sg++) {
          const a = (sg / saucerSegs) * Math.PI * 2;
          const sx = rowX + Math.cos(a) * rad;
          const sz = vz + Math.sin(a) * rad;
          soilBatch.pushVertex(
            sx,
            sampleGladeField(sx, sz).height + lift,
            sz,
            0,
            1,
            0,
            rc,
            0.5 + Math.cos(a) * 0.5,
            0.5 + Math.sin(a) * 0.5
          );
        }
      }
      for (let sg = 0; sg < saucerSegs; sg++) {
        const sn = (sg + 1) % saucerSegs;
        soilBatch.pushIndex3(sBase, sBase + 1 + sn, sBase + 1 + sg);
      }
      for (let rg = 0; rg < saucerRings - 1; rg++) {
        const r0 = sBase + 1 + rg * saucerSegs;
        const r1 = sBase + 1 + (rg + 1) * saucerSegs;
        for (let sg = 0; sg < saucerSegs; sg++) {
          const sn = (sg + 1) % saucerSegs;
          soilBatch.pushIndex3(r0 + sg, r0 + sn, r1 + sn);
          soilBatch.pushIndex3(r0 + sg, r1 + sn, r1 + sg);
        }
      }

      // Weathered split-chestnut stake (*pedamentum*, heavier end-posts anchoring horizontal iuga!)
      const stakeLeanX = (rng() - 0.5) * 0.022;
      const stakeLeanZ = (rng() - 0.5) * 0.022;
      const stakeH = (isRowEndPost ? 1.41 : 1.37) + (rng() - 0.5) * 0.04;
      const rBot = isRowEndPost ? 0.038 : 0.032;
      const rTop = isRowEndPost ? 0.028 : 0.023;
      woodBatch.addPoleBetween(
        rowX - 0.028,
        vy - 0.04,
        vz,
        rowX - 0.028 + stakeLeanX,
        vy + stakeH,
        vz + stakeLeanZ,
        rBot,
        rTop,
        6,
        cPedamentumBase,
        cPedamentumTop,
        true
      );

      // Gnarled, twisted old *Vitis vinifera* trunk rising from saucer & trained onto lower/upper reeds
      const trunkPts: THREE.Vector3[] = [];
      const trunkRadii: number[] = [];
      for (let k = 0; k <= 6; k++) {
        const kt = k / 6;
        const twistX = Math.sin(kt * Math.PI * 2.2 + sIdx + rIdx) * 0.042;
        const twistZ = Math.cos(kt * Math.PI * 1.8 + sIdx) * 0.048;
        trunkPts.push(
          new THREE.Vector3(rowX + 0.026 + twistX, vy + kt * 1.10, vz + twistZ)
        );
        trunkRadii.push(0.034 * (1.0 - kt * 0.58));
      }
      woodBatch.addTube(
        trunkPts,
        trunkRadii,
        6,
        (t, _a, out) => out.copy(cVineBarkDark).lerp(cVineBarkMid, t),
        true
      );

      // Bilateral horizontal woody vine cordons (*brachia*) along lower (0.68m) & upper (1.12m) cantherii
      const cordonHeights = [0.68, 1.12];
      for (let chIdx = 0; chIdx < cordonHeights.length; chIdx++) {
        const ch = cordonHeights[chIdx];
        const armSpan = Math.min(chIdx === 0 ? 0.44 : 0.38, (zSpanVine / (rowStations - 1)) * 0.52);
        for (let dir = -1; dir <= 1; dir += 2) {
          if ((sIdx === 0 && dir === -1) || (sIdx === rowStations - 1 && dir === 1)) {
            continue;
          }
          const armPts: THREE.Vector3[] = [];
          const armRadii: number[] = [];
          for (let ap = 0; ap <= 4; ap++) {
            const at = ap / 4;
            const az = vz + dir * armSpan * at;
            const ay =
              sampleGladeField(rowX, az).height +
              ch +
              Math.sin(at * Math.PI * 1.5 + sIdx) * 0.028;
            const ax = rowX + Math.sin(at * 4.0 + dir) * 0.032;
            armPts.push(new THREE.Vector3(ax, ay, az));
            armRadii.push(0.015 * (1.0 - at * 0.55));
          }
          woodBatch.addTube(armPts, armRadii, 5, (_t, _a, out) => out.copy(cVineBarkMid), true);
        }
      }

      // Helical curling green vine tendrils (*capreoli*) along the reeds (kept >= rowZMin + 0.14)
      for (let td = 0; td < 2; td++) {
        if (sIdx === 0 && td === 0) continue;
        const tzBase = vz + (td === 0 ? -0.20 : 0.22);
        const tyBase = sampleGladeField(rowX, tzBase).height + (td === 0 ? 0.68 : 1.12);
        const tPts: THREE.Vector3[] = [];
        const tRad: number[] = [];
        for (let tp = 0; tp <= 10; tp++) {
          const tt = tp / 10;
          tPts.push(
            new THREE.Vector3(
              rowX + Math.cos(tt * 14.0) * 0.022 * (1.0 - tt * 0.4),
              tyBase - tt * 0.09,
              tzBase + tt * 0.07 + Math.sin(tt * 14.0) * 0.018
            )
          );
          tRad.push(0.0028 * (1.0 - tt * 0.5));
        }
        cropBatch.addTube(tPts, tRad, 4, (_t, _a, out) => out.copy(cTendril), false);
      }

      // Dark osier willow lashing knots (*vimina*) at both stake-to-reed intersections!
      for (const reedH of [0.68, 1.12]) {
        woodBatch.addSpheroid(
          rowX - 0.015,
          vy + reedH,
          vz,
          0.026,
          0.022,
          0.026,
          sIdx,
          (_wx, _wy, _wz, _lx, _ly, _lz, _u, _v, out) => out.copy(cWillowTie)
        );
      }
    }

    // 2C. Twin horizontal golden-tan *Arundo donax* giant-reed crossbars (*iuga / cantherii*) along the row
    for (const reedH of [0.68, 1.12]) {
      const reedPts: THREE.Vector3[] = [];
      const reedRadii: number[] = [];
      const reedSegs = Math.max(12, Math.round(18 * (rowSpan / 5.9)));
      const zStart = Math.max(rowZMin + 0.12, stationCoords[0][2] - 0.14);
      const zEnd = stationCoords[stationCoords.length - 1][2] + 0.14;

      for (let rs = 0; rs <= reedSegs; rs++) {
        const rf = rs / reedSegs;
        const rz = zStart + rf * (zEnd - zStart);
        const ry = sampleGladeField(rowX, rz).height + reedH;
        const nodeSwell = rs % 3 === 0 ? 1.22 : 1.0;
        reedPts.push(new THREE.Vector3(rowX - 0.006, ry, rz));
        reedRadii.push(0.0145 * nodeSwell);
      }
      woodBatch.addTube(
        reedPts,
        reedRadii,
        5,
        (t, _a, out) => {
          const nodeBand = Math.abs(Math.sin(t * Math.PI * 12.0)) > 0.94 ? 1.0 : 0.0;
          out.copy(cCantheriusA).lerp(cCantheriusNode, nodeBand * 0.75);
        },
        true
      );
    }

    // 2D. Lush 3D Vitis vinifera canopy leaves + hanging 3D multi-berry grape clusters!
    // Kept strictly within |dx| <= 0.21m of rowX AND z >= rowZMin + 0.15m so Horreum stairs enjoy a 0.80m sunny landing!
    const zMinRow = Math.max(rowZMin + 0.15, stationCoords[0][2] - 0.06);
    const zMaxRow = stationCoords[stationCoords.length - 1][2] + 0.08;
    const leavesPerRow = Math.round(390 * (rowSpan / 5.9));

    for (let lf = 0; lf < leavesPerRow; lf++) {
      const fz = rng();
      const lz = zMinRow + fz * (zMaxRow - zMinRow);
      const baseG = sampleGladeField(rowX, lz).height;
      // Concentrate foliage along the two cordon tiers (0.68m and 1.12m) + crown shoots
      const tierPick = rng();
      const ly =
        baseG +
        (tierPick < 0.45
          ? 0.56 + rng() * 0.28
          : tierPick < 0.90
            ? 0.98 + rng() * 0.34
            : 0.34 + rng() * 0.24);
      const sideSign = rng() < 0.5 ? -1 : 1;
      const lx = rowX + sideSign * (0.03 + rng() * 0.145);

      const outAng =
        (sideSign > 0 ? 0 : Math.PI) + (rng() - 0.5) * 1.45;
      const nx = Math.cos(outAng) * 0.82;
      const nz = Math.sin(outAng) * 0.82;
      const ny = 0.42 + rng() * 0.45;
      const nInv = 1.0 / Math.hypot(nx, ny, nz);

      // Midrib points outward & gently downward like sun-basking Mediterranean grape leaves
      const pitchLeaf = -0.35 + (rng() - 0.5) * 0.85;
      const yawLeaf = outAng + (rng() - 0.5) * 0.9;
      const dx = Math.cos(yawLeaf) * Math.cos(pitchLeaf);
      const dy = Math.sin(pitchLeaf);
      const dz = Math.sin(yawLeaf) * Math.cos(pitchLeaf);

      const sunHeightT = clamp01((ly - baseG - 0.45) / 0.85);
      const lc = cVineLeafDeep
        .clone()
        .lerp(cVineLeafMid, 0.35 + rng() * 0.45)
        .lerp(cVineLeafSun, sunHeightT * (0.4 + rng() * 0.55));
      if (rng() < 0.065) {
        lc.lerp(cVineLeafGold, 0.55);
      }

      vineLeafSpecs.push({
        px: lx,
        py: ly,
        pz: lz,
        dx,
        dy,
        dz,
        nx: nx * nInv,
        ny: ny * nInv,
        nz: nz * nInv,
        size: 0.088 + rng() * 0.048,
        color: lc,
        phase: rng() * Math.PI * 2,
      });
    }

    // Hanging 3D 16-berry grape bunches (*uvae*) scaled cleanly per row length!
    const clustersPerRow = Math.round(29 * (rowSpan / 5.9));
    for (let cl = 0; cl < clustersPerRow; cl++) {
      const fz = (cl + 0.2 + rng() * 0.6) / clustersPerRow;
      const cz = zMinRow + 0.06 + fz * (zMaxRow - zMinRow - 0.12);
      const baseG = sampleGladeField(rowX, cz).height;
      const upperTier = cl % 2 === 0;
      const cy = baseG + (upperTier ? 1.09 : 0.66) + (rng() - 0.5) * 0.04;
      const cx = rowX + (rng() - 0.5) * 0.13;

      const usePurple = rng() < 0.85 ? isPurpleRow : !isPurpleRow;
      const cc = usePurple
        ? cAmineaDeep.clone().lerp(cAmineaBloom, rng() * 0.65)
        : cApianaGold.clone().lerp(cApianaAmber, rng() * 0.65);

      grapeClusterSpecs.push({
        x: cx,
        y: cy,
        z: cz,
        yaw: rng() * Math.PI * 2,
        tiltX: (rng() - 0.5) * 0.12,
        tiltZ: (rng() - 0.5) * 0.12,
        scale: 0.88 + rng() * 0.32,
        color: cc,
        phase: rng() * Math.PI * 2,
        isPurple: usePurple ? 1 : 0,
      });
    }
  }

  // 2E. Two overflowing woven wicker vintage baskets (*corbes vindemitoriae*) inline at row ends!
  const vintageBasketSpots: [number, number, boolean][] = [
    [VINEYARD_ROW_X[0], VINEYARD_Z_MAX + 0.14, true],
    [VINEYARD_ROW_X[2], VINEYARD_Z_MAX + 0.14, false],
  ];
  for (const [bx, bz, purpleMain] of vintageBasketSpots) {
    const by = sampleGladeField(bx, bz).height;
    const cWickerA = new THREE.Color("#8d6b47");
    const cWickerB = new THREE.Color("#6e5034");

    // Flared woven wicker cylinder (6 horizontal willow coils)
    for (let ring = 0; ring < 6; ring++) {
      const rt = ring / 5;
      const rRad = 0.135 + rt * 0.045;
      const ry = by + 0.02 + ring * 0.036;
      const ringPts: THREE.Vector3[] = [];
      const ringRadii: number[] = [];
      for (let s = 0; s <= 12; s++) {
        const a = (s / 12) * Math.PI * 2;
        ringPts.push(new THREE.Vector3(bx + Math.cos(a) * rRad, ry, bz + Math.sin(a) * rRad));
        ringRadii.push(ring === 5 ? 0.022 : 0.018);
      }
      woodBatch.addTube(
        ringPts,
        ringRadii,
        5,
        (_t, _a, out) => out.copy(ring % 2 === 0 ? cWickerA : cWickerB),
        false
      );
    }

    // Heaped harvested grape mound & vine leaves overflowing top of basket!
    for (let g = 0; g < 16; g++) {
      const ga = g * 2.399;
      const gr = Math.sqrt(g / 16) * 0.135;
      const gx = bx + Math.cos(ga) * gr;
      const gz = bz + Math.sin(ga) * gr;
      const gy = by + 0.215 + (1.0 - gr / 0.14) * 0.065;
      const gCol =
        g % 4 === 3
          ? purpleMain
            ? cApianaAmber
            : cAmineaBloom
          : purpleMain
            ? cAmineaDeep
            : cApianaGold;
      cropBatch.addSpheroid(
        gx,
        gy,
        gz,
        0.036,
        0.028,
        0.036,
        ga,
        (_wx, _wy, _wz, _lx, _ly, _lz, _u, _v, out) => out.copy(gCol)
      );
    }
  }

  // ==========================================================================
  // ZONE 3: SEGES FARIS ET HORDEI & AREA TRITURAE (Emmer/Barley Field & Threshing Floor)
  // ==========================================================================
  // 3A. Ploughed Ridge-and-Furrow Sun-Baked Golden-Ochre Loam & Straw Chaff Mesh (*Porcae et Sulci*)
  const cSegesFurrow = new THREE.Color("#7d6543");
  const cSegesMid = new THREE.Color("#937850");
  const cSegesCrest = new THREE.Color("#a6895c");
  const cSegesChaff = new THREE.Color("#c2a56e");
  const cSegesVerge = new THREE.Color("#7a7848");

  const gfW = GRAIN_FIELD_BOUNDS.maxX - GRAIN_FIELD_BOUNDS.minX;
  const gfD = GRAIN_FIELD_BOUNDS.maxZ - GRAIN_FIELD_BOUNDS.minZ;
  const gfNx = 54;
  const gfNz = 40;
  const gfGrid: number[][] = [];

  for (let iz = 0; iz <= gfNz; iz++) {
    const fz = iz / gfNz;
    const wz = GRAIN_FIELD_BOUNDS.minZ + fz * gfD;
    const edgeZ = Math.min(fz / 0.07, (1.0 - fz) / 0.07, 1.0);
    const rowIds: number[] = [];

    for (let ix = 0; ix <= gfNx; ix++) {
      const fx = ix / gfNx;
      const wx = GRAIN_FIELD_BOUNDS.minX + fx * gfW;
      const edgeX = Math.min(fx / 0.06, (1.0 - fx) / 0.06, 1.0);
      const mask = Math.pow(clamp01(Math.min(edgeX, edgeZ)), 0.7);

      // East-west Roman plough ridges (*porcae*) spaced every ~0.28m
      const furrowWave = Math.sin(wz * 22.4 + fbm2D(wx * 0.5, wz * 0.5, 2) * 1.2);
      const ridgeLift = (0.022 + furrowWave * 0.019) * mask;
      const baseH = sampleGladeField(wx, wz).height;
      const wy = baseH - 0.024 * (1.0 - mask) + ridgeLift;

      // Sun-baked Campanian golden-ochre loam (#7d6543 furrow -> #a6895c ridge crest + straw chaff)
      const crestT = clamp01(furrowWave * 0.5 + 0.5);
      const inSwath =
        (wz >= -15.55 && wz <= -14.75) || (wx >= -6.05 && wx <= -5.25);
      const chaffPatch = clamp01(fbm2D(wx * 1.8 + 4.2, wz * 1.8 - 2.7, 2) * 0.5 + 0.5);
      const vc = cSegesFurrow
        .clone()
        .lerp(cSegesMid, 0.35 + crestT * 0.42)
        .lerp(cSegesCrest, crestT * 0.78)
        .lerp(cSegesChaff, (inSwath ? 0.28 : 0.14) * chaffPatch)
        .lerp(cSegesVerge, (1.0 - mask) * 0.65);

      const nzSlope = Math.cos(wz * 22.4) * 0.26 * mask;
      const inv = 1.0 / Math.hypot(0, 1.0, nzSlope);
      rowIds.push(soilBatch.pushVertex(wx, wy, wz, 0, inv, -nzSlope * inv, vc, fx, fz));
    }
    gfGrid.push(rowIds);
  }
  for (let iz = 0; iz < gfNz; iz++) {
    for (let ix = 0; ix < gfNx; ix++) {
      const a = gfGrid[iz][ix];
      const b = gfGrid[iz][ix + 1];
      const c = gfGrid[iz + 1][ix + 1];
      const d = gfGrid[iz + 1][ix];
      soilBatch.pushIndex3(a, d, c);
      soilBatch.pushIndex3(a, c, b);
    }
  }

  // 3B. ~3,750 Standing Emmer Wheat (*Far*) & Bearded Barley (*Hordeum*) Stalks
  //     + ~460 Short Cut Golden Stubble Stalks in the Reaper's Working Furrow!
  const cEmmerGold = new THREE.Color("#d4a64a");
  const cEmmerWarm = new THREE.Color("#c58f38");
  const cBarleyPale = new THREE.Color("#e4c874");
  const cPoppyRed = new THREE.Color("#dc3422");
  const cCornflowerBlue = new THREE.Color("#3664c8");

  const isNearStook = (x: number, z: number, pad: number): boolean => {
    for (const [sx, sz] of WHEAT_STOOK_SPOTS) {
      if (Math.hypot(x - sx, z - sz) < pad) return true;
    }
    return false;
  };

  // Structured plough-ridge rows + natural seed scatter (~3,800 standing stalks)
  const grainRows = 22;
  const stalksPerRow = 195;
  for (let r = 0; r < grainRows; r++) {
    const rzBase =
      GRAIN_FIELD_BOUNDS.minZ + 0.18 + (r / (grainRows - 1)) * (gfD - 0.36);

    for (let s = 0; s < stalksPerRow; s++) {
      const sx =
        GRAIN_FIELD_BOUNDS.minX +
        0.16 +
        (s / (stalksPerRow - 1)) * (gfW - 0.32) +
        (rng() - 0.5) * 0.055;
      const sz = rzBase + (rng() - 0.5) * 0.145;

      if (isNearStook(sx, sz, 0.44)) continue;

      const inReaperSwath =
        (sz >= -15.55 && sz <= -14.75) || (sx >= -6.05 && sx <= -5.25);

      const baseG = sampleGladeField(sx, sz).height + 0.022;

      if (inReaperSwath) {
        // Populate ~1 in 2 grid spots in the reaper's furrow with short freshly-reaped golden stubble!
        if (rng() < 0.52) {
          stubbleSpecs.push({
            x: sx,
            y: baseG,
            z: sz,
            yaw: rng() * Math.PI * 2,
            tiltX: (rng() - 0.5) * 0.1,
            tiltZ: (rng() - 0.5) * 0.1,
            scaleY: 0.85 + rng() * 0.45,
            scaleXZ: 0.9 + rng() * 0.3,
            color: cEmmerGold.clone().lerp(cBarleyPale, rng() * 0.55),
            phase: rng() * Math.PI * 2,
          });
        }
        continue;
      }

      // Feathered margin height taper + subtle growth patches via FBM
      const vigor = 0.84 + (fbm2D(sx * 0.55, sz * 0.55, 2) * 0.5 + 0.5) * 0.34;
      const speciesBlend = clamp01(fbm2D(sx * 0.35 + 8.1, sz * 0.35 - 3.4, 2) * 0.5 + 0.5);
      const sc = cEmmerWarm
        .clone()
        .lerp(cEmmerGold, 0.35 + rng() * 0.5)
        .lerp(cBarleyPale, speciesBlend * 0.68);

      wheatStalkSpecs.push({
        x: sx,
        y: baseG,
        z: sz,
        yaw: -0.35 + (rng() - 0.5) * 1.65,
        tiltX: (rng() - 0.5) * 0.09,
        tiltZ: (rng() - 0.5) * 0.09,
        scaleY: vigor * (0.86 + rng() * 0.24),
        scaleXZ: 0.88 + rng() * 0.28,
        color: sc,
        phase: rng() * Math.PI * 2,
      });
    }
  }

  // 3B2. 65 Short Golden Stubble / Meadow-Grass Verge Tufts softening GRAIN_FIELD_BOUNDS outer edges!
  const cVergeMeadow = new THREE.Color("#7f9c46");
  const cVergeOat = new THREE.Color("#c8ab5c");
  const perimeterTotal = 2.0 * (gfW + gfD);
  for (let vt = 0; vt < 65; vt++) {
    const perimPos = ((vt + 0.35 + (rng() - 0.5) * 0.65) / 65) * perimeterTotal;
    const crossJitter = (rng() - 0.42) * 0.34; // straddles outer border into surrounding meadow
    let vx = 0;
    let vz = 0;
    if (perimPos < gfW) {
      // North sunny border (maxZ = -12.8)
      vx = GRAIN_FIELD_BOUNDS.minX + perimPos;
      vz = GRAIN_FIELD_BOUNDS.maxZ + crossJitter;
    } else if (perimPos < gfW + gfD) {
      // East border (maxX = -4.3)
      vx = GRAIN_FIELD_BOUNDS.maxX + crossJitter;
      vz = GRAIN_FIELD_BOUNDS.maxZ - (perimPos - gfW);
    } else if (perimPos < 2.0 * gfW + gfD) {
      // South wattle-hedgerow border (minZ = -17.8, stay clear of fence at z = -18.0)
      vx = GRAIN_FIELD_BOUNDS.maxX - (perimPos - (gfW + gfD));
      vz = Math.max(-17.90, GRAIN_FIELD_BOUNDS.minZ - crossJitter * 0.65);
    } else {
      // West wattle-hedgerow border (minX = -11.8, stay clear of fence at x = -12.02)
      vx = Math.max(-11.92, GRAIN_FIELD_BOUNDS.minX - crossJitter * 0.65);
      vz = GRAIN_FIELD_BOUNDS.minZ + (perimPos - (2.0 * gfW + gfD));
    }
    if (isNearStook(vx, vz, 0.40)) continue;

    const vy = sampleGladeField(vx, vz).height + 0.008;
    const outerMix = clamp01(crossJitter * 1.8 + 0.45);
    const tuftCol = cEmmerGold
      .clone()
      .lerp(cVergeOat, 0.45)
      .lerp(cVergeMeadow, outerMix * 0.72);

    stubbleSpecs.push({
      x: vx,
      y: vy,
      z: vz,
      yaw: rng() * Math.PI * 2,
      tiltX: (rng() - 0.5) * 0.16,
      tiltZ: (rng() - 0.5) * 0.16,
      scaleY: 1.05 + rng() * 0.55,
      scaleXZ: 1.12 + rng() * 0.38,
      color: tuftCol,
      phase: rng() * Math.PI * 2,
    });
  }

  // Lying freshly-reaped wheat swathes (*manipuli*) resting neatly beside the reaper's furrow
  const cStrawGold = new THREE.Color("#dab55b");
  const cStrawDeep = new THREE.Color("#ab8235");
  const cStrawTie = new THREE.Color("#e8cd7e");
  const swathSpots: [number, number, number][] = [
    [-7.45, -14.68, 0.25],
    [-8.95, -15.62, -0.18],
    [-10.35, -14.70, 0.32],
  ];
  for (const [swx, swz, swYaw] of swathSpots) {
    const swy = sampleGladeField(swx, swz).height + 0.045;
    woodBatch.addPoleBetween(
      swx - Math.cos(swYaw) * 0.24,
      swy,
      swz - Math.sin(swYaw) * 0.24,
      swx + Math.cos(swYaw) * 0.28,
      swy + 0.025,
      swz + Math.sin(swYaw) * 0.28,
      0.048,
      0.062,
      6,
      cStrawDeep,
      cStrawGold,
      true
    );
  }

  // 3C. ~96 Scarlet Corn-Poppies (*Papaver rhoeas*) & Cobalt Cornflowers (*Centaurea cyanus*) along margins!
  let weedAttempts = 0;
  while (arableWeedSpecs.length < 96 && weedAttempts < 600) {
    weedAttempts++;
    // Concentrate 80% along field margins & furrow borders where sunlight hits
    const edgeMode = rng();
    let wx = 0;
    let wz = 0;
    if (edgeMode < 0.3) {
      wx = GRAIN_FIELD_BOUNDS.minX + 0.1 + rng() * (gfW - 0.2);
      wz = GRAIN_FIELD_BOUNDS.maxZ - 0.08 - rng() * 0.65;
    } else if (edgeMode < 0.55) {
      wx = GRAIN_FIELD_BOUNDS.maxX - 0.08 - rng() * 0.65;
      wz = GRAIN_FIELD_BOUNDS.minZ + 0.1 + rng() * (gfD - 0.2);
    } else if (edgeMode < 0.8) {
      wx = GRAIN_FIELD_BOUNDS.minX + 0.1 + rng() * 0.7;
      wz = GRAIN_FIELD_BOUNDS.minZ + 0.1 + rng() * (gfD - 0.2);
    } else {
      wx = GRAIN_FIELD_BOUNDS.minX + 0.25 + rng() * (gfW - 0.5);
      wz = GRAIN_FIELD_BOUNDS.minZ + 0.25 + rng() * (gfD - 0.5);
    }

    if (
      (wz >= -15.48 && wz <= -14.82) ||
      (wx >= -5.98 && wx <= -5.32) ||
      isNearStook(wx, wz, 0.45)
    ) {
      continue;
    }

    const isPoppy = rng() < 0.58;
    const fc = isPoppy
      ? cPoppyRed.clone().offsetHSL((rng() - 0.5) * 0.02, 0, (rng() - 0.5) * 0.06)
      : cCornflowerBlue.clone().offsetHSL((rng() - 0.5) * 0.03, 0, (rng() - 0.5) * 0.07);

    arableWeedSpecs.push({
      x: wx,
      y: sampleGladeField(wx, wz).height + 0.02,
      z: wz,
      yaw: rng() * Math.PI * 2,
      tiltX: (rng() - 0.5) * 0.14,
      tiltZ: (rng() - 0.5) * 0.14,
      scaleY: 0.92 + rng() * 0.36,
      scaleXZ: 0.90 + rng() * 0.32,
      color: fc,
      phase: rng() * Math.PI * 2,
    });
  }

  // 3D. 6 Conical Tied Harvest Wheat Stooks (*Mergetes*) at exact WHEAT_STOOK_SPOTS
  for (let stIdx = 0; stIdx < WHEAT_STOOK_SPOTS.length; stIdx++) {
    const [sx, sz] = WHEAT_STOOK_SPOTS[stIdx];
    const sy = sampleGladeField(sx, sz).height;
    const stookH = 0.86 + (stIdx % 2) * 0.05;

    // 8 bundled golden sheaves leaning inward to a cinched waist & flaring into bearded wheat crowns
    const sheaves = 8;
    for (let sh = 0; sh < sheaves; sh++) {
      const a = (sh / sheaves) * Math.PI * 2 + stIdx * 0.4;
      const footR = 0.29 + (rng() - 0.5) * 0.03;
      const waistR = 0.085;
      const crownR = 0.155 + (rng() - 0.5) * 0.025;

      const pts = [
        new THREE.Vector3(sx + Math.cos(a) * footR, sy - 0.01, sz + Math.sin(a) * footR),
        new THREE.Vector3(sx + Math.cos(a) * (footR * 0.58), sy + stookH * 0.36, sz + Math.sin(a) * (footR * 0.58)),
        new THREE.Vector3(sx + Math.cos(a) * waistR, sy + stookH * 0.68, sz + Math.sin(a) * waistR),
        new THREE.Vector3(sx + Math.cos(a + 0.18) * crownR, sy + stookH, sz + Math.sin(a + 0.18) * crownR),
      ];
      woodBatch.addTube(
        pts,
        [0.078, 0.068, 0.052, 0.066],
        6,
        (t, _ang, out) => out.copy(cStrawDeep).lerp(cStrawGold, t * 0.85 + 0.15),
        true
      );
    }

    // Twisted golden straw waist-band (*vinculum*)
    const bandPts: THREE.Vector3[] = [];
    const bandRad: number[] = [];
    for (let b = 0; b <= 12; b++) {
      const ba = (b / 12) * Math.PI * 2;
      bandPts.push(
        new THREE.Vector3(
          sx + Math.cos(ba) * 0.132,
          sy + stookH * 0.67,
          sz + Math.sin(ba) * 0.132
        )
      );
      bandRad.push(0.019);
    }
    woodBatch.addTube(bandPts, bandRad, 5, (_t, _a, out) => out.copy(cStrawTie), false);
  }

  // 3E. Circular Stone-Paved Roman Threshing Floor (*Area Triturae*) + 1.65m Straw Stack (*Meta Fenaria*)
  const tfCx = THRESHING_FLOOR.cx;
  const tfCz = THRESHING_FLOOR.cz;
  const tfRad = THRESHING_FLOOR.radius;
  const cFlagA = new THREE.Color("#b4a896");
  const cFlagB = new THREE.Color("#9e9382");
  const cFlagC = new THREE.Color("#c2b6a3");
  const cMortarBed = new THREE.Color("#7a6e5d");
  const cKerbTop = new THREE.Color("#beb29f");

  // Compacted sandy pozzolana mortar bed flush (+0.009m) under flagstones
  const bedSegs = 28;
  const mCenter = stoneBatch.pushVertex(
    tfCx,
    sampleGladeField(tfCx, tfCz).height + 0.010,
    tfCz,
    0,
    1,
    0,
    cMortarBed,
    0.5,
    0.5
  );
  const mRingStart = stoneBatch.vertexCount;
  for (let s = 0; s < bedSegs; s++) {
    const a = (s / bedSegs) * Math.PI * 2;
    const px = tfCx + Math.cos(a) * (tfRad + 0.04);
    const pz = tfCz + Math.sin(a) * (tfRad + 0.04);
    stoneBatch.pushVertex(
      px,
      sampleGladeField(px, pz).height + 0.008,
      pz,
      0,
      1,
      0,
      cMortarBed,
      0.5 + Math.cos(a) * 0.5,
      0.5 + Math.sin(a) * 0.5
    );
  }
  for (let s = 0; s < bedSegs; s++) {
    stoneBatch.pushIndex3(mCenter, mRingStart + ((s + 1) % bedSegs), mRingStart + s);
  }

  // Radial fitted polygonal Campanian flagstones (+0.018m flush so threshers walk smoothly across!)
  // Center heptagonal keystone slab
  const cHubVerts: THREE.Vector3[] = [];
  for (let s = 0; s < 7; s++) {
    const a = (s / 7) * Math.PI * 2 + 0.2;
    const r = 0.30 + (rng() - 0.5) * 0.03;
    const px = tfCx + Math.cos(a) * r;
    const pz = tfCz + Math.sin(a) * r;
    cHubVerts.push(new THREE.Vector3(px, sampleGladeField(px, pz).height + 0.019, pz));
  }
  const hubCenter = new THREE.Vector3(
    tfCx,
    sampleGladeField(tfCx, tfCz).height + 0.020,
    tfCz
  );
  for (let s = 0; s < 7; s++) {
    stoneBatch.addTri(hubCenter, cHubVerts[(s + 1) % 7], cHubVerts[s], cFlagC, cFlagA, cFlagA);
  }

  // 3 concentric rings of irregular beveled trapezoidal flagstones (10 + 16 + 22 = 48 stones)
  const flagRings: [number, number, number][] = [
    [0.32, 0.72, 10],
    [0.74, 1.14, 16],
    [1.16, 1.48, 22],
  ];
  for (let rg = 0; rg < flagRings.length; rg++) {
    const [rIn, rOut, count] = flagRings[rg];
    const angOff = rg * 0.37;
    for (let s = 0; s < count; s++) {
      const gap = 0.022 / ((rIn + rOut) * 0.5);
      const a0 = angOff + (s / count) * Math.PI * 2 + gap + (rng() - 0.5) * 0.02;
      const a1 = angOff + ((s + 1) / count) * Math.PI * 2 - gap + (rng() - 0.5) * 0.02;
      const ri = rIn + (rng() - 0.5) * 0.018;
      const ro = rOut + (rng() - 0.5) * 0.018;
      const lift = 0.018 + (rng() - 0.5) * 0.003;

      const mkPt = (ang: number, rad: number, yAdd: number) => {
        const px = tfCx + Math.cos(ang) * rad;
        const pz = tfCz + Math.sin(ang) * rad;
        return new THREE.Vector3(px, sampleGladeField(px, pz).height + yAdd, pz);
      };

      const p0 = mkPt(a0, ri, lift);
      const p1 = mkPt(a1, ri, lift);
      const p2 = mkPt(a1, ro, lift);
      const p3 = mkPt(a0, ro, lift);

      const fc =
        (s + rg) % 3 === 0 ? cFlagA : (s + rg) % 3 === 1 ? cFlagB : cFlagC;
      const fcEdge = fc.clone().multiplyScalar(0.9);
      stoneBatch.addQuad(p0, p1, p2, p3, fcEdge, fc, fcEdge, fc);
    }
  }

  // 28 chiseled dressed limestone perimeter kerb stones (*umbones*) around r = 1.55m
  const kerbCount = 28;
  for (let k = 0; k < kerbCount; k++) {
    const a = (k / kerbCount) * Math.PI * 2;
    const kx = tfCx + Math.cos(a) * tfRad;
    const kz = tfCz + Math.sin(a) * tfRad;
    const ky = sampleGladeField(kx, kz).height;
    stoneBatch.addOrientedBox(
      kx,
      ky + 0.024,
      kz,
      0.13,
      0.068,
      0.31,
      -a,
      0,
      (rng() - 0.5) * 0.03,
      cMortarBed,
      k % 2 === 0 ? cKerbTop : cFlagA
    );
  }

  // Scattered loose golden chaff & threshed grain patches on the threshing floor (+0.022m flush)
  for (let ch = 0; ch < 18; ch++) {
    const ca = rng() * Math.PI * 2;
    const cr = 0.25 + rng() * (tfRad - 0.42);
    const chx = tfCx + Math.cos(ca) * cr;
    const chz = tfCz + Math.sin(ca) * cr;
    const chy = sampleGladeField(chx, chz).height + 0.023;
    soilBatch.addSpheroid(
      chx,
      chy,
      chz,
      0.09 + rng() * 0.08,
      0.006,
      0.06 + rng() * 0.06,
      rng() * Math.PI,
      (_wx, _wy, _wz, _lx, _ly, _lz, _u, _v, out) => out.copy(cStrawTie)
    );
  }

  // 1.65m tall 6-course layered bundled-straw Roman haystack (*meta fenaria*) at exact (strawStackX, strawStackZ)
  const msX = THRESHING_FLOOR.strawStackX;
  const msZ = THRESHING_FLOOR.strawStackZ;
  const msR = THRESHING_FLOOR.strawStackRadius;
  const msY = sampleGladeField(msX, msZ).height;
  const msHeight = 1.65;
  const cMetaHoney = new THREE.Color("#b69146");
  const cMetaSun = new THREE.Color("#d8b96a");
  const cMetaUmber = new THREE.Color("#694e26");

  // 6 stepped horizontal overlapping bundled-straw courses (each overhanging the course below!)
  // [yBot, yTop, rBotLip, rTopNeck]
  const metaCourses: [number, number, number, number][] = [
    [-0.03, 0.34, msR * 0.99, msR * 0.96],
    [0.25, 0.62, msR * 1.05, msR * 0.98], // Classic Roman meta rain-shedding belly swell!
    [0.53, 0.89, msR * 1.02, msR * 0.89],
    [0.80, 1.14, msR * 0.88, msR * 0.70],
    [1.06, 1.38, msR * 0.68, msR * 0.45],
    [1.30, msHeight, msR * 0.46, 0.055],
  ];

  const metaSegs = 22;
  for (let cIdx = 0; cIdx < metaCourses.length; cIdx++) {
    const [yBot, yTop, rLip, rNeck] = metaCourses[cIdx];
    const courseFrac = cIdx / (metaCourses.length - 1);
    const rTuck = cIdx === 0 ? rLip * 0.90 : Math.max(0.05, rLip - 0.085);

    // 4 profile rings per stepped straw course:
    // 0: recessed shadow-tuck underside, 1: rolled overhang lip, 2: plump convex bundle belly, 3: upper course neck
    const courseRings: number[][] = [];
    for (let p = 0; p < 4; p++) {
      const ringIds: number[] = [];
      for (let s = 0; s < metaSegs; s++) {
        const a = (s / metaSegs) * Math.PI * 2;
        const bundleFlute =
          1.0 +
          Math.sin(a * 11.0 + cIdx * 1.7) * 0.035 +
          Math.cos(a * 5.0 - cIdx * 1.1) * 0.018;
        const dripUndul = Math.sin(a * 7.0 + cIdx * 2.3) * 0.014;

        let rad = rLip;
        let yRel = yBot;
        let ny = 0.25;
        let nr = 0.96;
        const vc = new THREE.Color();

        if (p === 0) {
          rad = rTuck;
          yRel = yBot - 0.012;
          ny = -0.85;
          nr = 0.52;
          vc.copy(cMetaUmber);
        } else if (p === 1) {
          rad = rLip * bundleFlute;
          yRel = yBot + 0.028 + dripUndul;
          ny = -0.15;
          nr = 0.98;
          vc.copy(cMetaHoney).lerp(cMetaUmber, 0.36);
        } else if (p === 2) {
          rad = (rLip * 0.62 + rNeck * 0.38 + 0.028) * bundleFlute;
          yRel = yBot + (yTop - yBot) * 0.48 + dripUndul * 0.5;
          ny = 0.34 + courseFrac * 0.24;
          nr = 0.92;
          vc.copy(cMetaHoney)
            .lerp(cMetaSun, 0.38 + courseFrac * 0.52)
            .lerp(cStrawTie, (s % 2) * 0.14);
        } else {
          rad = rNeck * (cIdx === metaCourses.length - 1 ? 1.0 : bundleFlute * 0.97);
          yRel = yTop;
          ny = 0.52 + courseFrac * 0.28;
          nr = 0.84;
          vc.copy(cMetaHoney)
            .lerp(cMetaSun, 0.32 + courseFrac * 0.48)
            .lerp(cMetaUmber, cIdx < metaCourses.length - 1 ? 0.24 : 0.0);
        }

        const vx = msX + Math.cos(a) * rad;
        const vz = msZ + Math.sin(a) * rad;
        const vy = msY + yRel;
        const nx = Math.cos(a) * nr;
        const nz = Math.sin(a) * nr;
        const inv = 1.0 / Math.hypot(nx, ny, nz);
        ringIds.push(
          woodBatch.pushVertex(
            vx,
            vy,
            vz,
            nx * inv,
            ny * inv,
            nz * inv,
            vc,
            s / metaSegs,
            p / 3
          )
        );
      }
      courseRings.push(ringIds);
    }

    for (let p = 0; p < 3; p++) {
      for (let s = 0; s < metaSegs; s++) {
        const sn = (s + 1) % metaSegs;
        woodBatch.pushIndex3(
          courseRings[p][s],
          courseRings[p + 1][s],
          courseRings[p + 1][sn]
        );
        woodBatch.pushIndex3(
          courseRings[p][s],
          courseRings[p + 1][sn],
          courseRings[p][sn]
        );
      }
    }

    // Twisted horizontal straw binding rope (*vinculum*) cinching upper courses
    if (cIdx >= 2 && cIdx <= 4) {
      const ropePts: THREE.Vector3[] = [];
      const ropeRad: number[] = [];
      const rRope = (rLip * 0.45 + rNeck * 0.55) + 0.016;
      const yRope = msY + yBot + (yTop - yBot) * 0.62;
      for (let s = 0; s <= 16; s++) {
        const a = (s / 16) * Math.PI * 2;
        ropePts.push(
          new THREE.Vector3(
            msX + Math.cos(a) * rRope,
            yRope + Math.sin(a * 4.0) * 0.006,
            msZ + Math.sin(a) * rRope
          )
        );
        ropeRad.push(0.013);
      }
      woodBatch.addTube(
        ropePts,
        ropeRad,
        5,
        (_t, _a, out) => out.copy(cMetaHoney).lerp(cStrawTie, 0.65),
        false
      );
    }

    // 5 shaggy loose 3D straw wisps poking organically out from each stepped course lip (30 wisps total!)
    for (let w = 0; w < 5; w++) {
      const wa = (w / 5) * Math.PI * 2 + cIdx * 0.83 + (rng() - 0.5) * 0.36;
      const r0 = rLip * 0.97;
      const wLen = 0.075 + rng() * 0.055;
      const y0 = msY + yBot + 0.032;
      const p0 = new THREE.Vector3(msX + Math.cos(wa) * r0, y0, msZ + Math.sin(wa) * r0);
      const p1 = new THREE.Vector3(
        msX + Math.cos(wa + 0.05) * (r0 + wLen * 0.52),
        y0 - 0.026,
        msZ + Math.sin(wa + 0.05) * (r0 + wLen * 0.52)
      );
      const p2 = new THREE.Vector3(
        msX + Math.cos(wa + 0.1) * (r0 + wLen),
        y0 - 0.068,
        msZ + Math.sin(wa + 0.1) * (r0 + wLen)
      );
      woodBatch.addTube(
        [p0, p1, p2],
        [0.015, 0.010, 0.003],
        5,
        (t, _a, out) => out.copy(cMetaHoney).lerp(cMetaSun, t),
        true
      );
    }
  }

  // Braided straw finial cap (*apex*) + projecting central timber stack-pole (*stipes*)
  woodBatch.addSpheroid(
    msX,
    msY + msHeight + 0.025,
    msZ,
    0.105,
    0.092,
    0.105,
    0,
    (_wx, _wy, _wz, _lx, _ly, _lz, _u, _v, out) => out.copy(cStrawTie)
  );
  woodBatch.addPoleBetween(
    msX,
    msY + msHeight - 0.05,
    msZ,
    msX,
    msY + msHeight + 0.17,
    msZ,
    0.026,
    0.019,
    6,
    cPedamentumBase,
    cPedamentumTop,
    true
  );

  // 4 weathered riven-oak wind-bracing poles leaning against the straw stack flanks
  for (let bp = 0; bp < 4; bp++) {
    const ba = bp * (Math.PI * 0.5) + 0.42;
    const footX = msX + Math.cos(ba) * (msR + 0.14);
    const footZ = msZ + Math.sin(ba) * (msR + 0.14);
    const topX = msX + Math.cos(ba) * (msR * 0.52);
    const topZ = msZ + Math.sin(ba) * (msR * 0.52);
    woodBatch.addPoleBetween(
      footX,
      sampleGladeField(footX, footZ).height - 0.03,
      footZ,
      topX,
      msY + 1.24,
      topZ,
      0.028,
      0.021,
      6,
      cPedamentumBase,
      cPedamentumTop,
      true
    );
  }

  // Resting 3-pronged wooden winnowing fork (*ventilabrum*) & woven winnowing fan basket (*vannus*)
  // Tucked right against the east skirt of the straw stack so they never obstruct the threshing floor!
  const vfFootX = msX + msR + 0.06;
  const vfFootZ = msZ + 0.22;
  const vfTopX = msX + msR * 0.58;
  const vfTopZ = msZ + 0.10;
  const vfBaseY = sampleGladeField(vfFootX, vfFootZ).height;
  const cAshWood = new THREE.Color("#a88962");
  woodBatch.addPoleBetween(
    vfFootX,
    vfBaseY + 0.02,
    vfFootZ,
    vfTopX,
    msY + 1.12,
    vfTopZ,
    0.016,
    0.015,
    6,
    cPedamentumTop,
    cAshWood,
    true
  );
  // 3 carved curved wooden fork tines at the bottom head (resting prongs-down/forward)
  for (let tn = -1; tn <= 1; tn++) {
    const tinePts = [
      new THREE.Vector3(vfFootX, vfBaseY + 0.26, vfFootZ),
      new THREE.Vector3(vfFootX + 0.04 + tn * 0.03, vfBaseY + 0.12, vfFootZ + tn * 0.055),
      new THREE.Vector3(vfFootX + 0.09 + tn * 0.04, vfBaseY + 0.015, vfFootZ + tn * 0.075),
    ];
    woodBatch.addTube(tinePts, [0.012, 0.010, 0.005], 5, (_t, _a, out) => out.copy(cAshWood), true);
  }

  // Shallow scoop-shaped woven willow winnowing fan basket (*vannus*) holding golden *far* grain!
  const vnX = msX + msR + 0.02;
  const vnZ = msZ - 0.34;
  const vnY = sampleGladeField(vnX, vnZ).height;
  woodBatch.addSpheroid(
    vnX,
    vnY + 0.055,
    vnZ,
    0.24,
    0.045,
    0.19,
    0.55,
    (_wx, _wy, _wz, _lx, ly, _lz, _u, _v, out) =>
      out.copy(ly > 0.15 ? cStrawGold : new THREE.Color("#876744")),
    "med"
  );
  // Raised woven rim around three-quarters of the vannus scoop
  const vnRimPts: THREE.Vector3[] = [];
  const vnRimRad: number[] = [];
  for (let s = 0; s <= 10; s++) {
    const a = -1.9 + (s / 10) * 3.8 + 0.55;
    vnRimPts.push(
      new THREE.Vector3(
        vnX + Math.cos(a) * 0.235,
        vnY + 0.085,
        vnZ + Math.sin(a) * 0.185
      )
    );
    vnRimRad.push(0.018);
  }
  woodBatch.addTube(vnRimPts, vnRimRad, 5, (_t, _a, out) => out.copy(cAshWood), true);

  // ==========================================================================
  // ZONE 4: PISCINA WATERFOWL POND, GALLINARIUM HEN-ARK, FENCES & LIVESTOCK PROPS
  // ==========================================================================
  const pondCx = WATERFOWL_POND.cx;
  const pondCz = WATERFOWL_POND.cz;
  const waterY = getPondWaterSurfaceY();

  // 4A. Sunken Piscina Pond Concave Teal-Silt Basin + Clustered Flat Mossy Limestone Slabs & River Cobbles
  const cPondDeepSilt = new THREE.Color("#1b2e2c");
  const cPondMidPebble = new THREE.Color("#2e453e");
  const cPondBankEarth = new THREE.Color("#484c38");
  const pondRings = 14;
  const pondSegs = 40;
  const pondBasinGrid: number[][] = [];

  // Precompute warped radius solver for angle theta matching samplePondEllipticalDist
  const pondRadiusAtAngle = (theta: number, targetNormDist: number): [number, number] => {
    const warp =
      Math.sin(theta * 2.0 + 0.6) * 0.08 + Math.cos(theta * 3.0 - 0.4) * 0.05;
    const scale = targetNormDist * (1.0 + warp);
    return [
      pondCx + Math.cos(theta) * WATERFOWL_POND.rx * scale,
      pondCz + Math.sin(theta) * WATERFOWL_POND.rz * scale,
    ];
  };

  for (let ir = 0; ir <= pondRings; ir++) {
    const eDist = (ir / pondRings) * 1.20;
    const ringIds: number[] = [];
    for (let is = 0; is < pondSegs; is++) {
      const theta = (is / pondSegs) * Math.PI * 2;
      const [px, pz] = pondRadiusAtAngle(theta, eDist);
      const outerGround = sampleGladeField(px, pz).height;

      let py = waterY;
      if (eDist <= 1.0) {
        const bowl = 1.0 - eDist * eDist;
        py = waterY - WATERFOWL_POND.depth * bowl + fbm2D(px * 4.5, pz * 4.5, 2) * 0.012;
      } else {
        const bankT = clamp01((eDist - 1.0) / 0.20);
        const rimHump = Math.sin(bankT * Math.PI) * 0.048;
        py =
          waterY * (1.0 - bankT) +
          (outerGround - 0.018) * bankT +
          rimHump;
      }

      const vc = cPondDeepSilt
        .clone()
        .lerp(cPondMidPebble, smoothstepLocal(0.25, 0.92, eDist))
        .lerp(cPondBankEarth, smoothstepLocal(0.95, 1.18, eDist));

      ringIds.push(
        soilBatch.pushVertex(
          px,
          py,
          pz,
          0,
          1,
          0,
          vc,
          0.5 + Math.cos(theta) * eDist * 0.4,
          0.5 + Math.sin(theta) * eDist * 0.4
        )
      );
    }
    pondBasinGrid.push(ringIds);
  }
  for (let ir = 0; ir < pondRings; ir++) {
    for (let is = 0; is < pondSegs; is++) {
      const sn = (is + 1) % pondSegs;
      const a = pondBasinGrid[ir][is];
      const b = pondBasinGrid[ir][sn];
      const c = pondBasinGrid[ir + 1][sn];
      const d = pondBasinGrid[ir + 1][is];
      soilBatch.pushIndex3(a, b, c);
      soilBatch.pushIndex3(a, c, d);
    }
  }

  // Natural Clustered Multi-Scale Flat Mossy Limestone Slabs, Tucked River Cobbles & 3D Moss Cushions
  // Covering ~65% of the shoreline in 5 organic groups so grassy/reedy turf kisses the water in the open gaps!
  const cLimestoneLight = new THREE.Color("#bcb3a2");
  const cLimestoneMid = new THREE.Color("#989082");
  const cLimestoneWet = new THREE.Color("#4a554a");
  const cBryophyteMoss = new THREE.Color("#4d7029");
  const cMossCrown = new THREE.Color("#84ab38");
  const cShoreTurfBase = new THREE.Color("#3e6429");
  const cShoreTurfTip = new THREE.Color("#739c3e");

  const rampAngle = Math.atan2(
    (WATERFOWL_POND.rampZ - pondCz) / WATERFOWL_POND.rz,
    (WATERFOWL_POND.rampX - pondCx) / WATERFOWL_POND.rx
  );

  // 5 organic rock-and-moss shoreline clusters (~4.08 rad / 6.283 rad = 65% coverage; 35% open grassy gaps + duck ramp!)
  const bankClusters: { startA: number; endA: number; slabs: number }[] = [
    { startA: -0.46, endA: 0.42, slabs: 4 },  // ESE sunny limestone shelf
    { startA: 1.06, endA: 1.92, slabs: 4 },   // NNE mossy slab outcrop (clear of duck ramp at ~0.76 rad!)
    { startA: 2.34, endA: 3.18, slabs: 4 },   // NW cattail-shaded limestone pocket
    { startA: 3.62, endA: 4.44, slabs: 3 },   // SW flat stepping slabs & river cobbles
    { startA: 4.84, endA: 5.50, slabs: 3 },   // SSE tucked river cobbles & moss cushions
  ];

  for (let clIdx = 0; clIdx < bankClusters.length; clIdx++) {
    const cl = bankClusters[clIdx];
    const spanA = cl.endA - cl.startA;

    // 1. Multi-scale flat polygonal mossy Campanian limestone slabs
    for (let s = 0; s < cl.slabs; s++) {
      const f = (s + 0.5 + (rng() - 0.5) * 0.28) / cl.slabs;
      const theta = cl.startA + f * spanA;
      const isAnchorSlab = s === 1 || (cl.slabs === 3 && s === 1);
      const eNorm = (isAnchorSlab ? 1.01 : 1.04) + rng() * 0.08;
      const [sx, sz] = pondRadiusAtAngle(theta, eNorm);
      const bankGround = Math.max(waterY - 0.005, sampleGladeField(sx, sz).height - 0.01);

      const tangW = (isAnchorSlab ? 0.23 : 0.15) + rng() * 0.075;
      const radD = (isAnchorSlab ? 0.16 : 0.12) + rng() * 0.055;
      const slabH = (isAnchorSlab ? 0.068 : 0.048) + rng() * 0.032;
      const radialYaw = Math.atan2(sx - pondCx, sz - pondCz);

      addFlatLimestoneSlab(
        stoneBatch,
        sx,
        bankGround,
        sz,
        tangW,
        radD,
        slabH,
        radialYaw + (rng() - 0.5) * 0.28,
        -0.055 + (rng() - 0.5) * 0.03,
        waterY,
        0.55 + rng() * 0.45,
        clIdx * 7.3 + s * 2.1
      );
    }

    // 2. Tucked multi-scale flat river cobbles tapering the cluster ends & slab joints
    const cobbleCount = 6;
    for (let cb = 0; cb < cobbleCount; cb++) {
      const fc = (cb + rng() * 0.85) / cobbleCount;
      const theta = cl.startA - 0.05 + fc * (spanA + 0.10);
      let dRamp = Math.abs(theta - rampAngle);
      if (dRamp > Math.PI) dRamp = Math.PI * 2 - dRamp;
      if (dRamp < 0.25) continue;

      const eNorm = 0.99 + rng() * 0.15;
      const [cxC, czC] = pondRadiusAtAngle(theta, eNorm);
      const gyC = Math.max(waterY - 0.01, sampleGladeField(cxC, czC).height);
      const rxC = 0.065 + rng() * 0.058;
      const ryC = 0.028 + rng() * 0.024;
      const rzC = 0.052 + rng() * 0.048;

      stoneBatch.addSpheroid(
        cxC,
        gyC + ryC * 0.45,
        czC,
        rxC,
        ryC,
        rzC,
        theta + rng() * Math.PI,
        (_wx, wy, _wz, _lx, ly, _lz, _u, _v, out) => {
          const wetT = smoothstepLocal(waterY + 0.04, waterY - 0.015, wy);
          out.copy(cLimestoneMid).lerp(cLimestoneLight, clamp01(ly * 0.55 + 0.45));
          out.lerp(cLimestoneWet, wetT * 0.78);
        }
      );
    }

    // 3. Plump 3D green bryophyte moss cushions nestled into damp limestone crevices!
    const mossCount = 4;
    for (let mc = 0; mc < mossCount; mc++) {
      const fm = (mc + 0.25 + rng() * 0.5) / mossCount;
      const theta = cl.startA + 0.04 + fm * (spanA - 0.08);
      const eNorm = 1.05 + rng() * 0.10;
      const [mx, mz] = pondRadiusAtAngle(theta, eNorm);
      const my = Math.max(waterY + 0.018, sampleGladeField(mx, mz).height + 0.022);
      for (let pf = 0; pf < 2; pf++) {
        const offA = theta + pf * 1.4;
        const pRad = pf === 0 ? 1.0 : 0.65;
        stoneBatch.addSpheroid(
          mx + (pf === 0 ? 0 : Math.cos(offA) * 0.055),
          my + (pf === 0 ? 0.012 : 0.004),
          mz + (pf === 0 ? 0 : Math.sin(offA) * 0.055),
          (0.095 + rng() * 0.035) * pRad,
          (0.046 + rng() * 0.016) * pRad,
          (0.082 + rng() * 0.028) * pRad,
          offA,
          (_wx, _wy, _wz, _lx, ly, _lz, _u, _v, out) => {
            const ct = clamp01(ly * 0.55 + 0.5);
            out.copy(cBryophyteMoss).lerp(cMossCrown, smoothstepLocal(0.35, 0.95, ct));
          },
          "med"
        );
      }
    }
  }

  // Open Grassy/Reedy Turf Gaps (~35% of shoreline) where lush meadow turf kisses the water!
  const turfGapArcs: [number, number][] = [
    [1.94, 2.30],
    [3.20, 3.58],
    [4.46, 4.80],
    [5.52, 5.80],
  ];
  for (const [gA0, gA1] of turfGapArcs) {
    for (let gt = 0; gt < 5; gt++) {
      const ga = gA0 + ((gt + 0.5) / 5) * (gA1 - gA0) + (rng() - 0.5) * 0.04;
      const [tx, tz] = pondRadiusAtAngle(ga, 0.99 + rng() * 0.07);
      const ty = Math.max(waterY + 0.002, sampleGladeField(tx, tz).height - 0.006);
      for (let bl = 0; bl < 5; bl++) {
        const ba = (bl / 5) * Math.PI * 2 + gt * 0.7;
        addArchingLeafBlade(
          cropBatch,
          tx,
          ty,
          tz,
          ba,
          0.95 + rng() * 0.3,
          0.45,
          0.16 + rng() * 0.08,
          0.015,
          0.003,
          0.002,
          cShoreTurfBase,
          cShoreTurfTip,
          cShoreTurfTip,
          3
        );
      }
    }
  }

  // Cleated weathered wood duck-ramp at exact (rampX, rampZ) sloping gently into the pond!
  const rmpX = WATERFOWL_POND.rampX;
  const rmpZ = WATERFOWL_POND.rampZ;
  const rmpToCenterX = pondCx - rmpX;
  const rmpToCenterZ = pondCz - rmpZ;
  const rmpDist = Math.hypot(rmpToCenterX, rmpToCenterZ);
  const rmpDirX = rmpToCenterX / rmpDist;
  const rmpDirZ = rmpToCenterZ / rmpDist;
  const rmpYaw = Math.atan2(rmpDirX, rmpDirZ);

  const bankStartX = rmpX - rmpDirX * 0.22;
  const bankStartZ = rmpZ - rmpDirZ * 0.22;
  const waterEndX = rmpX + rmpDirX * 0.56;
  const waterEndZ = rmpZ + rmpDirZ * 0.56;
  const bankY = sampleGladeField(bankStartX, bankStartZ).height + 0.03;
  const tipY = waterY - 0.045;
  const rampLen = Math.hypot(waterEndX - bankStartX, waterEndZ - bankStartZ);
  const rampPitch = -Math.atan2(tipY - bankY, rampLen);
  const cDuckWoodA = new THREE.Color("#826a50");
  const cDuckWoodWet = new THREE.Color("#4f4030");

  // 3 weathered longitudinal planks + 6 transverse anti-slip wooden duck cleats!
  for (let pl = -1; pl <= 1; pl++) {
    const sideOff = pl * 0.115;
    const perpX = -rmpDirZ * sideOff;
    const perpZ = rmpDirX * sideOff;
    woodBatch.addOrientedBox(
      (bankStartX + waterEndX) * 0.5 + perpX,
      (bankY + tipY) * 0.5,
      (bankStartZ + waterEndZ) * 0.5 + perpZ,
      0.102,
      0.024,
      rampLen,
      rmpYaw,
      rampPitch,
      0,
      cDuckWoodWet,
      cDuckWoodA
    );
  }
  for (let cl = 0; cl < 6; cl++) {
    const ct = (cl + 0.5) / 6;
    const clx = bankStartX + (waterEndX - bankStartX) * ct;
    const clz = bankStartZ + (waterEndZ - bankStartZ) * ct;
    const cly = bankY + (tipY - bankY) * ct + 0.018;
    woodBatch.addOrientedBox(
      clx,
      cly,
      clz,
      0.34,
      0.018,
      0.024,
      rmpYaw,
      rampPitch,
      0,
      cDuckWoodWet,
      cDuckWoodA
    );
  }

  // Marginal Pond Flora: *Typha* cattail reeds, yellow flag *Iris pseudacorus*, & 14 floating lily pads!
  const cReedBase = new THREE.Color("#3b5e34");
  const cReedTip = new THREE.Color("#6b9146");
  const cTyphaVelvet = new THREE.Color("#4a2d1b");
  const cIrisYellow = new THREE.Color("#f0d035");
  const cLilyPadA = new THREE.Color("#4a7c3f");
  const cLilyPadB = new THREE.Color("#65964b");
  const cLilyRim = new THREE.Color("#7f5b48");
  const cLilyBlossom = new THREE.Color("#fae8ec");
  const cLilyGold = new THREE.Color("#f2c43d");

  const cattailClumpAngles = [2.35, 2.72, 3.12, -2.55, -1.92];
  for (let cc = 0; cc < cattailClumpAngles.length; cc++) {
    const baseAng = cattailClumpAngles[cc];
    const [clx, clz] = pondRadiusAtAngle(baseAng, 0.90 + (cc % 2) * 0.05);

    // 7 sword-shaped reed blades + 3 velvety dark-brown Typha seed spikes per clump
    for (let b = 0; b < 7; b++) {
      const bx = clx + (rng() - 0.5) * 0.18;
      const bz = clz + (rng() - 0.5) * 0.18;
      const bladeH = 0.58 + rng() * 0.28;
      addArchingLeafBlade(
        cropBatch,
        bx,
        waterY - 0.04,
        bz,
        rng() * Math.PI * 2,
        1.36,
        0.26,
        bladeH,
        0.018,
        0.004,
        0.003,
        cReedBase,
        cReedTip,
        cReedTip,
        4
      );
    }
    for (let sp = 0; sp < 3; sp++) {
      const sx = clx + (rng() - 0.5) * 0.14;
      const sz = clz + (rng() - 0.5) * 0.14;
      const sh = 0.68 + rng() * 0.20;
      const leanX = (rng() - 0.5) * 0.06;
      const leanZ = (rng() - 0.5) * 0.06;
      cropBatch.addPoleBetween(
        sx,
        waterY - 0.05,
        sz,
        sx + leanX,
        waterY + sh + 0.08,
        sz + leanZ,
        0.006,
        0.003,
        5,
        cReedBase,
        cReedTip,
        true
      );
      // Velvety dark-chocolate cylindrical Typha spadix!
      cropBatch.addPoleBetween(
        sx + leanX * 0.72,
        waterY + sh * 0.72,
        sz + leanZ * 0.72,
        sx + leanX * 0.94,
        waterY + sh * 0.95,
        sz + leanZ * 0.94,
        0.016,
        0.015,
        7,
        cTyphaVelvet,
        cTyphaVelvet,
        true
      );
    }
  }

  // 3 clumps of yellow flag *Iris pseudacorus* on the sunny bank
  const irisClumpAngles = [1.45, -1.15, -2.95];
  for (let ic = 0; ic < irisClumpAngles.length; ic++) {
    const [ix, iz] = pondRadiusAtAngle(irisClumpAngles[ic], 0.94);
    for (let b = 0; b < 6; b++) {
      addArchingLeafBlade(
        cropBatch,
        ix + (rng() - 0.5) * 0.12,
        waterY - 0.02,
        iz + (rng() - 0.5) * 0.12,
        rng() * Math.PI * 2,
        1.25,
        0.34,
        0.44 + rng() * 0.12,
        0.022,
        0.005,
        0.002,
        cReedBase,
        cReedTip,
        cReedTip,
        3
      );
    }
    for (let fl = 0; fl < 3; fl++) {
      const fx = ix + (rng() - 0.5) * 0.11;
      const fz = iz + (rng() - 0.5) * 0.11;
      const fh = 0.42 + rng() * 0.10;
      cropBatch.addPoleBetween(ix, waterY, iz, fx, waterY + fh, fz, 0.006, 0.004, 4, cReedBase, cReedTip, false);
      // 3 drooping golden Iris falls petals
      for (let pt = 0; pt < 3; pt++) {
        const pa = (pt / 3) * Math.PI * 2 + fl;
        addArchingLeafBlade(
          cropBatch,
          fx,
          waterY + fh,
          fz,
          pa,
          0.35,
          0.85,
          0.048,
          0.018,
          0.003,
          0.0,
          cIrisYellow,
          cIrisYellow,
          new THREE.Color("#c99318"),
          2
        );
      }
    }
  }

  // 14 notched 3D floating waterlily pads + 3 pale-blush/cream waterlily blossoms!
  let lilyCount = 0;
  let lilyTries = 0;
  const lilySpots: [number, number][] = [];
  while (lilyCount < 14 && lilyTries < 200) {
    lilyTries++;
    const la = rng() * Math.PI * 2;
    // Keep clear of the duck-ramp entry lane and central open swimming fairway
    let dRamp = Math.abs(la - rampAngle);
    if (dRamp > Math.PI) dRamp = Math.PI * 2 - dRamp;
    if (dRamp < 0.55) continue;

    const lr = 0.46 + rng() * 0.36;
    const [lx, lz] = pondRadiusAtAngle(la, lr);
    let tooClose = false;
    for (const [ox, oz] of lilySpots) {
      if (Math.hypot(lx - ox, lz - oz) < 0.24) {
        tooClose = true;
        break;
      }
    }
    if (tooClose) continue;
    lilySpots.push([lx, lz]);

    const padR = 0.085 + rng() * 0.042;
    const notchYaw = rng() * Math.PI * 2;
    const padY = waterY + 0.004 + (lilyCount % 3) * 0.001;
    const padCol = lilyCount % 2 === 0 ? cLilyPadA : cLilyPadB;

    // 9-wedge cordate notched 3D lily pad with subtly upturned reddish-bronze rim
    const wedges = 9;
    const centerV = cropBatch.pushVertex(lx, padY + 0.002, lz, 0, 1, 0, padCol, 0.5, 0.5);
    const rimIds: number[] = [];
    for (let w = 0; w <= wedges; w++) {
      // Leave a crisp V-notch (~34 deg)
      const wa = notchYaw + 0.30 + (w / wedges) * (Math.PI * 2 - 0.60);
      const wx = lx + Math.cos(wa) * padR;
      const wz = lz + Math.sin(wa) * padR;
      rimIds.push(
        cropBatch.pushVertex(
          wx,
          padY + 0.007,
          wz,
          0,
          1,
          0,
          padCol.clone().lerp(cLilyRim, 0.28),
          0.5 + Math.cos(wa) * 0.5,
          0.5 + Math.sin(wa) * 0.5
        )
      );
    }
    for (let w = 0; w < wedges; w++) {
      cropBatch.pushIndex3(centerV, rimIds[w + 1], rimIds[w]);
    }

    // 3 multi-petal pale-pink/cream Nymphaea waterlily blossoms!
    if (lilyCount < 3) {
      const blX = lx + Math.cos(notchYaw + Math.PI) * 0.02;
      const blZ = lz + Math.sin(notchYaw + Math.PI) * 0.02;
      for (let ring = 0; ring < 2; ring++) {
        const petals = ring === 0 ? 7 : 5;
        for (let p = 0; p < petals; p++) {
          const pa = (p / petals) * Math.PI * 2 + ring * 0.45;
          addArchingLeafBlade(
            cropBatch,
            blX,
            padY + 0.008,
            blZ,
            pa,
            ring === 0 ? 0.48 : 0.92,
            -0.15,
            ring === 0 ? 0.044 : 0.034,
            0.015,
            0.003,
            0.0,
            cLilyBlossom,
            new THREE.Color("#ffffff"),
            cLilyBlossom,
            2
          );
        }
      }
      cropBatch.addSpheroid(
        blX,
        padY + 0.022,
        blZ,
        0.013,
        0.011,
        0.013,
        0,
        (_wx, _wy, _wz, _lx, _ly, _lz, _u, _v, out) => out.copy(cLilyGold)
      );
    }

    lilyCount++;
  }

  // 4B. GALLINARIUM THATCHED HEN-ARK (HEN_ARK_BOX)
  const haX = HEN_ARK_BOX.cx;
  const haZ = HEN_ARK_BOX.cz;
  const haYaw = HEN_ARK_BOX.yaw;
  const haY = sampleGladeField(haX, haZ).height;
  const cosHa = Math.cos(haYaw);
  const sinHa = Math.sin(haYaw);
  const haWorld = (lx: number, lz: number): [number, number] => [
    haX + lx * cosHa + lz * sinHa,
    haZ - lx * sinHa + lz * cosHa,
  ];

  const cCoopTimberDark = new THREE.Color("#4a3524");
  const cCoopTimberLight = new THREE.Color("#7d5e41");
  const cCoopInteriorDark = new THREE.Color("#1a120d");
  const cTerracotta = new THREE.Color("#b55c3c");
  const cEggCream = new THREE.Color("#f5ead6");
  const cEggSpeckled = new THREE.Color("#dfcab0");

  // Raised timber skids & plank floor platform (0.78m wide x 0.92m long)
  woodBatch.addOrientedBox(haX, haY + 0.055, haZ, 0.76, 0.12, 0.90, haYaw, 0, 0, cCoopTimberDark, cCoopTimberLight);

  // Front & back A-frame triangular plank gable walls
  for (const gzSide of [-0.42, 0.42]) {
    const [gx0, gz0] = haWorld(-0.36, gzSide);
    const [gx1, gz1] = haWorld(0.36, gzSide);
    const [gxTop, gzTop] = haWorld(0.0, gzSide);
    const pL = new THREE.Vector3(gx0, haY + 0.11, gz0);
    const pR = new THREE.Vector3(gx1, haY + 0.11, gz1);
    const pApex = new THREE.Vector3(gxTop, haY + 0.76, gzTop);
    if (gzSide > 0) {
      woodBatch.addTri(pL, pR, pApex, cCoopTimberDark, cCoopTimberDark, cCoopTimberLight);
    } else {
      woodBatch.addTri(pR, pL, pApex, cCoopTimberDark, cCoopTimberDark, cCoopTimberLight);
    }
  }

  // Lush 5-tier stepped cozy golden straw-thatch roof + shaggy wisps, spargana ridge & moss cushions!
  addLayeredCozyThatchRoof(woodBatch, stoneBatch, {
    cx: haX,
    baseY: haY,
    cz: haZ,
    ridgeYaw: haYaw,
    ridgeLen: 1.08,
    halfSpan: 0.47,
    eaveRelY: 0.10,
    apexRelY: 0.77,
    tierCount: 5,
    eaveRollThick: 0.112,
    sagAmp: 0.018,
    wispCount: 32,
    mossCount: 4,
    rng,
  });

  // Arched dark pop-hole doorway on front (+Z local) gable + cleated pecking ramp!
  const [doorX, doorZ] = haWorld(0, 0.432);
  woodBatch.addOrientedBox(doorX, haY + 0.24, doorZ, 0.21, 0.25, 0.025, haYaw, 0, 0, cCoopInteriorDark, cCoopInteriorDark);
  woodBatch.addOrientedBox(doorX, haY + 0.37, doorZ, 0.26, 0.032, 0.042, haYaw, 0, 0, cCoopTimberDark, cCoopTimberLight);

  const [rampFootX, rampFootZ] = haWorld(0, 0.76);
  const rampFootY = sampleGladeField(rampFootX, rampFootZ).height;
  const coopRampPitch = -Math.atan2(rampFootY - (haY + 0.12), 0.34);
  const [rampMidX, rampMidZ] = haWorld(0, 0.59);
  woodBatch.addOrientedBox(
    rampMidX,
    (haY + 0.12 + rampFootY) * 0.5,
    rampMidZ,
    0.19,
    0.022,
    0.36,
    haYaw,
    coopRampPitch,
    0,
    cCoopTimberDark,
    cCoopTimberLight
  );
  for (let rc = 0; rc < 4; rc++) {
    const rt = (rc + 0.5) / 4;
    const [cxR, czR] = haWorld(0, 0.44 + rt * 0.30);
    const cyR = haY + 0.12 + (rampFootY - (haY + 0.12)) * rt + 0.016;
    woodBatch.addOrientedBox(cxR, cyR, czR, 0.18, 0.015, 0.018, haYaw, coopRampPitch, 0, cCoopTimberDark, cAshWood);
  }

  // Exterior wicker nest basket tucked beside the hen-ark with 3 cream/speckled eggs peeking out!
  const [nestX, nestZ] = haWorld(0.42, 0.18);
  const nestY = sampleGladeField(nestX, nestZ).height;
  woodBatch.addSpheroid(
    nestX,
    nestY + 0.055,
    nestZ,
    0.135,
    0.068,
    0.115,
    haYaw,
    (_wx, _wy, _wz, _lx, ly, _lz, _u, _v, out) =>
      out.copy(ly > 0.25 ? cStrawTie : new THREE.Color("#7c5b3b")),
    "med"
  );
  const eggOffsets: [number, number, THREE.Color][] = [
    [-0.032, -0.015, cEggCream],
    [0.028, -0.010, cEggSpeckled],
    [0.0, 0.028, cEggCream],
  ];
  for (const [ex, ez, ec] of eggOffsets) {
    stoneBatch.addSpheroid(
      nestX + ex,
      nestY + 0.105,
      nestZ + ez,
      0.021,
      0.027,
      0.021,
      ex * 12,
      (_wx, _wy, _wz, _lx, _ly, _lz, _u, _v, out) => out.copy(ec)
    );
  }

  // Terracotta poultry water saucer + scattered golden feed grain outside hen-ark
  const [saucerX, saucerZ] = haWorld(-0.34, 0.62);
  const saucerY = sampleGladeField(saucerX, saucerZ).height;
  stoneBatch.addPoleBetween(
    saucerX,
    saucerY,
    saucerZ,
    saucerX,
    saucerY + 0.048,
    saucerZ,
    0.105,
    0.125,
    12,
    cTerracotta.clone().multiplyScalar(0.8),
    cTerracotta,
    false
  );
  for (let gf = 0; gf < 10; gf++) {
    const [gfx, gfz] = haWorld((rng() - 0.5) * 0.45, 0.68 + rng() * 0.35);
    soilBatch.addSpheroid(
      gfx,
      sampleGladeField(gfx, gfz).height + 0.006,
      gfz,
      0.038,
      0.005,
      0.032,
      gf,
      (_wx, _wy, _wz, _lx, _ly, _lz, _u, _v, out) => out.copy(cStrawTie)
    );
  }

  // 4C. ALL 14 FARM_FENCE_SEGMENTS BUILT IN TRUE 3D!
  // Indices 2..6 are the Cancelli horse/cattle paddock (split-chestnut post-and-rail);
  // Indices 0..1 (Seges), 7..8 (Ovile sheepfold), 9..13 (Hara pig pen) are woven hazel-wattle hurdles!
  for (let fIdx = 0; fIdx < FARM_FENCE_SEGMENTS.length; fIdx++) {
    const seg = FARM_FENCE_SEGMENTS[fIdx];
    const isPaddockCancelli =
      seg.ax >= 5.5 && seg.bx >= 5.5 && seg.az <= -3.95 && seg.bz <= -3.95;

    if (isPaddockCancelli) {
      const startAtGate =
        Math.abs(seg.ax - PADDOCK_GATE.x) < 0.05 &&
        (Math.abs(seg.az - PADDOCK_GATE.minZ) < 0.05 ||
          Math.abs(seg.az - PADDOCK_GATE.maxZ) < 0.05);
      const endAtGate =
        Math.abs(seg.bx - PADDOCK_GATE.x) < 0.05 &&
        (Math.abs(seg.bz - PADDOCK_GATE.minZ) < 0.05 ||
          Math.abs(seg.bz - PADDOCK_GATE.maxZ) < 0.05);

      buildPostAndRailSegment(
        woodBatch,
        seg.ax,
        seg.az,
        seg.bx,
        seg.bz,
        rng,
        startAtGate,
        endAtGate
      );
    } else {
      // Seges low wattle saepes (0.58m), Ovile windbreak hurdle (0.78m), Hara pig pen hurdle (0.68m)
      const isSeges = seg.ax < -4.0;
      const isOvile = seg.az < -13.0 && seg.ax > 0.0;
      const hFence = isSeges ? 0.56 : isOvile ? 0.78 : 0.68;
      buildWattleHurdleSegment(
        woodBatch,
        seg.ax,
        seg.az,
        seg.bx,
        seg.bz,
        hFence,
        0.24,
        5,
        0.013,
        rng
      );
    }
  }

  // 4D. PADDOCK PROPS: Covered Hay Manger (*Praesepe*) & Hollowed Oak Water Trough (*Alveus*)
  const mgX = PADDOCK_MANGER_BOX.cx;
  const mgZ = PADDOCK_MANGER_BOX.cz;
  const mgY = sampleGladeField(mgX, mgZ).height;
  const mgW = PADDOCK_MANGER_BOX.maxX - PADDOCK_MANGER_BOX.minX;
  const mgD = PADDOCK_MANGER_BOX.maxZ - PADDOCK_MANGER_BOX.minZ;

  // Lower plank feed crib + 4 sturdy corner timber roof posts
  woodBatch.addOrientedBox(mgX, mgY + 0.32, mgZ, mgW * 0.88, 0.36, mgD * 0.72, 0, 0, 0, cCoopTimberDark, cCoopTimberLight);
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const px = mgX + sx * (mgW * 0.44);
      const pz = mgZ + sz * (mgD * 0.38);
      const py = sampleGladeField(px, pz).height;
      woodBatch.addOrientedBox(px, py + 0.76, pz, 0.10, 1.58, 0.10, 0, 0, 0, cCoopTimberDark, cCoopTimberLight);
    }
  }

  // V-slatted wooden hay feed rack brimming with sculpted golden meadow hay!
  for (let sl = 0; sl < 9; sl++) {
    const slx = mgX - mgW * 0.38 + (sl / 8) * (mgW * 0.76);
    for (const side of [-1, 1]) {
      woodBatch.addPoleBetween(
        slx,
        mgY + 0.48,
        mgZ + side * 0.08,
        slx,
        mgY + 1.04,
        mgZ + side * 0.28,
        0.016,
        0.016,
        5,
        cCoopTimberDark,
        cAshWood,
        false
      );
    }
  }
  for (let hy = 0; hy < 14; hy++) {
    const hx = mgX + (hy / 13 - 0.5) * (mgW * 0.72);
    const hz = mgZ + (rng() - 0.5) * 0.18;
    woodBatch.addSpheroid(
      hx,
      mgY + 0.78 + (hy % 3) * 0.08,
      hz,
      0.20,
      0.16,
      0.19,
      hy,
      (_wx, _wy, _wz, _lx, ly, _lz, _u, _v, out) =>
        out.copy(cStrawDeep).lerp(cStrawGold, clamp01(ly * 0.5 + 0.55))
    );
  }

  // Carpentered timber wall-plates & gable trusses + 5-tier stepped cozy straw-thatch roof over Praesepe manger!
  for (const szSide of [-1, 1]) {
    woodBatch.addOrientedBox(
      mgX,
      mgY + 1.48,
      mgZ + szSide * (mgD * 0.38),
      mgW * 0.96,
      0.075,
      0.085,
      0,
      0,
      0,
      cCoopTimberDark,
      cCoopTimberLight
    );
  }
  for (const sxEnd of [-1, 1]) {
    const gxEnd = mgX + sxEnd * (mgW * 0.44);
    woodBatch.addOrientedBox(
      gxEnd,
      mgY + 1.48,
      mgZ,
      0.085,
      0.075,
      mgD * 0.86,
      0,
      0,
      0,
      cCoopTimberDark,
      cCoopTimberLight
    );
    const pGL = new THREE.Vector3(gxEnd, mgY + 1.50, mgZ - mgD * 0.42);
    const pGR = new THREE.Vector3(gxEnd, mgY + 1.50, mgZ + mgD * 0.42);
    const pGApex = new THREE.Vector3(gxEnd, mgY + 1.78, mgZ);
    if (sxEnd > 0) {
      woodBatch.addTri(pGR, pGL, pGApex, cCoopTimberDark, cCoopTimberDark, cCoopTimberLight);
    } else {
      woodBatch.addTri(pGL, pGR, pGApex, cCoopTimberDark, cCoopTimberDark, cCoopTimberLight);
    }
  }

  addLayeredCozyThatchRoof(woodBatch, stoneBatch, {
    cx: mgX,
    baseY: mgY,
    cz: mgZ,
    ridgeYaw: Math.PI * 0.5,
    ridgeLen: mgW + 0.24,
    halfSpan: 0.58,
    eaveRelY: 1.44,
    apexRelY: 1.79,
    tierCount: 5,
    eaveRollThick: 0.118,
    sagAmp: 0.024,
    wispCount: 36,
    mossCount: 4,
    rng,
  });

  // Pink-white Roman mineral rock-salt block inside manger crib!
  stoneBatch.addOrientedBox(
    mgX + mgW * 0.34,
    mgY + 0.54,
    mgZ + 0.16,
    0.15,
    0.13,
    0.14,
    0.25,
    0,
    0,
    new THREE.Color("#cfa49b"),
    new THREE.Color("#f0dad4")
  );

  // Hollowed oak-log water trough (*alveus*) at PADDOCK_TROUGH_BOX
  const trX = PADDOCK_TROUGH_BOX.cx;
  const trZ = PADDOCK_TROUGH_BOX.cz;
  const trY = sampleGladeField(trX, trZ).height;
  const trW = PADDOCK_TROUGH_BOX.maxX - PADDOCK_TROUGH_BOX.minX;
  const trD = PADDOCK_TROUGH_BOX.maxZ - PADDOCK_TROUGH_BOX.minZ;

  // Cross-timber chocks + hollowed oak trough walls & floor
  for (const chOff of [-0.36, 0.36]) {
    woodBatch.addOrientedBox(trX + chOff, trY + 0.05, trZ, 0.11, 0.11, trD * 0.92, 0, 0, 0, cCoopTimberDark, cCoopTimberLight);
  }
  woodBatch.addOrientedBox(trX, trY + 0.14, trZ, trW * 0.94, 0.08, trD * 0.78, 0, 0, 0, cCoopTimberDark, cCoopTimberDark);
  woodBatch.addOrientedBox(trX, trY + 0.25, trZ - trD * 0.34, trW * 0.94, 0.22, 0.075, 0, 0, 0, cCoopTimberDark, cCoopTimberLight);
  woodBatch.addOrientedBox(trX, trY + 0.25, trZ + trD * 0.34, trW * 0.94, 0.22, 0.075, 0, 0, 0, cCoopTimberDark, cCoopTimberLight);
  woodBatch.addOrientedBox(trX - trW * 0.43, trY + 0.25, trZ, 0.085, 0.22, trD * 0.78, 0, 0, 0, cCoopTimberDark, cCoopTimberLight);
  woodBatch.addOrientedBox(trX + trW * 0.43, trY + 0.25, trZ, 0.085, 0.22, trD * 0.78, 0, 0, 0, cCoopTimberDark, cCoopTimberLight);

  // 4E. SHEEP MILKING STOOL & STAVE BUCKET (*Mulctra*) + 3 EXACT GOAT_ROCK_LEDGES!
  const stX = SHEEP_MILKING_SPOT.stoolX;
  const stZ = SHEEP_MILKING_SPOT.stoolZ;
  const stY = sampleGladeField(stX, stZ).height;

  // Thick round turned ash seat + 3 splayed mortised wooden legs
  woodBatch.addPoleBetween(stX, stY + 0.24, stZ, stX, stY + 0.285, stZ, 0.145, 0.140, 12, cCoopTimberLight, cAshWood, true);
  for (let lg = 0; lg < 3; lg++) {
    const la = (lg / 3) * Math.PI * 2 + 0.35;
    woodBatch.addPoleBetween(
      stX + Math.cos(la) * 0.135,
      stY - 0.02,
      stZ + Math.sin(la) * 0.135,
      stX + Math.cos(la) * 0.075,
      stY + 0.25,
      stZ + Math.sin(la) * 0.075,
      0.018,
      0.022,
      6,
      cCoopTimberDark,
      cAshWood,
      false
    );
  }

  // Iron-hooped wooden stave *mulctra* milk pail with frothy creamy sheep's milk!
  const plX = SHEEP_MILKING_SPOT.pailX;
  const plZ = SHEEP_MILKING_SPOT.pailZ;
  const plY = sampleGladeField(plX, plZ).height;
  const cIronHoop = new THREE.Color("#3b3a3e");
  const cSheepMilk = new THREE.Color("#f9f5ea");

  woodBatch.addPoleBetween(plX, plY, plZ, plX, plY + 0.23, plZ, 0.095, 0.118, 12, cCoopTimberDark, cAshWood, false);
  // Twin forged-iron barrel hoops
  for (const hRel of [0.06, 0.18]) {
    const hoopPts: THREE.Vector3[] = [];
    const hoopRad: number[] = [];
    const hr = 0.098 + (hRel / 0.23) * 0.022;
    for (let s = 0; s <= 12; s++) {
      const a = (s / 12) * Math.PI * 2;
      hoopPts.push(new THREE.Vector3(plX + Math.cos(a) * hr, plY + hRel, plZ + Math.sin(a) * hr));
      hoopRad.push(0.008);
    }
    stoneBatch.addTube(hoopPts, hoopRad, 4, (_t, _a, out) => out.copy(cIronHoop), false);
  }
  // Frothy warm sheep's milk surface inside the mulctra pail + arched rope handle
  stoneBatch.addPoleBetween(plX, plY + 0.19, plZ, plX, plY + 0.205, plZ, 0.104, 0.106, 12, cSheepMilk, cSheepMilk, true);
  for (const earSide of [-1, 1]) {
    woodBatch.addOrientedBox(plX + earSide * 0.112, plY + 0.25, plZ, 0.022, 0.06, 0.036, 0, 0, 0, cCoopTimberDark, cAshWood);
  }

  // 3 Stepped Flat-Topped Mossy Campanian Limestone Boulder Ledges matching GOAT_ROCK_LEDGES exact (x, z, radius, topOffsetY)!
  for (let gIdx = 0; gIdx < GOAT_ROCK_LEDGES.length; gIdx++) {
    const gr = GOAT_ROCK_LEDGES[gIdx];
    const baseTerrainY = sampleGladeField(gr.x, gr.z).height;
    const exactTopY = baseTerrainY + gr.topOffsetY;

    const ledgeSegs = 14;
    const tiers: [number, number, number][] = [
      [-0.12, gr.radius * 1.12, 0.0],
      [gr.topOffsetY * 0.48, gr.radius * 1.03, 0.35],
      [gr.topOffsetY * 0.90, gr.radius * 0.95, 0.80],
      [gr.topOffsetY, gr.radius * 0.86, 1.0],
    ];

    const ringIds: number[][] = [];
    for (let t = 0; t < tiers.length; t++) {
      const [yOff, radBase, tf] = tiers[t];
      const rVerts: number[] = [];
      for (let s = 0; s < ledgeSegs; s++) {
        const a = (s / ledgeSegs) * Math.PI * 2 + gIdx * 0.65;
        // Polygonal limestone bedding facet modulation (gentle on top so goats stand flush!)
        const facet =
          1.0 +
          (Math.sin(a * 3.0 + gIdx * 1.7) * 0.065 +
            Math.cos(a * 5.0 - gIdx) * 0.04) *
            (t === 3 ? 0.45 : 1.0);
        const vx = gr.x + Math.cos(a) * radBase * facet;
        const vz = gr.z + Math.sin(a) * radBase * facet;
        const vy = t === 3 ? exactTopY : baseTerrainY + yOff;

        const nx = t === 3 ? Math.cos(a) * 0.15 : Math.cos(a) * 0.92;
        const ny = t === 3 ? 0.98 : 0.35;
        const nz = t === 3 ? Math.sin(a) * 0.15 : Math.sin(a) * 0.92;
        const inv = 1.0 / Math.hypot(nx, ny, nz);

        const mossRim =
          t === 2 && Math.sin(a * 2.0 + gIdx) > 0.2 ? 0.65 : 0.0;
        const rc = cLimestoneMid
          .clone()
          .lerp(cLimestoneLight, tf * 0.82)
          .lerp(cBryophyteMoss, mossRim);

        rVerts.push(
          stoneBatch.pushVertex(
            vx,
            vy,
            vz,
            nx * inv,
            ny * inv,
            nz * inv,
            rc,
            0.5 + Math.cos(a) * 0.5,
            tf
          )
        );
      }
      ringIds.push(rVerts);
    }

    for (let t = 0; t < tiers.length - 1; t++) {
      for (let s = 0; s < ledgeSegs; s++) {
        const sn = (s + 1) % ledgeSegs;
        stoneBatch.pushIndex3(ringIds[t][s], ringIds[t + 1][s], ringIds[t + 1][sn]);
        stoneBatch.pushIndex3(ringIds[t][s], ringIds[t + 1][sn], ringIds[t][sn]);
      }
    }

    // Perfectly flush flat limestone table top at exactTopY!
    const topCenterId = stoneBatch.pushVertex(
      gr.x,
      exactTopY,
      gr.z,
      0,
      1,
      0,
      cLimestoneLight,
      0.5,
      1.0
    );
    const topRing = ringIds[tiers.length - 1];
    for (let s = 0; s < ledgeSegs; s++) {
      const sn = (s + 1) % ledgeSegs;
      stoneBatch.pushIndex3(topCenterId, topRing[sn], topRing[s]);
    }

    // Lush 3D bryophyte moss cushions tucked into rock base crevices
    for (let mc = 0; mc < 4; mc++) {
      const ma = mc * 1.65 + gIdx;
      const mx = gr.x + Math.cos(ma) * gr.radius * 0.96;
      const mz = gr.z + Math.sin(ma) * gr.radius * 0.96;
      stoneBatch.addSpheroid(
        mx,
        sampleGladeField(mx, mz).height + 0.025,
        mz,
        0.13,
        0.055,
        0.11,
        ma,
        (_wx, _wy, _wz, _lx, _ly, _lz, _u, _v, out) => out.copy(cBryophyteMoss)
      );
    }
  }

  // 4F. HARA SUUM: Glistening Wet-Earth Mud Wallow (PIG_WALLOW), Mash Trough & Fallen Oak Acorns!
  const pwCx = PIG_WALLOW.cx;
  const pwCz = PIG_WALLOW.cz;
  const cMudGloss = new THREE.Color("#291c13");
  const cMudChurned = new THREE.Color("#3c2a1d");
  const cMudEdge = new THREE.Color("#4e3929");

  const mwRings = 9;
  const mwSegs = 28;
  const mwGrid: number[][] = [];
  for (let ir = 0; ir <= mwRings; ir++) {
    const nr = (ir / mwRings) * 1.14;
    const rIds: number[] = [];
    for (let is = 0; is < mwSegs; is++) {
      const a = (is / mwSegs) * Math.PI * 2;
      const wobble =
        1.0 + Math.sin(a * 3.0 + 0.8) * 0.09 + Math.cos(a * 5.0 - 0.5) * 0.05;
      const wx = pwCx + Math.cos(a) * PIG_WALLOW.rx * nr * wobble;
      const wz = pwCz + Math.sin(a) * PIG_WALLOW.rz * nr * wobble;
      const baseH = sampleGladeField(wx, wz).height;

      // Rolled churned mud lip around nr ~ 0.92, glistening damp mire center (+0.013m flush above grass terrain)
      const lip = Math.exp(-Math.pow((nr - 0.90) * 4.5, 2.0)) * 0.028;
      const mire = (1.0 - smoothstepLocal(0.88, 1.14, nr)) * 0.014;
      const hoofChurn =
        nr < 0.85 ? Math.sin(wx * 14.0) * Math.cos(wz * 14.0) * 0.006 : 0.0;
      const wy = baseH - 0.018 * smoothstepLocal(0.95, 1.14, nr) + mire + lip + hoofChurn;

      const mc = cMudGloss
        .clone()
        .lerp(cMudChurned, smoothstepLocal(0.25, 0.88, nr))
        .lerp(cMudEdge, smoothstepLocal(0.85, 1.12, nr));

      rIds.push(
        mudBatch.pushVertex(
          wx,
          wy,
          wz,
          0,
          1,
          0,
          mc,
          0.5 + Math.cos(a) * nr * 0.4,
          0.5 + Math.sin(a) * nr * 0.4
        )
      );
    }
    mwGrid.push(rIds);
  }
  for (let ir = 0; ir < mwRings; ir++) {
    for (let is = 0; is < mwSegs; is++) {
      const sn = (is + 1) % mwSegs;
      mudBatch.pushIndex3(mwGrid[ir][is], mwGrid[ir][sn], mwGrid[ir + 1][sn]);
      mudBatch.pushIndex3(mwGrid[ir][is], mwGrid[ir + 1][sn], mwGrid[ir + 1][is]);
    }
  }

  // Hollowed oak-log pig mash trough at exact (PIG_WALLOW.troughX, PIG_WALLOW.troughZ)
  const ptX = PIG_WALLOW.troughX;
  const ptZ = PIG_WALLOW.troughZ;
  const ptY = sampleGladeField(ptX, ptZ).height;
  const ptYaw = 0.48;
  woodBatch.addOrientedBox(ptX, ptY + 0.075, ptZ, 0.68, 0.14, 0.28, ptYaw, 0, 0, cCoopTimberDark, cCoopTimberLight);
  mudBatch.addOrientedBox(
    ptX,
    ptY + 0.148,
    ptZ,
    0.56,
    0.022,
    0.18,
    ptYaw,
    0,
    0,
    new THREE.Color("#7d623b"),
    new THREE.Color("#9e7f4e")
  );

  // 18 scattered fallen Roman oak acorns (*glandes quercus*) with scaly cupules in the pig pen!
  const cAcornNut = new THREE.Color("#8a582c");
  const cAcornCup = new THREE.Color("#523a24");
  for (let ac = 0; ac < 18; ac++) {
    const ax = 7.1 + rng() * 2.3;
    const az = -3.6 + rng() * 2.0;
    if (
      Math.hypot((ax - pwCx) / PIG_WALLOW.rx, (az - pwCz) / PIG_WALLOW.rz) < 0.85
    ) {
      continue;
    }
    const ay = sampleGladeField(ax, az).height + 0.016;
    const aYaw = rng() * Math.PI * 2;
    woodBatch.addSpheroid(
      ax,
      ay,
      az,
      0.022,
      0.016,
      0.016,
      aYaw,
      (_wx, _wy, _wz, lx, _ly, _lz, _u, _v, out) =>
        out.copy(lx < -0.15 ? cAcornCup : cAcornNut)
    );
  }

  // ==========================================================================
  // COMPILE STATIC BATCH MESHES & TINY GLADE GOUACHE SHADERS
  // ==========================================================================
  const soilGeo = soilBatch.build();
  const mudGeo = mudBatch.build();
  const woodGeo = woodBatch.build();
  const stoneGeo = stoneBatch.build();
  const cropGeo = cropBatch.build();
  disposables.push(soilGeo, mudGeo, woodGeo, stoneGeo, cropGeo);

  // 1. Soil & Ploughed Loam Material
  const soilMat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.96,
    metalness: 0.0,
  });
  soilMat.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace(
        "#include <common>",
        `#include <common>\nvarying vec3 vAgWorldPos;`
      )
      .replace(
        "#include <worldpos_vertex>",
        `#include <worldpos_vertex>\nvAgWorldPos = (modelMatrix * vec4(transformed, 1.0)).xyz;`
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        "#include <common>",
        `#include <common>\nvarying vec3 vAgWorldPos;\n${GLSL_AGRICULTURAL_NOISE}`
      )
      .replace(
        "#include <color_fragment>",
        /* glsl */ `
        #include <color_fragment>
        float crumb = agNoise2(vAgWorldPos.xz * 24.0) * 0.6 + agNoise2(vAgWorldPos.xz * 68.0) * 0.4;
        float clod = agNoise2(vAgWorldPos.xz * 5.2);
        diffuseColor.rgb *= (0.86 + 0.28 * crumb) * (0.92 + 0.16 * clod);
        `
      );
  };
  disposables.push(soilMat);
  const soilMesh = new THREE.Mesh(soilGeo, soilMat);
  soilMesh.receiveShadow = true;
  soilMesh.castShadow = false;
  group.add(soilMesh);

  // 2. Damp Glistening Pig-Wallow Mud Material (roughness ~ 0.32 wet mire sheen!)
  const mudMat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.32,
    metalness: 0.03,
  });
  mudMat.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace(
        "#include <common>",
        `#include <common>\nvarying vec3 vMudWorld;`
      )
      .replace(
        "#include <worldpos_vertex>",
        `#include <worldpos_vertex>\nvMudWorld = (modelMatrix * vec4(transformed, 1.0)).xyz;`
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        "#include <common>",
        `#include <common>\nvarying vec3 vMudWorld;\n${GLSL_AGRICULTURAL_NOISE}`
      )
      .replace(
        "#include <roughnessmap_fragment>",
        /* glsl */ `
        #include <roughnessmap_fragment>
        float mirePuddle = agNoise2(vMudWorld.xz * 9.5) * 0.65 + agNoise2(vMudWorld.xz * 26.0) * 0.35;
        roughnessFactor = clamp(0.18 + mirePuddle * 0.28, 0.16, 0.52);
        `
      );
  };
  disposables.push(mudMat);
  const mudMesh = new THREE.Mesh(mudGeo, mudMat);
  mudMesh.receiveShadow = true;
  group.add(mudMesh);

  // 3. Aged Split-Chestnut, Hazel-Wattle & Golden Thatch Material
  const woodMat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.88,
    metalness: 0.0,
    side: THREE.DoubleSide,
  });
  woodMat.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace(
        "#include <common>",
        `#include <common>\nvarying vec3 vWoodWorld;`
      )
      .replace(
        "#include <worldpos_vertex>",
        `#include <worldpos_vertex>\nvWoodWorld = (modelMatrix * vec4(transformed, 1.0)).xyz;`
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        "#include <common>",
        `#include <common>\nvarying vec3 vWoodWorld;\n${GLSL_AGRICULTURAL_NOISE}`
      )
      .replace(
        "#include <color_fragment>",
        /* glsl */ `
        #include <color_fragment>
        float grain = agNoise3(vWoodWorld * vec3(16.0, 42.0, 16.0));
        float weather = agNoise3(vWoodWorld * 3.4);
        diffuseColor.rgb *= (0.88 + 0.24 * grain);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.56, 0.53, 0.46), smoothstep(0.68, 0.95, weather) * 0.16);
        `
      );
  };
  disposables.push(woodMat);
  const woodMesh = new THREE.Mesh(woodGeo, woodMat);
  woodMesh.castShadow = true;
  woodMesh.receiveShadow = true;
  group.add(woodMesh);

  // 4. Campanian Limestone, Threshing Flagstone, Moss & Terracotta Material
  const uVillaCenter = { value: villaCenter };
  const stoneMat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.89,
    metalness: 0.0,
  });
  stoneMat.onBeforeCompile = (shader) => {
    shader.uniforms.uVillaCenter = uVillaCenter;
    shader.vertexShader = shader.vertexShader
      .replace(
        "#include <common>",
        `#include <common>\nvarying vec3 vStoneWorld;`
      )
      .replace(
        "#include <worldpos_vertex>",
        `#include <worldpos_vertex>\nvStoneWorld = (modelMatrix * vec4(transformed, 1.0)).xyz;`
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        "#include <common>",
        `#include <common>\nvarying vec3 vStoneWorld;\nuniform vec2 uVillaCenter;\n${GLSL_AGRICULTURAL_NOISE}`
      )
      .replace(
        "#include <color_fragment>",
        /* glsl */ `
        #include <color_fragment>
        float mineral = agNoise3(vStoneWorld * 14.0) * 0.6 + agNoise3(vStoneWorld * 38.0) * 0.4;
        float lichen = smoothstep(0.72, 0.88, agNoise2(vStoneWorld.xz * 4.5 + uVillaCenter * 0.05));
        diffuseColor.rgb *= (0.90 + 0.20 * mineral);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.68, 0.64, 0.44), lichen * 0.14);
        `
      );
  };
  disposables.push(stoneMat);
  const stoneMesh = new THREE.Mesh(stoneGeo, stoneMat);
  stoneMesh.castShadow = true;
  stoneMesh.receiveShadow = true;
  group.add(stoneMesh);

  // 5. Bespoke Hortus & Pond Botanical Gouache Material (alpha = 0.25 Contact-AO vegetation skip!)
  const cropMat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.78,
    metalness: 0.0,
    side: THREE.DoubleSide,
  });
  cropMat.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = uTime;
    shader.uniforms.uWind = uWind;
    shader.uniforms.uSunDir = uSunDir;
    shader.uniforms.uSunColor = uSunColor;

    shader.vertexShader = shader.vertexShader
      .replace(
        "#include <common>",
        /* glsl */ `
        #include <common>
        varying vec3 vCropWorld;
        varying vec3 vSoftUpViewN;
        uniform float uTime;
        uniform float uWind;
        ${GLSL_AGRICULTURAL_NOISE}
        `
      )
      .replace(
        "#include <begin_vertex>",
        /* glsl */ `
        #include <begin_vertex>
        vec3 wp0 = (modelMatrix * vec4(transformed, 1.0)).xyz;
        float rustle = sin(uTime * 2.6 + wp0.x * 3.1 + wp0.z * 2.7) * 0.009 * min(1.3, uWind) * uv.y;
        transformed.x += rustle;
        transformed.z += rustle * 0.7;
        vCropWorld = (modelMatrix * vec4(transformed, 1.0)).xyz;
        vSoftUpViewN = normalize((viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz);
        `
      );

    shader.fragmentShader = shader.fragmentShader
      .replace(
        "#include <common>",
        /* glsl */ `
        #include <common>
        varying vec3 vCropWorld;
        varying vec3 vSoftUpViewN;
        uniform vec3 uSunDir;
        uniform vec3 uSunColor;
        `
      )
      .replace(
        "#include <normal_fragment_begin>",
        /* glsl */ `
        #include <normal_fragment_begin>
        normal = normalize(mix(normal, vSoftUpViewN, 0.42));
        `
      )
      .replace(
        "#include <dithering_fragment>",
        /* glsl */ `
        #include <dithering_fragment>
        vec3 vDir = normalize(cameraPosition - vCropWorld);
        float sss = pow(clamp(dot(-vDir, normalize(uSunDir)), 0.0, 1.0), 2.4);
        gl_FragColor.rgb += uSunColor * sss * 0.14;
        gl_FragColor.a = 0.25;
        `
      );
  };
  disposables.push(cropMat);
  const cropMesh = new THREE.Mesh(cropGeo, cropMat);
  cropMesh.castShadow = true;
  cropMesh.receiveShadow = true;
  group.add(cropMesh);

  // ==========================================================================
  // 6. CUSTOM TINY GLADE CALM SHORELINE-MENISCUS + LIVE DUCK-WAKE WATER SHADER
  // ==========================================================================
  const waterGeoBatch = new GeometryBatch();
  const cWaterDummy = new THREE.Color("#ffffff");

  // 6A. Piscina Waterfowl Pond water disk (warped elliptical grid at exact getPondWaterSurfaceY())
  const wRings = 16;
  const wSegs = 44;
  const wGrid: number[][] = [];
  for (let ir = 0; ir <= wRings; ir++) {
    const eR = (ir / wRings) * 1.02;
    const row: number[] = [];
    for (let is = 0; is < wSegs; is++) {
      const th = (is / wSegs) * Math.PI * 2;
      const [wx, wz] = pondRadiusAtAngle(th, eR);
      // Encode basinKind = 0.0 in uv.x, normalized shoreline edgeR in uv.y!
      row.push(waterGeoBatch.pushVertex(wx, waterY, wz, 0, 1, 0, cWaterDummy, 0.0, eR));
    }
    wGrid.push(row);
  }
  for (let ir = 0; ir < wRings; ir++) {
    for (let is = 0; is < wSegs; is++) {
      const sn = (is + 1) % wSegs;
      waterGeoBatch.pushIndex3(wGrid[ir][is], wGrid[ir][sn], wGrid[ir + 1][sn]);
      waterGeoBatch.pushIndex3(wGrid[ir][is], wGrid[ir + 1][sn], wGrid[ir + 1][is]);
    }
  }

  // 6B. Paddock Alveus Trough drinking water surface (basinKind = 1.0)
  const trInW = trW * 0.37;
  const trInD = trD * 0.27;
  const trWY = trY + 0.31;
  const tcId = waterGeoBatch.pushVertex(trX, trWY, trZ, 0, 1, 0, cWaterDummy, 1.0, 0.15);
  const tCorners: [number, number][] = [
    [trX - trInW, trZ - trInD],
    [trX + trInW, trZ - trInD],
    [trX + trInW, trZ + trInD],
    [trX - trInW, trZ + trInD],
  ];
  const tCornerIds = tCorners.map(([cx, cz]) =>
    waterGeoBatch.pushVertex(cx, trWY, cz, 0, 1, 0, cWaterDummy, 1.0, 0.96)
  );
  for (let k = 0; k < 4; k++) {
    waterGeoBatch.pushIndex3(tcId, tCornerIds[(k + 1) % 4], tCornerIds[k]);
  }

  // 6C. Gallinarium Terracotta Poultry Saucer water surface (basinKind = 2.0)
  const scCenter = waterGeoBatch.pushVertex(saucerX, saucerY + 0.038, saucerZ, 0, 1, 0, cWaterDummy, 2.0, 0.1);
  const scRing: number[] = [];
  for (let s = 0; s < 12; s++) {
    const a = (s / 12) * Math.PI * 2;
    scRing.push(
      waterGeoBatch.pushVertex(
        saucerX + Math.cos(a) * 0.106,
        saucerY + 0.038,
        saucerZ + Math.sin(a) * 0.106,
        0,
        1,
        0,
        cWaterDummy,
        2.0,
        0.95
      )
    );
  }
  for (let s = 0; s < 12; s++) {
    waterGeoBatch.pushIndex3(scCenter, scRing[(s + 1) % 12], scRing[s]);
  }

  const waterGeo = waterGeoBatch.build();
  disposables.push(waterGeo);

  // 8 swimmer uniform slots + tracked heading vectors for authentic V-wake + concentric ripples!
  const swimmerVecs: THREE.Vector4[] = Array.from(
    { length: 8 },
    () => new THREE.Vector4(0, 0, 0, 0)
  );
  const swimmerDirs: THREE.Vector2[] = Array.from(
    { length: 8 },
    () => new THREE.Vector2(1, 0)
  );
  const prevSwimmerPos: { x: number; z: number; valid: boolean }[] = Array.from(
    { length: 8 },
    () => ({ x: 0, z: 0, valid: false })
  );

  const uPondCenter = {
    value: new THREE.Vector2(WATERFOWL_POND.cx, WATERFOWL_POND.cz),
  };

  const waterMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: true,
    uniforms: {
      uTime,
      uSkyTop,
      uSkyHorizon,
      uSunColor,
      uSunDir,
      uSunIntensity,
      uPondCenter,
      uSwimmers: { value: swimmerVecs },
      uSwimmerDirs: { value: swimmerDirs },
    },
    vertexShader: /* glsl */ `
      varying vec3 vWorldPos;
      varying float vBasinKind;
      varying float vEdgeR;

      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        vBasinKind = uv.x;
        vEdgeR = uv.y;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform vec3 uSkyTop;
      uniform vec3 uSkyHorizon;
      uniform vec3 uSunColor;
      uniform vec3 uSunDir;
      uniform float uSunIntensity;
      uniform vec2 uPondCenter;
      uniform vec4 uSwimmers[8];
      uniform vec2 uSwimmerDirs[8];

      varying vec3 vWorldPos;
      varying float vBasinKind;
      varying float vEdgeR;

      ${GLSL_AGRICULTURAL_NOISE}

      void main() {
        vec3 V = normalize(cameraPosition - vWorldPos);
        float fresnel = pow(1.0 - clamp(V.y, 0.0, 1.0), 2.35);
        float dayBright = clamp(uSunIntensity / 3.1, 0.24, 1.08);

        // Jewel-like Tiny Glade serene cerulean-jade depth absorption -> sunlit aqua-jade shore
        vec3 deepTeal = vec3(0.05, 0.20, 0.24) * dayBright;
        vec3 shallowJade = vec3(0.14, 0.38, 0.39) * dayBright;
        vec3 col = mix(deepTeal, shallowJade, smoothstep(0.18, 0.90, vEdgeR));

        // Capped sky Fresnel reflection (0.10..0.34 — zero milky grey washout!)
        vec3 skyReflect = mix(uSkyTop, uSkyHorizon, 0.50) * 0.68;
        col = mix(col, skyReflect, clamp(0.12 + fresnel * 0.22, 0.10, 0.34));

        // Serene hand-painted gouache sunlit shimmer strokes
        vec2 driftA = vWorldPos.xz * vec2(4.8, 7.2) + vec2(uTime * 0.042, -uTime * 0.030);
        vec2 driftB = vWorldPos.xz * vec2(6.8, 4.4) + vec2(-uTime * 0.034, uTime * 0.040);
        float stroke = agFbmWind(driftA) * 0.55 + agFbmWind(driftB) * 0.45;
        float shimmer = smoothstep(0.67, 0.83, stroke) * (1.0 - smoothstep(0.84, 0.97, vEdgeR));
        vec3 sunHighlight = mix(vec3(0.55, 0.86, 0.84), uSunColor, 0.32) * (0.48 + 0.42 * dayBright);
        col = mix(col, sunHighlight, shimmer * 0.18);

        // Close-hugging 2cm breast meniscus halo + gliding-only V-wake chevrons (max 0.20, ZERO bullseye target rings!)
        if (vBasinKind < 0.5) {
          float breastHalo = 0.0;
          float vWake = 0.0;

          for (int i = 0; i < 8; i++) {
            vec4 sw = uSwimmers[i];
            if (sw.w > 0.5) {
              vec2 rel = vWorldPos.xz - sw.xy;
              float d = length(rel);
              float spd = clamp(sw.z, 0.0, 1.5);

              // Faint 2cm close-hugging breast meniscus halo around floating waterfowl hull
              float hullHalo = exp(-pow((d - 0.125) / 0.018, 2.0)) * 0.15;
              breastHalo = max(breastHalo, hullHalo);

              // Subtle trailing V-wake chevrons (max 0.20) ONLY when actively gliding (spd > 0.06)!
              if (spd > 0.06 && d < 1.12) {
                vec2 fwd = normalize(uSwimmerDirs[i]);
                vec2 side = vec2(-fwd.y, fwd.x);
                float behind = -dot(rel, fwd);
                float lat = abs(dot(rel, side));
                if (behind > 0.04 && behind < 1.05) {
                  float armOffset = behind * 0.39 + 0.055;
                  float armBand = exp(-pow((lat - armOffset) * 22.0, 2.0));
                  float wakeBreak = smoothstep(0.28, 0.74, agNoise2(vWorldPos.xz * 9.2 - fwd * uTime * 1.35));
                  float armFade = (1.0 - behind / 1.05) * smoothstep(0.06, 0.22, spd);
                  vWake += armBand * (0.55 + 0.45 * wakeBreak) * armFade * 0.20;
                }
              }
            }
          }

          // 1 rare gentle droplet ring every ~12.0s in open pond water
          float dropRipple = 0.0;
          float dropCycle = mod(uTime + 3.7, 12.0);
          if (dropCycle < 2.5) {
            float cycleIdx = floor((uTime + 3.7) / 12.0);
            float dAng = agHash2(vec2(cycleIdx, 1.7)) * 6.283185;
            float dRad = 0.16 + agHash2(vec2(cycleIdx, 5.3)) * 0.30;
            vec2 dropPos = uPondCenter + vec2(cos(dAng) * 2.05, sin(dAng) * 1.55) * dRad;
            float dd = length(vWorldPos.xz - dropPos);
            float rFront = 0.05 + dropCycle * 0.28;
            dropRipple = exp(-pow((dd - rFront) * 30.0, 2.0)) * (1.0 - dropCycle / 2.5) * 0.16;
          }

          float wakeFoam = clamp(breastHalo + min(vWake, 0.20) + dropRipple, 0.0, 0.28) * (1.0 - smoothstep(0.88, 0.97, vEdgeR));
          vec3 wakeCol = mix(vec3(0.76, 0.95, 0.93), uSkyHorizon, 0.16) * (0.48 + 0.52 * dayBright);
          col = mix(col, wakeCol, wakeFoam);
        }

        // Wet shoreline tuck + crisp FBM-gapped pale-aqua Tiny Glade shoreline meniscus!
        float wobble = (agFbmWind(vWorldPos.xz * 7.8 + uTime * 0.055) - 0.5) * 0.042;
        float edgeR = clamp(vEdgeR + wobble, 0.0, 1.05);
        float wetTuck = smoothstep(0.76, 0.895, edgeR) * (1.0 - smoothstep(0.895, 0.945, edgeR));
        col *= (1.0 - wetTuck * 0.16);

        float gapNoise = agFbmWind(vWorldPos.xz * 3.8 - vec2(uTime * 0.02, 0.0));
        float gapMask = smoothstep(0.30, 0.56, gapNoise);
        float meniscus = smoothstep(0.905, 0.962, edgeR) * (1.0 - smoothstep(0.99, 1.03, edgeR)) * mix(0.30, 1.0, gapMask);
        vec3 foamTint = mix(vec3(0.76, 0.95, 0.93), uSkyHorizon, 0.16) * (0.48 + 0.52 * dayBright);
        col = mix(col, foamTint, meniscus * 0.76);

        gl_FragColor = vec4(col, 0.94);
      }
    `,
  });
  disposables.push(waterMat);

  const waterMesh = new THREE.Mesh(waterGeo, waterMat);
  waterMesh.receiveShadow = true;
  waterMesh.castShadow = false;
  group.add(waterMesh);

  // ==========================================================================
  // 7. INSTANCED WIND-WAVE WHEAT, STUBBLE, POPPIES/CORNFLOWERS, VINE LEAVES & GRAPES
  // ==========================================================================
  // 7A. Standing Roman Far (Emmer Wheat) & Bearded Hordeum Barley InstancedMesh
  const wheatGeo = createRomanWheatStalkGeometry();
  const wheatCount = Math.max(1, wheatStalkSpecs.length);
  const aWheatCol = new Float32Array(wheatCount * 3);
  const aWheatPhase = new Float32Array(wheatCount);

  const wheatMat = new THREE.MeshStandardMaterial({
    color: "#ffffff",
    roughness: 0.80,
    metalness: 0.0,
    side: THREE.DoubleSide,
  });

  wheatMat.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = uTime;
    shader.uniforms.uWind = uWind;
    shader.uniforms.uSunDir = uSunDir;
    shader.uniforms.uSunColor = uSunColor;

    shader.vertexShader = shader.vertexShader
      .replace(
        "#include <common>",
        /* glsl */ `
        #include <common>
        attribute vec3 aWheatCol;
        attribute float aWheatPhase;
        varying vec3 vWheatCol;
        varying vec2 vWheatUv;
        varying vec3 vWheatWorld;
        varying vec3 vUpViewN;
        varying float vGustCrest;
        uniform float uTime;
        uniform float uWind;
        ${GLSL_AGRICULTURAL_NOISE}
        `
      )
      .replace(
        "#include <begin_vertex>",
        /* glsl */ `
        #include <begin_vertex>
        vWheatCol = aWheatCol;
        vWheatUv = uv;

        vec3 rootW = (modelMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz;
        vec2 windDir = normalize(vec2(0.84, 0.54));

        // 2-layer traveling FBM golden wind-waves rolling across the Seges grain field!
        float macroWave = agFbmWind(rootW.xz * 0.22 - windDir * uTime * 0.92);
        float gust = smoothstep(0.36, 0.86, macroWave) * uWind;
        vGustCrest = gust;

        float hFrac = clamp(position.y / 0.95, 0.0, 1.0);
        float bend = hFrac * hFrac;

        float calmSway = sin(uTime * (1.75 + fract(aWheatPhase * 0.37) * 0.65) + aWheatPhase + rootW.x * 0.5) * 0.045 * min(1.0, uWind);
        float awnShimmer = sin(uTime * 9.5 + aWheatPhase * 2.7) * 0.018 * gust * step(0.75, uv.x);

        float dispAlong = (calmSway + gust * 0.21) * bend + awnShimmer;
        // Convert world wind displacement into local XZ roughly via yaw-invariant push
        transformed.x += dispAlong * 0.85;
        transformed.z += dispAlong * 0.52;
        transformed.y -= abs(dispAlong) * 0.16 * bend;

        vWheatWorld = (modelMatrix * instanceMatrix * vec4(transformed, 1.0)).xyz;
        vUpViewN = normalize((viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz);
        `
      );

    shader.fragmentShader = shader.fragmentShader
      .replace(
        "#include <common>",
        /* glsl */ `
        #include <common>
        varying vec3 vWheatCol;
        varying vec2 vWheatUv;
        varying vec3 vWheatWorld;
        varying vec3 vUpViewN;
        varying float vGustCrest;
        uniform vec3 uSunDir;
        uniform vec3 uSunColor;
        `
      )
      .replace(
        "#include <color_fragment>",
        /* glsl */ `
        #include <color_fragment>
        vec3 straw = vWheatCol;
        // Subtle olive-sage base root AO & flag-leaf tint -> warm ripened golden ear & luminous awns!
        vec3 baseOlive = mix(straw * 0.58, vec3(0.34, 0.39, 0.18), 0.38);
        straw = mix(baseOlive, straw, smoothstep(0.0, 0.45, vWheatUv.y));
        if (vWheatUv.x < 0.25) {
          straw = mix(straw, vec3(0.48, 0.52, 0.24), 0.32);
        } else if (vWheatUv.x > 0.85) {
          straw *= 1.18;
        }
        // Chevron spikelet articulation along the ear (*spica*)
        if (vWheatUv.x > 0.55 && vWheatUv.x < 0.82) {
          float glume = 0.88 + 0.22 * sin(vWheatUv.y * 125.0);
          straw *= glume;
        }
        // Rolling golden wind-wave sheen!
        straw *= (1.0 + vGustCrest * 0.18 * smoothstep(0.35, 0.95, vWheatUv.y));
        diffuseColor.rgb = straw;
        `
      )
      .replace(
        "#include <normal_fragment_begin>",
        /* glsl */ `
        #include <normal_fragment_begin>
        normal = vUpViewN;
        `
      )
      .replace(
        "#include <dithering_fragment>",
        /* glsl */ `
        #include <dithering_fragment>
        vec3 vDir = normalize(cameraPosition - vWheatWorld);
        float sss = pow(clamp(dot(-vDir, normalize(uSunDir)), 0.0, 1.0), 2.2) * smoothstep(0.25, 1.0, vWheatUv.y);
        gl_FragColor.rgb += uSunColor * sss * (0.20 + 0.14 * step(0.85, vWheatUv.x));
        gl_FragColor.a = 0.25;
        `
      );
  };

  const wheatInst = new THREE.InstancedMesh(wheatGeo, wheatMat, wheatCount);
  wheatInst.count = wheatStalkSpecs.length;
  wheatInst.castShadow = false;
  wheatInst.receiveShadow = true;
  wheatInst.frustumCulled = false;

  for (let i = 0; i < wheatStalkSpecs.length; i++) {
    const s = wheatStalkSpecs[i];
    TEMP_EULER.set(s.tiltX, s.yaw, s.tiltZ, "YXZ");
    TEMP_QUAT.setFromEuler(TEMP_EULER);
    TEMP_POS.set(s.x, s.y, s.z);
    TEMP_SCALE.set(s.scaleXZ, s.scaleY, s.scaleXZ);
    TEMP_MAT4.compose(TEMP_POS, TEMP_QUAT, TEMP_SCALE);
    wheatInst.setMatrixAt(i, TEMP_MAT4);
    aWheatCol[i * 3 + 0] = s.color.r;
    aWheatCol[i * 3 + 1] = s.color.g;
    aWheatCol[i * 3 + 2] = s.color.b;
    aWheatPhase[i] = s.phase;
  }
  wheatGeo.setAttribute("aWheatCol", new THREE.InstancedBufferAttribute(aWheatCol, 3));
  wheatGeo.setAttribute("aWheatPhase", new THREE.InstancedBufferAttribute(aWheatPhase, 1));
  wheatInst.instanceMatrix.needsUpdate = true;
  disposables.push(wheatGeo, wheatMat);
  group.add(wheatInst);

  // 7B. Short Reaped Golden Stubble InstancedMesh (along the reaper's swath!)
  const stubbleGeo = createStubbleTuftGeometry();
  const stubbleAlloc = Math.max(1, stubbleSpecs.length);
  const aStubbleCol = new Float32Array(stubbleAlloc * 3);
  const aStubblePhase = new Float32Array(stubbleAlloc);
  const stubbleInst = new THREE.InstancedMesh(stubbleGeo, wheatMat, stubbleAlloc);
  stubbleInst.count = stubbleSpecs.length;
  stubbleInst.receiveShadow = true;
  stubbleInst.frustumCulled = false;

  for (let i = 0; i < stubbleSpecs.length; i++) {
    const s = stubbleSpecs[i];
    TEMP_EULER.set(s.tiltX, s.yaw, s.tiltZ, "YXZ");
    TEMP_QUAT.setFromEuler(TEMP_EULER);
    TEMP_POS.set(s.x, s.y, s.z);
    TEMP_SCALE.set(s.scaleXZ, s.scaleY, s.scaleXZ);
    TEMP_MAT4.compose(TEMP_POS, TEMP_QUAT, TEMP_SCALE);
    stubbleInst.setMatrixAt(i, TEMP_MAT4);
    aStubbleCol[i * 3 + 0] = s.color.r;
    aStubbleCol[i * 3 + 1] = s.color.g;
    aStubbleCol[i * 3 + 2] = s.color.b;
    aStubblePhase[i] = s.phase;
  }
  stubbleGeo.setAttribute("aWheatCol", new THREE.InstancedBufferAttribute(aStubbleCol, 3));
  stubbleGeo.setAttribute("aWheatPhase", new THREE.InstancedBufferAttribute(aStubblePhase, 1));
  stubbleInst.instanceMatrix.needsUpdate = true;
  disposables.push(stubbleGeo);
  group.add(stubbleInst);

  // 7C. Wild Arable Weeds (Scarlet Papaver Poppies & Cobalt Centaurea Cornflowers)
  const weedGeo = createArableFlowerGeometry();
  const weedAlloc = Math.max(1, arableWeedSpecs.length);
  const aWeedCol = new Float32Array(weedAlloc * 3);
  const aWeedPhase = new Float32Array(weedAlloc);

  const weedMat = new THREE.MeshStandardMaterial({
    color: "#ffffff",
    roughness: 0.76,
    metalness: 0.0,
    side: THREE.DoubleSide,
  });
  weedMat.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = uTime;
    shader.uniforms.uWind = uWind;
    shader.uniforms.uSunDir = uSunDir;
    shader.uniforms.uSunColor = uSunColor;

    shader.vertexShader = shader.vertexShader
      .replace(
        "#include <common>",
        /* glsl */ `
        #include <common>
        attribute vec3 aWeedCol;
        attribute float aWeedPhase;
        varying vec3 vWeedCol;
        varying vec2 vWeedUv;
        varying vec3 vWeedWorld;
        varying vec3 vWeedUpN;
        uniform float uTime;
        uniform float uWind;
        ${GLSL_AGRICULTURAL_NOISE}
        `
      )
      .replace(
        "#include <begin_vertex>",
        /* glsl */ `
        #include <begin_vertex>
        vWeedCol = aWeedCol;
        vWeedUv = uv;
        vec3 rootW = (modelMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz;
        float gust = smoothstep(0.38, 0.86, agFbmWind(rootW.xz * 0.22 - normalize(vec2(0.84, 0.54)) * uTime * 0.92)) * uWind;
        float hF = clamp(position.y / 0.5, 0.0, 1.0);
        float sway = (sin(uTime * 2.1 + aWeedPhase) * 0.035 * min(1.0, uWind) + gust * 0.14) * hF * hF;
        transformed.x += sway * 0.8;
        transformed.z += sway * 0.5;
        vWeedWorld = (modelMatrix * instanceMatrix * vec4(transformed, 1.0)).xyz;
        vWeedUpN = normalize((viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz);
        `
      );

    shader.fragmentShader = shader.fragmentShader
      .replace(
        "#include <common>",
        /* glsl */ `
        #include <common>
        varying vec3 vWeedCol;
        varying vec2 vWeedUv;
        varying vec3 vWeedWorld;
        varying vec3 vWeedUpN;
        uniform vec3 uSunDir;
        uniform vec3 uSunColor;
        `
      )
      .replace(
        "#include <color_fragment>",
        /* glsl */ `
        #include <color_fragment>
        vec3 col = vWeedCol;
        if (vWeedUv.x < 0.25) {
          col = vec3(0.24, 0.42, 0.16);
        } else if (vWeedUv.x < 0.7) {
          col = vec3(0.08, 0.06, 0.10);
        }
        diffuseColor.rgb = col;
        `
      )
      .replace(
        "#include <normal_fragment_begin>",
        `#include <normal_fragment_begin>\nnormal = vWeedUpN;`
      )
      .replace(
        "#include <dithering_fragment>",
        /* glsl */ `
        #include <dithering_fragment>
        vec3 vDir = normalize(cameraPosition - vWeedWorld);
        float sss = pow(clamp(dot(-vDir, normalize(uSunDir)), 0.0, 1.0), 2.2) * step(0.75, vWeedUv.x);
        gl_FragColor.rgb += uSunColor * sss * 0.22;
        gl_FragColor.a = 0.25;
        `
      );
  };

  const weedInst = new THREE.InstancedMesh(weedGeo, weedMat, weedAlloc);
  weedInst.count = arableWeedSpecs.length;
  weedInst.receiveShadow = true;
  weedInst.frustumCulled = false;

  for (let i = 0; i < arableWeedSpecs.length; i++) {
    const s = arableWeedSpecs[i];
    TEMP_EULER.set(s.tiltX, s.yaw, s.tiltZ, "YXZ");
    TEMP_QUAT.setFromEuler(TEMP_EULER);
    TEMP_POS.set(s.x, s.y, s.z);
    TEMP_SCALE.set(s.scaleXZ, s.scaleY, s.scaleXZ);
    TEMP_MAT4.compose(TEMP_POS, TEMP_QUAT, TEMP_SCALE);
    weedInst.setMatrixAt(i, TEMP_MAT4);
    aWeedCol[i * 3 + 0] = s.color.r;
    aWeedCol[i * 3 + 1] = s.color.g;
    aWeedCol[i * 3 + 2] = s.color.b;
    aWeedPhase[i] = s.phase;
  }
  weedGeo.setAttribute("aWeedCol", new THREE.InstancedBufferAttribute(aWeedCol, 3));
  weedGeo.setAttribute("aWeedPhase", new THREE.InstancedBufferAttribute(aWeedPhase, 1));
  weedInst.instanceMatrix.needsUpdate = true;
  disposables.push(weedGeo, weedMat);
  group.add(weedInst);

  // 7D. Instanced 3D 5-Lobed Palmate Vitis vinifera Vineyard Leaves (alpha = 0.25!)
  const vineLeafGeo = createVineLeaf3DGeometry();
  const vineLeafAlloc = Math.max(1, vineLeafSpecs.length);
  const aVineCol = new Float32Array(vineLeafAlloc * 3);
  const aVinePhase = new Float32Array(vineLeafAlloc);

  const vineLeafMat = new THREE.MeshStandardMaterial({
    color: "#ffffff",
    roughness: 0.78,
    metalness: 0.0,
    side: THREE.DoubleSide,
  });
  vineLeafMat.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = uTime;
    shader.uniforms.uWind = uWind;
    shader.uniforms.uSunDir = uSunDir;
    shader.uniforms.uSunColor = uSunColor;

    shader.vertexShader = shader.vertexShader
      .replace(
        "#include <common>",
        /* glsl */ `
        #include <common>
        attribute vec3 aVineCol;
        attribute float aVinePhase;
        varying vec3 vVineCol;
        varying vec2 vVineUv;
        varying vec3 vVineWorld;
        varying vec3 vVineSoftN;
        uniform float uTime;
        uniform float uWind;
        ${GLSL_AGRICULTURAL_NOISE}
        `
      )
      .replace(
        "#include <begin_vertex>",
        /* glsl */ `
        #include <begin_vertex>
        vVineCol = aVineCol;
        vVineUv = uv;

        vec3 petioleW = (modelMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz;
        vec2 wDir = normalize(vec2(0.82, 0.57));
        float gust = smoothstep(0.40, 0.86, agFbmWind(petioleW.xz * 0.16 - wDir * uTime * 0.88 + petioleW.y * 0.08)) * uWind;
        float lever = clamp(position.y, 0.0, 1.0);
        float sway = sin(uTime * (1.9 + fract(aVinePhase * 0.33) * 0.8) + aVinePhase) * 0.028 * min(1.0, uWind);
        float flutter = sin(uTime * (6.8 + fract(aVinePhase * 0.71) * 3.8) + aVinePhase * 1.7) * 0.078 * gust;
        transformed.z += (sway + flutter + gust * 0.05) * lever;
        transformed.x += (sway * 0.4 + flutter * 0.5) * lever * lever;

        vVineWorld = (modelMatrix * instanceMatrix * vec4(transformed, 1.0)).xyz;
        vec3 outW = normalize(mat3(modelMatrix) * normalize(instanceMatrix[2].xyz) + vec3(0.0, 0.42, 0.0));
        vVineSoftN = normalize((viewMatrix * vec4(outW, 0.0)).xyz);
        `
      );

    shader.fragmentShader = shader.fragmentShader
      .replace(
        "#include <common>",
        /* glsl */ `
        #include <common>
        varying vec3 vVineCol;
        varying vec2 vVineUv;
        varying vec3 vVineWorld;
        varying vec3 vVineSoftN;
        uniform vec3 uSunDir;
        uniform vec3 uSunColor;
        `
      )
      .replace(
        "#include <color_fragment>",
        /* glsl */ `
        #include <color_fragment>
        vec3 leafCol = vVineCol;
        leafCol *= mix(0.70, 1.0, smoothstep(0.0, 0.24, vVineUv.y));
        float dx = abs(vVineUv.x - 0.5);
        float midVein = smoothstep(0.032, 0.0, dx) * (1.0 - vVineUv.y * 0.65);
        float latVein = smoothstep(0.025, 0.0, abs(vVineUv.y - (0.18 + dx * 0.52))) * step(dx, 0.46);
        vec3 veinCol = mix(leafCol * 1.32, vec3(0.55, 0.63, 0.28), 0.38);
        leafCol = mix(leafCol, veinCol, clamp(midVein + latVein * 0.65, 0.0, 1.0) * 0.45);
        diffuseColor.rgb = leafCol;
        `
      )
      .replace(
        "#include <normal_fragment_begin>",
        `#include <normal_fragment_begin>\nnormal = normalize(mix(normal, vVineSoftN, 0.38));`
      )
      .replace(
        "#include <dithering_fragment>",
        /* glsl */ `
        #include <dithering_fragment>
        vec3 vDir = normalize(cameraPosition - vVineWorld);
        float sss = pow(clamp(dot(-vDir, normalize(uSunDir)), 0.0, 1.0), 2.4) * (0.4 + 0.6 * vVineUv.y);
        gl_FragColor.rgb += uSunColor * sss * 0.18;
        gl_FragColor.a = 0.25;
        `
      );
  };

  const vineLeafInst = new THREE.InstancedMesh(vineLeafGeo, vineLeafMat, vineLeafAlloc);
  vineLeafInst.count = vineLeafSpecs.length;
  vineLeafInst.castShadow = true;
  vineLeafInst.receiveShadow = true;
  vineLeafInst.frustumCulled = false;

  const vDir = new THREE.Vector3();
  const vNorm = new THREE.Vector3();
  const vRight = new THREE.Vector3();
  const basisMat = new THREE.Matrix4();

  for (let i = 0; i < vineLeafSpecs.length; i++) {
    const lf = vineLeafSpecs[i];
    vDir.set(lf.dx, lf.dy, lf.dz).normalize();
    vNorm.set(lf.nx, lf.ny, lf.nz).normalize();
    vRight.crossVectors(vDir, vNorm);
    if (vRight.lengthSq() < 1e-5) {
      vRight.set(1, 0, 0);
    } else {
      vRight.normalize();
    }
    vNorm.crossVectors(vRight, vDir).normalize();

    basisMat.makeBasis(vRight, vDir, vNorm);
    TEMP_QUAT.setFromRotationMatrix(basisMat);
    TEMP_POS.set(lf.px, lf.py, lf.pz);
    TEMP_SCALE.set(lf.size, lf.size, lf.size);
    TEMP_MAT4.compose(TEMP_POS, TEMP_QUAT, TEMP_SCALE);
    vineLeafInst.setMatrixAt(i, TEMP_MAT4);

    aVineCol[i * 3 + 0] = lf.color.r;
    aVineCol[i * 3 + 1] = lf.color.g;
    aVineCol[i * 3 + 2] = lf.color.b;
    aVinePhase[i] = lf.phase;
  }
  vineLeafGeo.setAttribute("aVineCol", new THREE.InstancedBufferAttribute(aVineCol, 3));
  vineLeafGeo.setAttribute("aVinePhase", new THREE.InstancedBufferAttribute(aVinePhase, 1));
  vineLeafInst.instanceMatrix.needsUpdate = true;
  disposables.push(vineLeafGeo, vineLeafMat);
  group.add(vineLeafInst);

  // 7E. Instanced Hanging 3D 16-Berry Grape Clusters (*Uvae*: Aminea Purple & Apiana Amber!)
  const grapeGeo = createGrapeCluster3DGeometry();
  const grapeAlloc = Math.max(1, grapeClusterSpecs.length);
  const aGrapeCol = new Float32Array(grapeAlloc * 3);
  const aGrapeMeta = new Float32Array(grapeAlloc * 2); // [phase, isPurple]

  const grapeMat = new THREE.MeshStandardMaterial({
    color: "#ffffff",
    roughness: 0.62,
    metalness: 0.0,
  });
  grapeMat.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = uTime;
    shader.uniforms.uWind = uWind;
    shader.uniforms.uSunDir = uSunDir;
    shader.uniforms.uSunColor = uSunColor;

    shader.vertexShader = shader.vertexShader
      .replace(
        "#include <common>",
        /* glsl */ `
        #include <common>
        attribute vec3 aGrapeCol;
        attribute vec2 aGrapeMeta;
        varying vec3 vGrapeCol;
        varying vec2 vGrapeUv;
        varying float vIsPurple;
        varying vec3 vGrapeWorld;
        uniform float uTime;
        uniform float uWind;
        `
      )
      .replace(
        "#include <begin_vertex>",
        /* glsl */ `
        #include <begin_vertex>
        vGrapeCol = aGrapeCol;
        vGrapeUv = uv;
        vIsPurple = aGrapeMeta.y;

        // Gentle pendulum swing from top peduncle attachment (0, 0, 0)
        float drop = clamp(-position.y / 0.15, 0.0, 1.0);
        float swing = sin(uTime * 2.2 + aGrapeMeta.x) * 0.014 * min(1.2, uWind) * drop;
        transformed.x += swing;
        transformed.z += swing * 0.65;

        vGrapeWorld = (modelMatrix * instanceMatrix * vec4(transformed, 1.0)).xyz;
        `
      );

    shader.fragmentShader = shader.fragmentShader
      .replace(
        "#include <common>",
        /* glsl */ `
        #include <common>
        varying vec3 vGrapeCol;
        varying vec2 vGrapeUv;
        varying float vIsPurple;
        varying vec3 vGrapeWorld;
        uniform vec3 uSunDir;
        uniform vec3 uSunColor;
        `
      )
      .replace(
        "#include <color_fragment>",
        /* glsl */ `
        #include <color_fragment>
        if (vGrapeUv.y < 0.12) {
          diffuseColor.rgb = vec3(0.28, 0.20, 0.12);
        } else {
          diffuseColor.rgb = vGrapeCol;
        }
        `
      )
      .replace(
        "#include <dithering_fragment>",
        /* glsl */ `
        #include <dithering_fragment>
        if (vGrapeUv.y >= 0.12) {
          vec3 vDir = normalize(cameraPosition - vGrapeWorld);
          // Waxy pruinose lavender-silver rim bloom on Aminea purple grapes + translucent amber glow on Apiana!
          float rim = pow(1.0 - abs(dot(normalize(vNormal), vec3(0.0, 0.0, 1.0))), 1.8);
          vec3 pruinose = mix(vec3(0.95, 0.85, 0.55), vec3(0.68, 0.62, 0.78), vIsPurple);
          gl_FragColor.rgb = mix(gl_FragColor.rgb, pruinose * 0.55 + gl_FragColor.rgb * 0.6, rim * 0.34);

          float trans = pow(clamp(dot(-vDir, normalize(uSunDir)), 0.0, 1.0), 2.2);
          gl_FragColor.rgb += uSunColor * trans * mix(0.26, 0.10, vIsPurple);
        }
        gl_FragColor.a = 0.25;
        `
      );
  };

  const grapeInst = new THREE.InstancedMesh(grapeGeo, grapeMat, grapeAlloc);
  grapeInst.count = grapeClusterSpecs.length;
  grapeInst.castShadow = true;
  grapeInst.receiveShadow = true;
  grapeInst.frustumCulled = false;

  for (let i = 0; i < grapeClusterSpecs.length; i++) {
    const gc = grapeClusterSpecs[i];
    TEMP_EULER.set(gc.tiltX, gc.yaw, gc.tiltZ, "YXZ");
    TEMP_QUAT.setFromEuler(TEMP_EULER);
    TEMP_POS.set(gc.x, gc.y, gc.z);
    TEMP_SCALE.set(gc.scale, gc.scale, gc.scale);
    TEMP_MAT4.compose(TEMP_POS, TEMP_QUAT, TEMP_SCALE);
    grapeInst.setMatrixAt(i, TEMP_MAT4);

    aGrapeCol[i * 3 + 0] = gc.color.r;
    aGrapeCol[i * 3 + 1] = gc.color.g;
    aGrapeCol[i * 3 + 2] = gc.color.b;
    aGrapeMeta[i * 2 + 0] = gc.phase;
    aGrapeMeta[i * 2 + 1] = gc.isPurple;
  }
  grapeGeo.setAttribute("aGrapeCol", new THREE.InstancedBufferAttribute(aGrapeCol, 3));
  grapeGeo.setAttribute("aGrapeMeta", new THREE.InstancedBufferAttribute(aGrapeMeta, 2));
  grapeInst.instanceMatrix.needsUpdate = true;
  disposables.push(grapeGeo, grapeMat);
  group.add(grapeInst);

  scene.add(group);

  // ==========================================================================
  // LIVE PER-FRAME UPDATE & CLEAN DISPOSAL
  // ==========================================================================
  function update(
    elapsed: number,
    windStrength: number,
    atmo: AtmosphereState,
    pondSwimmers?: PondSwimmerRipple[]
  ): void {
    if (!pondCarvedIntoTerrain) {
      pondCarvedIntoTerrain = carvePondBasinIntoTerrain(scene);
    }

    uTime.value = elapsed;
    uWind.value = windStrength;
    uSunDir.value.copy(atmo.sunDirection);
    uSunColor.value.copy(atmo.sunColor);
    uSkyTop.value.copy(atmo.skyTopColor);
    uSkyHorizon.value.copy(atmo.skyHorizonColor);
    uSunIntensity.value = atmo.sunIntensity;

    const count = pondSwimmers ? Math.min(8, pondSwimmers.length) : 0;
    for (let i = 0; i < 8; i++) {
      if (i < count && pondSwimmers) {
        const sw = pondSwimmers[i];
        const prev = prevSwimmerPos[i];
        if (prev.valid) {
          const dx = sw.x - prev.x;
          const dz = sw.z - prev.z;
          const dLen = Math.hypot(dx, dz);
          if (dLen > 0.0005 && dLen < 0.8) {
            swimmerDirs[i]
              .set(
                swimmerDirs[i].x * 0.72 + (dx / dLen) * 0.28,
                swimmerDirs[i].y * 0.72 + (dz / dLen) * 0.28
              )
              .normalize();
          }
        }
        prev.x = sw.x;
        prev.z = sw.z;
        prev.valid = true;
        swimmerVecs[i].set(sw.x, sw.z, sw.speed, 1.0);
      } else {
        prevSwimmerPos[i].valid = false;
        swimmerVecs[i].set(0, 0, 0, 0);
      }
    }
  }

  function dispose(): void {
    scene.remove(group);
    for (const item of disposables) {
      item.dispose();
    }
  }

  return { group, update, dispose };
}

function smoothstepLocal(edge0: number, edge1: number, x: number): number {
  const t = clamp01((x - edge0) / (edge1 - edge0));
  return t * t * (3.0 - 2.0 * t);
}
