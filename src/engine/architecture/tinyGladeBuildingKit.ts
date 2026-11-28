import * as THREE from "three";
import { mulberry32 } from "../../scene/noise";
import {
  getCultureTheme,
  type CultureId,
  type CultureThemeSpec,
  type RoofStyleId,
} from "../types/cultureTheme";

export type CulturalBuildingKind =
  | "house"
  | "courtyard_dwelling"
  | "tenement"
  | "workshop"
  | "warehouse"
  | "granary"
  | "market_hall"
  | "caravanserai"
  | "civic_hall"
  | "temple_monument"
  | "gatehouse"
  | "quay_boathouse"
  | "kiln_foundry"
  | "assembly_shed";

export type DoorSideId = "south" | "north" | "east" | "west";

export interface CulturalBuildingSpec {
  width: number;
  depth: number;
  height: number;
  kind: CulturalBuildingKind;
  cultureId?: CultureId;
  seed?: number;
  stories?: number;
  hasAwning?: boolean;
  hasChimney?: boolean;
  doorSide?: DoorSideId;
  timeOfDay?: number;
}

export interface CulturalBuildingFootprintBox {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  maxY: number;
}

export interface CulturalBuildingResult {
  group: THREE.Group;
  doorwayAnchor: [number, number, number];
  chimneyAnchor: [number, number, number] | null;
  lanternAnchors: [number, number, number][];
  footprintBox: CulturalBuildingFootprintBox;
  updateTimeOfDay: (timeOfDay: number) => void;
  dispose: () => void;
}

const MAT_PLASTER = 0.0;
const MAT_STONE_BRICK = 1.0;
const MAT_ROOF = 2.0;
const MAT_TIMBER = 3.0;
const MAT_CLOTH = 4.0;
const MAT_METAL = 5.0;

interface MeshAccumulator {
  positions: number[];
  normals: number[];
  colors: number[];
  meta: number[];
  indices: number[];
}

function createAccumulator(): MeshAccumulator {
  return {
    positions: [],
    normals: [],
    colors: [],
    meta: [],
    indices: [],
  };
}

const tmpEdgeA = new THREE.Vector3();
const tmpEdgeB = new THREE.Vector3();
const tmpNorm = new THREE.Vector3();
const tmpColor = new THREE.Color();

function pushQuad(
  acc: MeshAccumulator,
  p0: [number, number, number],
  p1: [number, number, number],
  p2: [number, number, number],
  p3: [number, number, number],
  color: THREE.Color,
  edgeMasks: [number, number, number, number],
  matKind: number,
  pieceHash: number
): void {
  tmpEdgeA.set(p1[0] - p0[0], p1[1] - p0[1], p1[2] - p0[2]);
  tmpEdgeB.set(p3[0] - p0[0], p3[1] - p0[1], p3[2] - p0[2]);
  tmpNorm.crossVectors(tmpEdgeA, tmpEdgeB);
  if (tmpNorm.lengthSq() > 1e-12) {
    tmpNorm.normalize();
  } else {
    tmpNorm.set(0, 1, 0);
  }

  const baseIdx = acc.positions.length / 3;
  const pts = [p0, p1, p2, p3];
  for (let i = 0; i < 4; i++) {
    const pt = pts[i];
    acc.positions.push(pt[0], pt[1], pt[2]);
    acc.normals.push(tmpNorm.x, tmpNorm.y, tmpNorm.z);
    acc.colors.push(color.r, color.g, color.b);
    acc.meta.push(edgeMasks[i], matKind, pieceHash);
  }
  acc.indices.push(
    baseIdx + 0,
    baseIdx + 1,
    baseIdx + 2,
    baseIdx + 0,
    baseIdx + 2,
    baseIdx + 3
  );
}

function pushTriangle(
  acc: MeshAccumulator,
  p0: [number, number, number],
  p1: [number, number, number],
  p2: [number, number, number],
  color: THREE.Color,
  edgeMask: number,
  matKind: number,
  pieceHash: number
): void {
  tmpEdgeA.set(p1[0] - p0[0], p1[1] - p0[1], p1[2] - p0[2]);
  tmpEdgeB.set(p2[0] - p0[0], p2[1] - p0[1], p2[2] - p0[2]);
  tmpNorm.crossVectors(tmpEdgeA, tmpEdgeB);
  if (tmpNorm.lengthSq() > 1e-12) {
    tmpNorm.normalize();
  } else {
    tmpNorm.set(0, 1, 0);
  }

  const baseIdx = acc.positions.length / 3;
  const pts = [p0, p1, p2];
  for (let i = 0; i < 3; i++) {
    const pt = pts[i];
    acc.positions.push(pt[0], pt[1], pt[2]);
    acc.normals.push(tmpNorm.x, tmpNorm.y, tmpNorm.z);
    acc.colors.push(color.r, color.g, color.b);
    acc.meta.push(edgeMask, matKind, pieceHash);
  }
  acc.indices.push(baseIdx, baseIdx + 1, baseIdx + 2);
}

/**
 * Appends a Tiny Glade chamfer-edged box with subtle corner bevel lighting (`edgeMask = 1.0`
 * along outer edges, `0.2` across broad faces) in local space, rotated around Y by `yaw`.
 */
function appendStylizedBox(
  acc: MeshAccumulator,
  cx: number,
  cy: number,
  cz: number,
  sx: number,
  sy: number,
  sz: number,
  colorHex: string,
  matKind: number,
  pieceHash: number,
  yaw = 0,
  edgeAccent = 0.85,
  colorJitter = 0
): void {
  tmpColor.set(colorHex);
  if (colorJitter !== 0) {
    tmpColor.offsetHSL(0, 0, colorJitter);
  }

  const hx = sx * 0.5;
  const hy = sy * 0.5;
  const hz = sz * 0.5;
  const cosY = Math.cos(yaw);
  const sinY = Math.sin(yaw);

  const xf = (lx: number, ly: number, lz: number): [number, number, number] => [
    cx + lx * cosY + lz * sinY,
    cy + ly,
    cz - lx * sinY + lz * cosY,
  ];

  const em: [number, number, number, number] = [
    edgeAccent,
    edgeAccent,
    edgeAccent,
    edgeAccent,
  ];

  // +Z Front
  pushQuad(
    acc,
    xf(-hx, -hy, hz),
    xf(hx, -hy, hz),
    xf(hx, hy, hz),
    xf(-hx, hy, hz),
    tmpColor,
    em,
    matKind,
    pieceHash
  );
  // -Z Back
  pushQuad(
    acc,
    xf(hx, -hy, -hz),
    xf(-hx, -hy, -hz),
    xf(-hx, hy, -hz),
    xf(hx, hy, -hz),
    tmpColor,
    em,
    matKind,
    pieceHash
  );
  // +X Right
  pushQuad(
    acc,
    xf(hx, -hy, hz),
    xf(hx, -hy, -hz),
    xf(hx, hy, -hz),
    xf(hx, hy, hz),
    tmpColor,
    em,
    matKind,
    pieceHash
  );
  // -X Left
  pushQuad(
    acc,
    xf(-hx, -hy, -hz),
    xf(-hx, -hy, hz),
    xf(-hx, hy, hz),
    xf(-hx, hy, -hz),
    tmpColor,
    em,
    matKind,
    pieceHash
  );
  // +Y Top
  pushQuad(
    acc,
    xf(-hx, hy, hz),
    xf(hx, hy, hz),
    xf(hx, hy, -hz),
    xf(-hx, hy, -hz),
    tmpColor,
    [1, 1, 1, 1],
    matKind,
    pieceHash
  );
  // -Y Bottom
  pushQuad(
    acc,
    xf(-hx, -hy, -hz),
    xf(hx, -hy, -hz),
    xf(hx, -hy, hz),
    xf(-hx, -hy, hz),
    tmpColor,
    [0.2, 0.2, 0.2, 0.2],
    matKind,
    pieceHash
  );
}

/**
 * Appends the main tapered, softly bellied Tiny Glade plaster/masonry building core
 * (`y = -0.18` foundation skirt up to `y = wallH`), ensuring slopes never expose a gap.
 */
function appendTaperedWallBody(
  acc: MeshAccumulator,
  width: number,
  depth: number,
  wallH: number,
  taperRatio: number,
  wallHex: string,
  seedHash: number
): void {
  const segsY = 5;
  const segsH = 6;
  const yMin = -0.18;
  const baseColor = new THREE.Color(wallHex);

  const evalWallPt = (
    u: number,
    v: number,
    face: "pz" | "nz" | "px" | "nx"
  ): [number, number, number] => {
    const y = yMin + (wallH - yMin) * v;
    const vAboveGround = Math.max(0, y / Math.max(0.5, wallH));
    const taper = 1.0 - taperRatio * vAboveGround;
    const belly = Math.sin(vAboveGround * Math.PI) * 0.008;
    const hw = width * 0.5 * taper + belly;
    const hd = depth * 0.5 * taper + belly;
    const s = u * 2.0 - 1.0;

    switch (face) {
      case "pz":
        return [s * hw, y, hd];
      case "nz":
        return [-s * hw, y, -hd];
      case "px":
        return [hw, y, -s * hd];
      case "nx":
        return [-hw, y, s * hd];
    }
  };

  const faces: readonly ("pz" | "nz" | "px" | "nx")[] = ["pz", "nz", "px", "nx"];
  for (let f = 0; f < faces.length; f++) {
    const face = faces[f];
    for (let iy = 0; iy < segsY; iy++) {
      const v0 = iy / segsY;
      const v1 = (iy + 1) / segsY;
      for (let ix = 0; ix < segsH; ix++) {
        const u0 = ix / segsH;
        const u1 = (ix + 1) / segsH;
        const e0 = ix === 0 || ix === segsH ? 0.65 : 0.08;
        const e1 = ix + 1 === segsH ? 0.65 : 0.08;
        pushQuad(
          acc,
          evalWallPt(u0, v0, face),
          evalWallPt(u1, v0, face),
          evalWallPt(u1, v1, face),
          evalWallPt(u0, v1, face),
          baseColor,
          [e0, e1, e1, e0],
          MAT_PLASTER,
          seedHash
        );
      }
    }
  }

  // Cap top ceiling slab at wallH so open flat/sawtooth roofs are watertight
  const topTaper = 1.0 - taperRatio;
  const topHw = width * 0.5 * topTaper;
  const topHd = depth * 0.5 * topTaper;
  pushQuad(
    acc,
    [-topHw, wallH, topHd],
    [topHw, wallH, topHd],
    [topHw, wallH, -topHd],
    [-topHw, wallH, -topHd],
    baseColor,
    [0.5, 0.5, 0.5, 0.5],
    MAT_PLASTER,
    seedHash
  );
}

function buildBufferGeometry(acc: MeshAccumulator): THREE.BufferGeometry {
  const geo = new THREE.BufferGeometry();
  geo.setAttribute(
    "position",
    new THREE.Float32BufferAttribute(acc.positions, 3)
  );
  geo.setAttribute("normal", new THREE.Float32BufferAttribute(acc.normals, 3));
  geo.setAttribute("color", new THREE.Float32BufferAttribute(acc.colors, 3));
  geo.setAttribute(
    "aBuildingMeta",
    new THREE.Float32BufferAttribute(acc.meta, 3)
  );
  geo.setIndex(acc.indices);
  return geo;
}

function createCulturalGouacheMaterial(
  foundationContactHex: string,
  wallHeight: number
): THREE.MeshStandardMaterial {
  const plumLinear = new THREE.Color(foundationContactHex);
  const mat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.9,
    metalness: 0.04,
  });

  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uFoundationCol = { value: plumLinear };
    shader.uniforms.uWallHeight = { value: Math.max(1.5, wallHeight) };

    shader.vertexShader = shader.vertexShader
      .replace(
        "#include <common>",
        /* glsl */ `
        #include <common>
        attribute vec3 aBuildingMeta;
        varying vec3 vBuildingMeta;
        varying vec3 vLocalBldPos;
        varying vec3 vWorldBldPos;
        `
      )
      .replace(
        "#include <begin_vertex>",
        /* glsl */ `
        #include <begin_vertex>
        vBuildingMeta = aBuildingMeta;
        vLocalBldPos = position;
        vWorldBldPos = (modelMatrix * vec4(position, 1.0)).xyz;
        `
      );

    shader.fragmentShader = shader.fragmentShader
      .replace(
        "#include <common>",
        /* glsl */ `
        #include <common>
        uniform vec3 uFoundationCol;
        uniform float uWallHeight;
        varying vec3 vBuildingMeta;
        varying vec3 vLocalBldPos;
        varying vec3 vWorldBldPos;

        float bldHash3(vec3 p) {
          p = fract(p * 0.3183099 + vec3(0.11, 0.23, 0.37));
          p *= 17.0;
          return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
        }

        float bldNoise3(vec3 x) {
          vec3 i = floor(x);
          vec3 f = fract(x);
          f = f * f * (3.0 - 2.0 * f);
          return mix(
            mix(mix(bldHash3(i + vec3(0,0,0)), bldHash3(i + vec3(1,0,0)), f.x),
                mix(bldHash3(i + vec3(0,1,0)), bldHash3(i + vec3(1,1,0)), f.x), f.y),
            mix(mix(bldHash3(i + vec3(0,0,1)), bldHash3(i + vec3(1,0,1)), f.x),
                mix(bldHash3(i + vec3(0,1,1)), bldHash3(i + vec3(1,1,1)), f.x), f.y),
            f.z
          );
        }

        float bldFbm(vec3 p) {
          return bldNoise3(p) * 0.55 + bldNoise3(p * 2.13 + 4.7) * 0.30 + bldNoise3(p * 4.41 + 9.3) * 0.15;
        }
        `
      )
      .replace(
        "#include <color_fragment>",
        /* glsl */ `
        #include <color_fragment>
        float edgeMask = clamp(vBuildingMeta.x, 0.0, 1.0);
        float matKind = vBuildingMeta.y;
        float pieceHash = vBuildingMeta.z;
        vec3 pNoise = vWorldBldPos + vec3(pieceHash * 19.3, pieceHash * 7.1, pieceHash * 13.7);

        if (matKind < 0.5) {
          // Silky limewash/earth plaster clouding + rising damp (zero cellular Voronoi craters!)
          float cloud = bldFbm(pNoise * 0.85);
          diffuseColor.rgb *= (0.93 + 0.14 * cloud);
          float damp = 1.0 - smoothstep(0.05, 0.52, vLocalBldPos.y);
          diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * 0.80, damp * 0.45);
          float subEave = smoothstep(uWallHeight - 0.45, uWallHeight, vLocalBldPos.y);
          diffuseColor.rgb *= (1.0 - subEave * 0.12);
        } else if (matKind < 1.5) {
          // Dressed stone/brick mineral grain + sunlit hand-chiseled arris highlight
          float grain = bldFbm(pNoise * 3.2);
          diffuseColor.rgb *= (0.91 + 0.16 * grain);
          diffuseColor.rgb += vec3(0.065, 0.058, 0.048) * edgeMask;
        } else if (matKind < 2.5) {
          // Kiln-varied clay tile / slate / thatch roof weather streaks
          float streak = bldFbm(vec3(pNoise.x * 2.4, pNoise.y * 5.2, pNoise.z * 2.4));
          diffuseColor.rgb *= (0.90 + 0.18 * streak);
          diffuseColor.rgb += vec3(0.045, 0.04, 0.032) * edgeMask;
        } else if (matKind < 3.5) {
          // Stretched wood-fiber timber grain
          float wood = bldFbm(vec3(pNoise.x * 6.0, pNoise.y * 1.4, pNoise.z * 6.0));
          diffuseColor.rgb *= (0.88 + 0.22 * wood);
          diffuseColor.rgb += vec3(0.05, 0.042, 0.032) * edgeMask;
        } else if (matKind < 4.5) {
          // Woven cloth awning dabs
          float weave = bldNoise3(pNoise * 14.0);
          diffuseColor.rgb *= (0.94 + 0.12 * weave);
        }

        // Signature Tiny Glade #3b263e plum foundation contact shading near ground y = 0
        float groundContact = 1.0 - smoothstep(-0.02, 0.58, vLocalBldPos.y);
        diffuseColor.rgb = mix(diffuseColor.rgb, uFoundationCol * 0.65 + diffuseColor.rgb * 0.35, groundContact * 0.48);
        `
      )
      .replace(
        "#include <roughnessmap_fragment>",
        /* glsl */ `
        #include <roughnessmap_fragment>
        if (vBuildingMeta.y > 4.5) {
          roughnessFactor = 0.56;
        }
        `
      );
  };

  return mat;
}

/**
 * Tamed Tiny Glade Dusk-Only Window Shader:
 * Dark muted slate-plum glass all Morning, Midday & Sunset (`timeOfDay <= 0.80`);
 * warms softly to cozy non-blooming honey-ochre ONLY at Dusk (`timeOfDay > 0.80`)!
 */
function createDuskOnlyWindowMaterial(
  uTimeOfDay: { value: number }
): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTimeOfDay,
    },
    vertexShader: /* glsl */ `
      attribute vec3 aBuildingMeta;
      varying float vLitFlag;
      varying vec2 vPaneUv;
      void main() {
        vLitFlag = aBuildingMeta.z;
        vPaneUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTimeOfDay;
      varying float vLitFlag;
      varying vec2 vPaneUv;
      void main() {
        vec3 dayGlass = pow(vec3(46.0, 42.0, 58.0) / 255.0, vec3(2.2));
        vec3 skySheen = pow(vec3(92.0, 96.0, 128.0) / 255.0, vec3(2.2));
        float diag = clamp(vPaneUv.y * 0.65 + vPaneUv.x * 0.35, 0.0, 1.0);
        vec3 glassCol = mix(dayGlass, skySheen, diag * 0.42);

        // Subtle diamond/mullion leaded lattice shadow
        float leadA = abs(fract((vPaneUv.x + vPaneUv.y) * 3.0) - 0.5);
        float leadB = abs(fract((vPaneUv.x - vPaneUv.y) * 3.0) - 0.5);
        float leadLine = 1.0 - smoothstep(0.03, 0.07, min(leadA, leadB));
        glassCol *= (1.0 - leadLine * 0.38);

        // Warm honey-ochre glow strictly at Dusk/Night (uTimeOfDay > 0.80) on ~68% of panes
        float duskFactor = smoothstep(0.80, 0.88, uTimeOfDay) * step(0.32, vLitFlag);
        vec3 hearthGlow = pow(vec3(218.0, 154.0, 74.0) / 255.0, vec3(2.2)) * 0.86;
        hearthGlow *= (1.0 - leadLine * 0.32);
        vec3 finalCol = mix(glassCol, hearthGlow, duskFactor);

        gl_FragColor = vec4(finalCol, 1.0);
      }
    `,
  });
}

function appendPitchedOrCurvedRoof(
  acc: MeshAccumulator,
  width: number,
  depth: number,
  wallH: number,
  overhang: number,
  pitchDeg: number,
  sagM: number,
  primaryHex: string,
  secondaryHex: string,
  timberHex: string,
  curvedEaves: boolean,
  rng: () => number
): number {
  const halfSpanX = width * 0.5 + overhang;
  const halfSpanZ = depth * 0.5 + overhang;
  const ridgeAlongX = width >= depth;
  const runHalf = ridgeAlongX ? halfSpanZ : halfSpanX;
  const lenHalf = ridgeAlongX ? halfSpanX : halfSpanZ;
  const ridgeRise = Math.max(0.55, Math.tan((pitchDeg * Math.PI) / 180) * runHalf);

  const uSegs = 8;
  const vSegs = 5;

  const evalRoofSurface = (
    side: -1 | 1,
    uAlong: number,
    vSlope: number
  ): [number, number, number] => {
    // uAlong in [-1, 1] along ridge; vSlope in [0 = eave, 1 = ridge]
    const sag = -sagM * (1.0 - uAlong * uAlong);
    let yProfile = vSlope * ridgeRise + sag;
    let cornerLift = 0;
    if (curvedEaves) {
      // Authentic juzhe concave roof curve + subtle upturned corner eaves
      yProfile = Math.pow(vSlope, 1.38) * ridgeRise + sag;
      cornerLift =
        Math.pow(Math.abs(uAlong), 2.6) * (1.0 - vSlope) * 0.22;
    }
    const y = wallH + yProfile + cornerLift;
    const across = side * runHalf * (1.0 - vSlope);
    const along = uAlong * lenHalf;
    return ridgeAlongX ? [along, y, across] : [across, y, along];
  };

  for (const side of [-1, 1] as const) {
    for (let iu = 0; iu < uSegs; iu++) {
      const u0 = (iu / uSegs) * 2.0 - 1.0;
      const u1 = ((iu + 1) / uSegs) * 2.0 - 1.0;
      for (let iv = 0; iv < vSegs; iv++) {
        const v0 = iv / vSegs;
        const v1 = (iv + 1) / vSegs;
        const hash = rng();
        const c = new THREE.Color(hash > 0.42 ? primaryHex : secondaryHex);
        c.offsetHSL(0, 0, (hash - 0.5) * 0.05);

        const p00 = evalRoofSurface(side, u0, v0);
        const p10 = evalRoofSurface(side, u1, v0);
        const p11 = evalRoofSurface(side, u1, v1);
        const p01 = evalRoofSurface(side, u0, v1);

        // Ensure outward (+Y) normal on both slopes
        const flip = ridgeAlongX ? side > 0 : side < 0;
        const eaveMask = iv === 0 ? 0.95 : 0.25;
        if (flip) {
          pushQuad(
            acc,
            p10,
            p00,
            p01,
            p11,
            c,
            [eaveMask, eaveMask, 0.4, 0.4],
            MAT_ROOF,
            hash
          );
        } else {
          pushQuad(
            acc,
            p00,
            p10,
            p11,
            p01,
            c,
            [eaveMask, eaveMask, 0.4, 0.4],
            MAT_ROOF,
            hash
          );
        }
      }
    }
  }

  // Gable triangular tympanum walls closing both ends cleanly
  const gableTaper = 0.985;
  const gHalfRun = (ridgeAlongX ? depth : width) * 0.5 * gableTaper;
  const gHalfLen = (ridgeAlongX ? width : depth) * 0.5 * gableTaper;
  const gableCol = new THREE.Color(secondaryHex).lerp(new THREE.Color("#dfd4c0"), 0.55);

  for (const endSign of [-1, 1] as const) {
    const posCoord = endSign * gHalfLen;
    if (ridgeAlongX) {
      const a: [number, number, number] = [posCoord, wallH, -gHalfRun];
      const b: [number, number, number] = [posCoord, wallH, gHalfRun];
      const apex: [number, number, number] = [posCoord, wallH + ridgeRise, 0];
      if (endSign > 0) {
        pushTriangle(acc, b, a, apex, gableCol, 0.35, MAT_PLASTER, rng());
      } else {
        pushTriangle(acc, a, b, apex, gableCol, 0.35, MAT_PLASTER, rng());
      }
    } else {
      const a: [number, number, number] = [-gHalfRun, wallH, posCoord];
      const b: [number, number, number] = [gHalfRun, wallH, posCoord];
      const apex: [number, number, number] = [0, wallH + ridgeRise, posCoord];
      if (endSign > 0) {
        pushTriangle(acc, a, b, apex, gableCol, 0.35, MAT_PLASTER, rng());
      } else {
        pushTriangle(acc, b, a, apex, gableCol, 0.35, MAT_PLASTER, rng());
      }
    }
  }

  // Sculpted ridge crest beam + eave fascia rafters
  if (ridgeAlongX) {
    appendStylizedBox(
      acc,
      0,
      wallH + ridgeRise + 0.04,
      0,
      lenHalf * 2.02,
      0.13,
      0.16,
      secondaryHex,
      MAT_ROOF,
      rng()
    );
    for (let r = -3; r <= 3; r++) {
      const rx = (r / 3.2) * lenHalf;
      appendStylizedBox(
        acc,
        rx,
        wallH - 0.04,
        0,
        0.1,
        0.1,
        runHalf * 2.02,
        timberHex,
        MAT_TIMBER,
        rng()
      );
    }
  } else {
    appendStylizedBox(
      acc,
      0,
      wallH + ridgeRise + 0.04,
      0,
      0.16,
      0.13,
      lenHalf * 2.02,
      secondaryHex,
      MAT_ROOF,
      rng()
    );
    for (let r = -3; r <= 3; r++) {
      const rz = (r / 3.2) * lenHalf;
      appendStylizedBox(
        acc,
        0,
        wallH - 0.04,
        rz,
        runHalf * 2.02,
        0.1,
        0.1,
        timberHex,
        MAT_TIMBER,
        rng()
      );
    }
  }

  return wallH + ridgeRise + 0.12;
}

function appendCulturalRoof(
  acc: MeshAccumulator,
  spec: CulturalBuildingSpec,
  theme: CultureThemeSpec,
  rng: () => number
): number {
  const { width, depth, height: wallH, kind } = spec;
  const arch = theme.architecture;
  const style: RoofStyleId =
    kind === "assembly_shed" && theme.id === "postwar_japanese"
      ? "sawtooth_northlight"
      : arch.roofStyle;

  switch (style) {
    case "terracotta_tegulae":
      return appendPitchedOrCurvedRoof(
        acc,
        width,
        depth,
        wallH,
        arch.eaveOverhangM,
        arch.roofPitchDeg,
        arch.ridgeSagM,
        arch.roofPrimaryHex,
        arch.roofSecondaryHex,
        arch.timberHex,
        false,
        rng
      );

    case "curved_grey_tile":
      return appendPitchedOrCurvedRoof(
        acc,
        width,
        depth,
        wallH,
        arch.eaveOverhangM,
        arch.roofPitchDeg,
        arch.ridgeSagM,
        arch.roofPrimaryHex,
        arch.roofSecondaryHex,
        arch.timberHex,
        true,
        rng
      );

    case "stepped_brick_gable": {
      const topY = appendPitchedOrCurvedRoof(
        acc,
        width,
        depth,
        wallH,
        arch.eaveOverhangM * 0.65,
        arch.roofPitchDeg,
        arch.ridgeSagM,
        arch.roofPrimaryHex,
        arch.roofSecondaryHex,
        arch.timberHex,
        false,
        rng
      );
      // Add authentic Hanseatic / Dutch stepped brick Treppengiebel / trapgevel tiers at front & back
      const steps = 5;
      const gableRise = topY - wallH + 0.18;
      for (const zSign of [-1, 1] as const) {
        const gz = zSign * (depth * 0.5 - 0.08);
        for (let s = 0; s < steps; s++) {
          const frac = s / steps;
          const tierW = width * (1.0 - frac * 0.82);
          const tierH = gableRise / steps + 0.08;
          const tierY = wallH + frac * gableRise + tierH * 0.4;
          appendStylizedBox(
            acc,
            0,
            tierY,
            gz,
            tierW,
            tierH,
            0.26,
            arch.ashlarStoneHexes[0],
            MAT_STONE_BRICK,
            rng()
          );
          // Stone coping cap on each step
          appendStylizedBox(
            acc,
            0,
            tierY + tierH * 0.5 + 0.03,
            gz,
            tierW + 0.06,
            0.06,
            0.3,
            arch.quoinHex,
            MAT_STONE_BRICK,
            rng()
          );
        }
      }
      // Projecting upper-gable timber hoist beam (Luken cathead) on warehouses & workshops
      if (kind === "warehouse" || kind === "workshop" || kind === "granary") {
        appendStylizedBox(
          acc,
          0,
          topY - 0.22,
          depth * 0.5 + 0.42,
          0.14,
          0.14,
          0.95,
          arch.timberHex,
          MAT_TIMBER,
          rng()
        );
      }
      return topY + 0.25;
    }

    case "flat_mud_terrace":
    case "glazed_crenellated": {
      const parapetH = style === "glazed_crenellated" ? 0.52 : 0.36;
      const wallThick = 0.24;
      const topW = width * (1.0 - arch.wallTaperRatio);
      const topD = depth * (1.0 - arch.wallTaperRatio);

      // Flat plastered mud/earth terrace deck
      appendStylizedBox(
        acc,
        0,
        wallH + 0.06,
        0,
        topW - 0.08,
        0.12,
        topD - 0.08,
        arch.roofPrimaryHex,
        MAT_ROOF,
        rng()
      );

      // Perimeter parapet walls
      const pHex =
        style === "glazed_crenellated" ? arch.roofSecondaryHex : arch.wallPlasterHex;
      appendStylizedBox(
        acc,
        0,
        wallH + parapetH * 0.5,
        topD * 0.5 - wallThick * 0.5,
        topW,
        parapetH,
        wallThick,
        pHex,
        MAT_STONE_BRICK,
        rng()
      );
      appendStylizedBox(
        acc,
        0,
        wallH + parapetH * 0.5,
        -topD * 0.5 + wallThick * 0.5,
        topW,
        parapetH,
        wallThick,
        pHex,
        MAT_STONE_BRICK,
        rng()
      );
      appendStylizedBox(
        acc,
        topW * 0.5 - wallThick * 0.5,
        wallH + parapetH * 0.5,
        0,
        wallThick,
        parapetH,
        topD,
        pHex,
        MAT_STONE_BRICK,
        rng()
      );
      appendStylizedBox(
        acc,
        -topW * 0.5 + wallThick * 0.5,
        wallH + parapetH * 0.5,
        0,
        wallThick,
        parapetH,
        topD,
        pHex,
        MAT_STONE_BRICK,
        rng()
      );

      // Projecting palm/sycamore roof joist ends below parapet
      const joistCount = Math.max(3, Math.floor(topW / 0.95));
      for (let j = 0; j < joistCount; j++) {
        const jx = -topW * 0.4 + (j / Math.max(1, joistCount - 1)) * (topW * 0.8);
        appendStylizedBox(
          acc,
          jx,
          wallH - 0.16,
          0,
          0.11,
          0.11,
          topD + 0.34,
          arch.timberHex,
          MAT_TIMBER,
          rng()
        );
      }

      if (style === "glazed_crenellated") {
        // Stepped Neo-Babylonian merlons along front & back parapets
        const merlons = Math.max(3, Math.floor(topW / 1.15));
        for (let m = 0; m < merlons; m++) {
          const mx =
            -topW * 0.42 + (m / Math.max(1, merlons - 1)) * (topW * 0.84);
          for (const zs of [-1, 1] as const) {
            appendStylizedBox(
              acc,
              mx,
              wallH + parapetH + 0.16,
              zs * (topD * 0.5 - wallThick * 0.5),
              0.44,
              0.32,
              wallThick,
              arch.roofPrimaryHex,
              MAT_STONE_BRICK,
              rng()
            );
          }
        }
        return wallH + parapetH + 0.34;
      }

      return wallH + parapetH;
    }

    case "mudbrick_vault": {
      // Parapet collar + series of warm domed/vaulted roof bays (+ pishtaq portal on civic/caravanserai)
      const topW = width * (1.0 - arch.wallTaperRatio);
      const topD = depth * (1.0 - arch.wallTaperRatio);
      appendStylizedBox(
        acc,
        0,
        wallH + 0.14,
        0,
        topW + 0.06,
        0.28,
        topD + 0.06,
        arch.quoinHex,
        MAT_STONE_BRICK,
        rng()
      );

      const baysX = Math.max(1, Math.round(topW / 3.4));
      const baysZ = Math.max(1, Math.round(topD / 3.4));
      const bayW = (topW * 0.86) / baysX;
      const bayD = (topD * 0.86) / baysZ;
      const domeRise = Math.min(1.45, Math.min(bayW, bayD) * 0.42);

      for (let bx = 0; bx < baysX; bx++) {
        for (let bz = 0; bz < baysZ; bz++) {
          const cx = -topW * 0.43 + (bx + 0.5) * bayW;
          const cz = -topD * 0.43 + (bz + 0.5) * bayD;
          // 2-tier octagonal/chamfered mudbrick/lead dome cap
          appendStylizedBox(
            acc,
            cx,
            wallH + 0.28 + domeRise * 0.32,
            cz,
            bayW * 0.82,
            domeRise * 0.55,
            bayD * 0.82,
            arch.roofPrimaryHex,
            MAT_ROOF,
            rng()
          );
          appendStylizedBox(
            acc,
            cx,
            wallH + 0.28 + domeRise * 0.72,
            cz,
            bayW * 0.54,
            domeRise * 0.45,
            bayD * 0.54,
            arch.roofSecondaryHex,
            MAT_ROOF,
            rng()
          );
        }
      }

      if (
        kind === "caravanserai" ||
        kind === "civic_hall" ||
        kind === "gatehouse" ||
        kind === "temple_monument"
      ) {
        // Elevated pointed-frame pishtaq frontispiece on +Z
        const pishW = Math.min(topW * 0.52, 3.6);
        const pishH = 1.15;
        appendStylizedBox(
          acc,
          0,
          wallH + pishH * 0.5,
          topD * 0.5 - 0.14,
          pishW,
          pishH,
          0.36,
          arch.wallPlasterHex,
          MAT_STONE_BRICK,
          rng()
        );
        appendStylizedBox(
          acc,
          0,
          wallH + pishH + 0.08,
          topD * 0.5 - 0.14,
          pishW + 0.12,
          0.16,
          0.42,
          arch.roofSecondaryHex,
          MAT_STONE_BRICK,
          rng()
        );
        return wallH + pishH + 0.2;
      }

      return wallH + 0.28 + domeRise;
    }

    case "slate_mansard": {
      // Stone cornice + steep lower mansard skirt + gentler upper hipped deck
      const cornW = width + arch.eaveOverhangM * 1.4;
      const cornD = depth + arch.eaveOverhangM * 1.4;
      appendStylizedBox(
        acc,
        0,
        wallH + 0.08,
        0,
        cornW,
        0.18,
        cornD,
        arch.quoinHex,
        MAT_STONE_BRICK,
        rng()
      );
      const lowerH = Math.min(1.35, Math.min(width, depth) * 0.24);
      appendStylizedBox(
        acc,
        0,
        wallH + 0.16 + lowerH * 0.5,
        0,
        width * 0.92,
        lowerH,
        depth * 0.92,
        arch.roofPrimaryHex,
        MAT_ROOF,
        rng()
      );
      return appendPitchedOrCurvedRoof(
        acc,
        width * 0.88,
        depth * 0.88,
        wallH + 0.16 + lowerH,
        0.14,
        22,
        0.015,
        arch.roofSecondaryHex,
        arch.roofPrimaryHex,
        arch.timberHex,
        false,
        rng
      );
    }

    case "sawtooth_northlight": {
      // Multi-bay asymmetric factory sawtooth roof with northlight clerestory strips
      const bays = Math.max(2, Math.round(depth / 3.2));
      const bayDepth = depth / bays;
      const toothRise = Math.min(1.25, bayDepth * 0.42);
      const roofCol = new THREE.Color(arch.roofPrimaryHex);
      const fasciaCol = new THREE.Color(arch.roofSecondaryHex);
      const hw = width * 0.5 + 0.14;

      for (let b = 0; b < bays; b++) {
        const zSouth = -depth * 0.5 + (b + 1) * bayDepth;
        const zNorth = -depth * 0.5 + b * bayDepth;
        const hash = rng();

        // Gentle south-sloping corrugated deck from north ridge (zNorth, wallH+toothRise) down to zSouth (wallH+0.12)
        pushQuad(
          acc,
          [-hw, wallH + 0.12, zSouth],
          [hw, wallH + 0.12, zSouth],
          [hw, wallH + toothRise, zNorth + 0.18],
          [-hw, wallH + toothRise, zNorth + 0.18],
          roofCol,
          [0.8, 0.8, 0.9, 0.9],
          MAT_ROOF,
          hash
        );
        // Steep northlight clerestory frame facing -Z
        pushQuad(
          acc,
          [hw, wallH + 0.12, zNorth],
          [-hw, wallH + 0.12, zNorth],
          [-hw, wallH + toothRise, zNorth + 0.18],
          [hw, wallH + toothRise, zNorth + 0.18],
          fasciaCol,
          [0.9, 0.9, 0.9, 0.9],
          MAT_METAL,
          hash
        );
        // End-wall sawtooth triangles (+X and -X)
        pushTriangle(
          acc,
          [hw - 0.06, wallH + 0.1, zSouth],
          [hw - 0.06, wallH + 0.1, zNorth],
          [hw - 0.06, wallH + toothRise, zNorth + 0.18],
          fasciaCol,
          0.5,
          MAT_PLASTER,
          hash
        );
        pushTriangle(
          acc,
          [-hw + 0.06, wallH + 0.1, zNorth],
          [-hw + 0.06, wallH + 0.1, zSouth],
          [-hw + 0.06, wallH + toothRise, zNorth + 0.18],
          fasciaCol,
          0.5,
          MAT_PLASTER,
          hash
        );
      }
      return wallH + toothRise + 0.08;
    }

    case "palm_thatch": {
      if (kind === "temple_monument" || kind === "civic_hall") {
        // Mesoamerican stepped talud-tablero masonry roof-comb (crestería) instead of thatch
        const topW = width * (1.0 - arch.wallTaperRatio);
        const topD = depth * (1.0 - arch.wallTaperRatio);
        appendStylizedBox(
          acc,
          0,
          wallH + 0.22,
          0,
          topW + 0.24,
          0.44,
          topD + 0.24,
          arch.socleHex,
          MAT_STONE_BRICK,
          rng()
        );
        appendStylizedBox(
          acc,
          0,
          wallH + 0.95,
          0,
          topW * 0.62,
          1.05,
          0.42,
          arch.wallPlasterHex,
          MAT_STONE_BRICK,
          rng()
        );
        return wallH + 1.5;
      }
      // Plump steep bundled palm-thatch pitched roof + bundled ridge pole
      const topY = appendPitchedOrCurvedRoof(
        acc,
        width,
        depth,
        wallH,
        arch.eaveOverhangM,
        arch.roofPitchDeg,
        arch.ridgeSagM,
        arch.roofPrimaryHex,
        arch.roofSecondaryHex,
        arch.timberHex,
        false,
        rng
      );
      return topY;
    }
  }
}

/**
 * Generates a complete, self-contained 4-sided Three.js Tiny Glade cultural building or
 * factory workshop with tapered matte-gouache walls, staggered corner quoins, cultural
 * roof silhouette, recessed timber doorway & stone step, Dusk-only windows & open shutters,
 * striped awning, period chimney/kiln stack, and `#3b263e` plum foundation contact shading.
 */
export function createCulturalBuildingMesh(
  spec: CulturalBuildingSpec,
  cultureThemeOrId?: CultureThemeSpec | CultureId
): CulturalBuildingResult {
  const resolvedTheme: CultureThemeSpec =
    typeof cultureThemeOrId === "string"
      ? getCultureTheme(cultureThemeOrId)
      : cultureThemeOrId ?? getCultureTheme(spec.cultureId ?? "roman");

  const width = Math.max(2.6, spec.width);
  const depth = Math.max(2.6, spec.depth);
  const wallH = Math.max(2.3, spec.height);
  const normalizedSpec: CulturalBuildingSpec = {
    ...spec,
    width,
    depth,
    height: wallH,
  };

  const seed =
    spec.seed ??
    Math.round(width * 131 + depth * 257 + wallH * 521 + resolvedTheme.id.length * 97);
  const rng = mulberry32(seed);
  const arch = resolvedTheme.architecture;

  const acc = createAccumulator();
  const windowQuads: {
    p0: [number, number, number];
    p1: [number, number, number];
    p2: [number, number, number];
    p3: [number, number, number];
    litFlag: number;
  }[] = [];

  // 1. Grounded Foundation Plinth / Socle (`y = -0.18 .. +0.34`)
  appendStylizedBox(
    acc,
    0,
    0.08,
    0,
    width + 0.14,
    0.52,
    depth + 0.14,
    arch.socleHex,
    MAT_STONE_BRICK,
    rng()
  );

  // 2. Tapered & Bellied Main Wall Core
  appendTaperedWallBody(
    acc,
    width,
    depth,
    wallH,
    arch.wallTaperRatio,
    arch.wallPlasterHex,
    rng()
  );

  // 3. Staggered Long-and-Short Dressed Corner Quoins on all 4 corners
  const quoinCourses = Math.max(4, Math.floor(wallH / 0.44));
  const courseH = (wallH - 0.34) / quoinCourses;
  const stonePalette = arch.ashlarStoneHexes;

  for (const sx of [-1, 1] as const) {
    for (const sz of [-1, 1] as const) {
      for (let c = 0; c < quoinCourses; c++) {
        const yCenter = 0.34 + (c + 0.5) * courseH;
        const taper = 1.0 - arch.wallTaperRatio * (yCenter / wallH);
        const isLongX = c % 2 === 0;
        const qxLen = isLongX ? 0.44 : 0.28;
        const qzLen = isLongX ? 0.28 : 0.44;
        const cx = sx * (width * 0.5 * taper - qxLen * 0.5 + 0.035);
        const cz = sz * (depth * 0.5 * taper - qzLen * 0.5 + 0.035);
        const hex =
          stonePalette[Math.floor(rng() * stonePalette.length)] ?? arch.quoinHex;
        appendStylizedBox(
          acc,
          cx,
          yCenter,
          cz,
          qxLen,
          courseH * 0.92,
          qzLen,
          hex,
          MAT_STONE_BRICK,
          rng(),
          0,
          0.95,
          (rng() - 0.5) * 0.04
        );
      }
    }
  }

  // Cultural horizontal masonry bands (Byzantine opus listatum, Babylonian glazed frieze, Mesoamerican tablero)
  if (
    resolvedTheme.id === "byzantine" ||
    resolvedTheme.id === "babylonian" ||
    resolvedTheme.id === "mesoamerican"
  ) {
    const bandY = wallH * 0.72;
    const taper = 1.0 - arch.wallTaperRatio * 0.72;
    const bandHex =
      resolvedTheme.id === "byzantine"
        ? "#b55d48"
        : resolvedTheme.id === "babylonian"
          ? "#29548a"
          : "#a84438";
    appendStylizedBox(
      acc,
      0,
      bandY,
      0,
      width * taper + 0.08,
      0.24,
      depth * taper + 0.08,
      bandHex,
      MAT_STONE_BRICK,
      rng()
    );
  }

  // 4. Recessed Timber Doorway, Stone Threshold Step & Lantern Bracket
  const doorSide: DoorSideId = spec.doorSide ?? "south";
  const isWidePortal =
    spec.kind === "warehouse" ||
    spec.kind === "workshop" ||
    spec.kind === "caravanserai" ||
    spec.kind === "gatehouse" ||
    spec.kind === "assembly_shed";
  const doorW = Math.min(
    (doorSide === "south" || doorSide === "north" ? width : depth) * 0.46,
    isWidePortal ? 1.85 : 1.16
  );
  const doorH = Math.min(wallH * 0.74, isWidePortal ? 2.45 : 2.08);

  let doorYaw = 0;
  let doorFaceDist = depth * 0.5;
  let doorwayAnchor: [number, number, number] = [0, 0, depth * 0.5 + 0.48];
  if (doorSide === "north") {
    doorYaw = Math.PI;
    doorFaceDist = depth * 0.5;
    doorwayAnchor = [0, 0, -(depth * 0.5 + 0.48)];
  } else if (doorSide === "east") {
    doorYaw = Math.PI * 0.5;
    doorFaceDist = width * 0.5;
    doorwayAnchor = [width * 0.5 + 0.48, 0, 0];
  } else if (doorSide === "west") {
    doorYaw = -Math.PI * 0.5;
    doorFaceDist = width * 0.5;
    doorwayAnchor = [-(width * 0.5 + 0.48), 0, 0];
  }

  const doorCos = Math.cos(doorYaw);
  const doorSin = Math.sin(doorYaw);
  const toDoorWorld = (
    lx: number,
    ly: number,
    lz: number
  ): [number, number, number] => [
    lx * doorCos + lz * doorSin,
    ly,
    -lx * doorSin + lz * doorCos,
  ];

  // Stone threshold step grounded cleanly down to y = -0.12
  const [stepX, stepY, stepZ] = toDoorWorld(0, 0.06, doorFaceDist + 0.22);
  appendStylizedBox(
    acc,
    stepX,
    stepY,
    stepZ,
    doorW + 0.48,
    0.26,
    0.46,
    arch.quoinHex,
    MAT_STONE_BRICK,
    rng(),
    doorYaw
  );

  // Recessed timber door leaf + flanking posts + stone/timber lintel
  const [leafX, leafY, leafZ] = toDoorWorld(0, doorH * 0.5 + 0.14, doorFaceDist + 0.01);
  appendStylizedBox(
    acc,
    leafX,
    leafY,
    leafZ,
    doorW,
    doorH,
    0.1,
    arch.timberHex,
    MAT_TIMBER,
    rng(),
    doorYaw,
    0.85,
    -0.05
  );
  for (const jambSign of [-1, 1] as const) {
    const [jx, jy, jz] = toDoorWorld(
      jambSign * (doorW * 0.5 + 0.09),
      doorH * 0.5 + 0.14,
      doorFaceDist + 0.06
    );
    appendStylizedBox(
      acc,
      jx,
      jy,
      jz,
      0.18,
      doorH + 0.08,
      0.18,
      arch.quoinHex,
      MAT_STONE_BRICK,
      rng(),
      doorYaw
    );
  }
  const [linX, linY, linZ] = toDoorWorld(0, doorH + 0.26, doorFaceDist + 0.08);
  appendStylizedBox(
    acc,
    linX,
    linY,
    linZ,
    doorW + 0.48,
    0.22,
    0.24,
    arch.timberHex,
    MAT_TIMBER,
    rng(),
    doorYaw
  );

  // Iron wall-lantern bracket beside the main entrance (>= 0.35m proud of doorway)
  const lanternLocal = toDoorWorld(
    doorW * 0.5 + 0.34,
    Math.min(wallH - 0.45, doorH * 0.86),
    doorFaceDist + 0.24
  );
  appendStylizedBox(
    acc,
    lanternLocal[0],
    lanternLocal[1] + 0.08,
    lanternLocal[2] - doorSin * 0.08,
    0.12,
    0.18,
    0.12,
    arch.metalAccentHex,
    MAT_METAL,
    rng(),
    doorYaw
  );
  const lanternAnchors: [number, number, number][] = [lanternLocal];

  // Optional sloped market / workshop cloth awning over main entrance
  const showAwning =
    spec.hasAwning ??
    (spec.kind === "workshop" ||
      spec.kind === "market_hall" ||
      spec.kind === "caravanserai" ||
      spec.kind === "warehouse");
  if (showAwning && wallH >= doorH + 0.65) {
    const awnW = Math.min(
      (doorSide === "south" || doorSide === "north" ? width : depth) * 0.78,
      doorW + 1.35
    );
    const awnReach = 0.92;
    const awnTopY = Math.min(wallH - 0.18, doorH + 0.62);
    const awnDropY = awnTopY - 0.36;
    const stripes = 5;
    for (let s = 0; s < stripes; s++) {
      const u0 = -0.5 + s / stripes;
      const u1 = -0.5 + (s + 1) / stripes;
      const stripeCol = new THREE.Color(arch.awningHexes[s % 2]);
      pushQuad(
        acc,
        toDoorWorld(u0 * awnW, awnDropY, doorFaceDist + awnReach),
        toDoorWorld(u1 * awnW, awnDropY, doorFaceDist + awnReach),
        toDoorWorld(u1 * awnW, awnTopY, doorFaceDist + 0.04),
        toDoorWorld(u0 * awnW, awnTopY, doorFaceDist + 0.04),
        stripeCol,
        [0.5, 0.5, 0.3, 0.3],
        MAT_CLOTH,
        rng()
      );
    }
  }

  // 5. Rhythmic Multi-Story Windows, Stone Sills & Open Shutters on all 4 sides
  const stories =
    spec.stories ?? Math.max(1, Math.min(4, Math.floor((wallH - 0.4) / 2.55)));
  const storyH = (wallH - 0.55) / stories;
  const winW = 0.58;
  const winH = Math.min(0.92, storyH * 0.48);
  const includeShutters =
    arch.windowStyle === "shuttered_arch" ||
    arch.windowStyle === "leaded_casement" ||
    arch.windowStyle === "timber_grille";

  const sides: {
    id: DoorSideId;
    yaw: number;
    span: number;
    dist: number;
  }[] = [
    { id: "south", yaw: 0, span: width, dist: depth * 0.5 },
    { id: "north", yaw: Math.PI, span: width, dist: depth * 0.5 },
    { id: "east", yaw: Math.PI * 0.5, span: depth, dist: width * 0.5 },
    { id: "west", yaw: -Math.PI * 0.5, span: depth, dist: width * 0.5 },
  ];

  for (let si = 0; si < sides.length; si++) {
    const side = sides[si];
    const cols = Math.max(1, Math.floor((side.span - 1.1) / 1.85));
    const cosS = Math.cos(side.yaw);
    const sinS = Math.sin(side.yaw);
    const xfSide = (
      lx: number,
      ly: number,
      lz: number
    ): [number, number, number] => [
      lx * cosS + lz * sinS,
      ly,
      -lx * sinS + lz * cosS,
    ];

    for (let st = 0; st < stories; st++) {
      const wy = 0.62 + (st + 0.56) * storyH;
      if (wy + winH * 0.5 > wallH - 0.35) continue;
      const taperAtY = 1.0 - arch.wallTaperRatio * (wy / wallH);
      const faceZ = side.dist * taperAtY;

      for (let col = 0; col < cols; col++) {
        const wx =
          cols === 1
            ? 0
            : -side.span * 0.32 + (col / (cols - 1)) * (side.span * 0.64);
        // Skip ground-floor window bay occupied by the doorway
        if (
          side.id === doorSide &&
          st === 0 &&
          Math.abs(wx) < doorW * 0.5 + winW * 0.85
        ) {
          continue;
        }

        // Stone window sill
        const sillPt = xfSide(wx, wy - winH * 0.5 - 0.05, faceZ + 0.06);
        appendStylizedBox(
          acc,
          sillPt[0],
          sillPt[1],
          sillPt[2],
          winW + 0.18,
          0.09,
          0.16,
          arch.quoinHex,
          MAT_STONE_BRICK,
          rng(),
          side.yaw
        );

        // Timber frame header
        const headPt = xfSide(wx, wy + winH * 0.5 + 0.05, faceZ + 0.05);
        appendStylizedBox(
          acc,
          headPt[0],
          headPt[1],
          headPt[2],
          winW + 0.16,
          0.1,
          0.14,
          arch.timberHex,
          MAT_TIMBER,
          rng(),
          side.yaw
        );

        // Dusk-only glass pane quad slightly proud of wall plane
        const paneZ = faceZ + 0.022;
        windowQuads.push({
          p0: xfSide(wx - winW * 0.46, wy - winH * 0.46, paneZ),
          p1: xfSide(wx + winW * 0.46, wy - winH * 0.46, paneZ),
          p2: xfSide(wx + winW * 0.46, wy + winH * 0.46, paneZ),
          p3: xfSide(wx - winW * 0.46, wy + winH * 0.46, paneZ),
          litFlag: rng(),
        });

        // Open outward-swung wooden shutters (with >= 0.35m eave clearance)
        if (includeShutters && wy + winH * 0.5 < wallH - 0.42) {
          for (const shSign of [-1, 1] as const) {
            const shPt = xfSide(
              wx + shSign * (winW * 0.5 + 0.12),
              wy,
              faceZ + 0.08
            );
            appendStylizedBox(
              acc,
              shPt[0],
              shPt[1],
              shPt[2],
              winW * 0.44,
              winH * 0.94,
              0.045,
              arch.timberHex,
              MAT_TIMBER,
              rng(),
              side.yaw - shSign * 0.38,
              0.9,
              0.03
            );
          }
        }
      }
    }
  }

  // 6. Cultural Roof Silhouette
  const roofMaxY = appendCulturalRoof(acc, normalizedSpec, resolvedTheme, rng);

  // 7. Period-Accurate Chimney / Kiln Flue (strictly respecting hasBrickChimneys unless kiln/foundry!)
  const wantsChimney =
    spec.hasChimney ??
    (spec.kind === "kiln_foundry" ||
      (arch.hasBrickChimneys &&
        (spec.kind === "house" ||
          spec.kind === "workshop" ||
          spec.kind === "tenement")));

  let chimneyAnchor: [number, number, number] | null = null;
  let maxY = roofMaxY;

  if (wantsChimney) {
    const chX = width * 0.24;
    const chZ = -depth * 0.2;
    const isFoundryStack = spec.kind === "kiln_foundry";
    const chW = isFoundryStack ? 0.72 : 0.46;
    const chTopY = roofMaxY + (isFoundryStack ? 1.45 : 0.62);
    const chBaseY = wallH - 0.25;
    const chH = chTopY - chBaseY;

    appendStylizedBox(
      acc,
      chX,
      chBaseY + chH * 0.5,
      chZ,
      chW,
      chH,
      chW,
      arch.ashlarStoneHexes[0],
      MAT_STONE_BRICK,
      rng()
    );
    appendStylizedBox(
      acc,
      chX,
      chTopY + 0.05,
      chZ,
      chW + 0.12,
      0.1,
      chW + 0.12,
      arch.quoinHex,
      MAT_STONE_BRICK,
      rng()
    );
    chimneyAnchor = [chX, chTopY + 0.1, chZ];
    maxY = Math.max(maxY, chTopY + 0.1);
  }

  // Assemble Three.js Group (1 merged opaque gouache mesh + 1 merged Dusk-only window mesh)
  const group = new THREE.Group();
  group.name = `CulturalBuilding_${resolvedTheme.id}_${spec.kind}`;

  const bodyGeo = buildBufferGeometry(acc);
  const bodyMat = createCulturalGouacheMaterial(arch.foundationContactHex, wallH);
  const bodyMesh = new THREE.Mesh(bodyGeo, bodyMat);
  bodyMesh.name = `${group.name}_Masonry`;
  bodyMesh.castShadow = true;
  bodyMesh.receiveShadow = true;
  group.add(bodyMesh);

  const uTimeOfDay = {
    value: spec.timeOfDay ?? resolvedTheme.atmosphere.defaultTimeOfDay,
  };
  const disposables: { dispose: () => void }[] = [bodyGeo, bodyMat];

  if (windowQuads.length > 0) {
    const winPos: number[] = [];
    const winUv: number[] = [];
    const winMeta: number[] = [];
    const winIdx: number[] = [];

    for (let i = 0; i < windowQuads.length; i++) {
      const q = windowQuads[i];
      const base = i * 4;
      const pts = [q.p0, q.p1, q.p2, q.p3];
      const uvs: [number, number][] = [
        [0, 0],
        [1, 0],
        [1, 1],
        [0, 1],
      ];
      for (let k = 0; k < 4; k++) {
        winPos.push(pts[k][0], pts[k][1], pts[k][2]);
        winUv.push(uvs[k][0], uvs[k][1]);
        winMeta.push(0, 0, q.litFlag);
      }
      winIdx.push(base, base + 1, base + 2, base, base + 2, base + 3);
    }

    const winGeo = new THREE.BufferGeometry();
    winGeo.setAttribute("position", new THREE.Float32BufferAttribute(winPos, 3));
    winGeo.setAttribute("uv", new THREE.Float32BufferAttribute(winUv, 2));
    winGeo.setAttribute(
      "aBuildingMeta",
      new THREE.Float32BufferAttribute(winMeta, 3)
    );
    winGeo.setIndex(winIdx);
    winGeo.computeVertexNormals();

    const winMat = createDuskOnlyWindowMaterial(uTimeOfDay);
    const winMesh = new THREE.Mesh(winGeo, winMat);
    winMesh.name = `${group.name}_Windows`;
    winMesh.castShadow = false;
    winMesh.receiveShadow = false;
    group.add(winMesh);
    disposables.push(winGeo, winMat);
  }

  const padX = arch.eaveOverhangM + (doorSide === "east" || doorSide === "west" ? 0.52 : 0.14);
  const padZ = arch.eaveOverhangM + (doorSide === "south" || doorSide === "north" ? 0.52 : 0.14);
  const footprintBox: CulturalBuildingFootprintBox = {
    minX: -(width * 0.5 + padX),
    maxX: width * 0.5 + padX,
    minZ: -(depth * 0.5 + padZ),
    maxZ: depth * 0.5 + padZ,
    maxY,
  };

  group.userData = {
    cultureId: resolvedTheme.id,
    kind: spec.kind,
    doorwayAnchor,
    chimneyAnchor,
    footprintBox,
  };

  return {
    group,
    doorwayAnchor,
    chimneyAnchor,
    lanternAnchors,
    footprintBox,
    updateTimeOfDay: (tod: number) => {
      uTimeOfDay.value = tod;
    },
    dispose: () => {
      for (let i = 0; i < disposables.length; i++) {
        disposables[i].dispose();
      }
    },
  };
}
