import * as THREE from "three";
import {
  distToPath,
  distToWalls,
  fbm2D,
  isInsideSolidFootprint,
  mulberry32,
  sampleGladeField,
} from "./noise";
import { isInsideAgriculturalClearance } from "./farmEstateLayout";
import {
  createBrushLeafTexture,
  createFlowerSpikeTexture,
  createSoftPuffTexture,
} from "./textures";
import type { AtmosphereState } from "./skyAndLighting";
import type { VillaAnchors } from "./villaEnhancer";

export interface WoodlandSystem {
  group: THREE.Group;
  update: (elapsed: number, windStrength: number, atmo: AtmosphereState) => void;
}

const GLSL_WIND_NOISE = /* glsl */ `
  float gHash2(vec2 p) {
    p = fract(p * vec2(123.34, 456.21));
    p += dot(p, p + 45.32);
    return fract(p.x * p.y);
  }
  float gNoise2(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(gHash2(i), gHash2(i + vec2(1.0, 0.0)), f.x),
      mix(gHash2(i + vec2(0.0, 1.0)), gHash2(i + vec2(1.0, 1.0)), f.x),
      f.y
    );
  }
  float gFbmWind(vec2 p) {
    return gNoise2(p) * 0.62 + gNoise2(p * 2.13 + 5.7) * 0.38;
  }
`;

export function createWoodlandAndClutter(
  scene: THREE.Scene,
  anchors: VillaAnchors
): WoodlandSystem {
  const group = new THREE.Group();
  group.name = "TinyGladeWoodland";

  const leafTex = createBrushLeafTexture();
  const flowerTex = createFlowerSpikeTexture();
  const puffTex = createSoftPuffTexture();
  const floretTex = createDaintyFloretTexture();

  const uTime = { value: 0.0 };
  const uWind = { value: 1.0 };
  const uSunDir = { value: new THREE.Vector3(-0.62, 0.31, -0.72).normalize() };
  const uSunColor = { value: new THREE.Color("#ff9e58") };
  const uSkyColor = { value: new THREE.Color("#8888c4") };
  const uFogColor = { value: new THREE.Color("#d99a9e") };
  const uSunIntensity = { value: 3.15 };

  // ============================================================================
  // 1. SCULPTED PAINTERLY TERRAIN (Rich soil/mortar under cobbles + lush meadow)
  // ============================================================================
  const TERRAIN_SIZE = 130;
  const TERRAIN_SEGS = 200;
  const terrainGeo = new THREE.PlaneGeometry(
    TERRAIN_SIZE,
    TERRAIN_SIZE,
    TERRAIN_SEGS,
    TERRAIN_SEGS
  );
  terrainGeo.rotateX(-Math.PI / 2);

  const posAttr = terrainGeo.attributes.position as THREE.BufferAttribute;
  const weightsAttr = new Float32Array(posAttr.count * 4);

  for (let i = 0; i < posAttr.count; i++) {
    const x = posAttr.getX(i);
    const z = posAttr.getZ(i);
    const s = sampleGladeField(x, z);
    // Smoothly tuck the outer square perimeter (r > 57.5m -> 64.5m) beneath the circular
    // 3D Campanian valley skirt (r = 53..176m) so the 130x130 square NEVER forms a horizon cliff!
    const rCenter = Math.hypot(x, z);
    const edgeU = Math.max(0, Math.min(1, (rCenter - 57.5) / (64.5 - 57.5)));
    const edgeTuck = edgeU * edgeU * (3.0 - 2.0 * edgeU) * 1.45;
    posAttr.setY(i, s.height - edgeTuck);
    weightsAttr[i * 4 + 0] = s.pathWeight;
    weightsAttr[i * 4 + 1] = s.courtyardWeight;
    weightsAttr[i * 4 + 2] = s.wallClutterWeight;
    weightsAttr[i * 4 + 3] = s.clearingMask;
  }
  terrainGeo.setAttribute("aGladeWeights", new THREE.BufferAttribute(weightsAttr, 4));
  terrainGeo.computeVertexNormals();

  const terrainMat = new THREE.MeshStandardMaterial({
    color: "#557d34",
    roughness: 0.96,
    metalness: 0.0,
  });

  terrainMat.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace(
        "#include <common>",
        /* glsl */ `
        #include <common>
        attribute vec4 aGladeWeights;
        varying vec4 vGladeWeights;
        varying vec3 vTerrainWorld;
        `
      )
      .replace(
        "#include <worldpos_vertex>",
        /* glsl */ `
        #include <worldpos_vertex>
        vGladeWeights = aGladeWeights;
        vTerrainWorld = (modelMatrix * vec4(transformed, 1.0)).xyz;
        `
      );

    shader.fragmentShader = shader.fragmentShader
      .replace(
        "#include <common>",
        /* glsl */ `
        #include <common>
        varying vec4 vGladeWeights;
        varying vec3 vTerrainWorld;
        ${GLSL_WIND_NOISE}
        `
      )
      .replace(
        "#include <color_fragment>",
        /* glsl */ `
        #include <color_fragment>
        float n1 = gNoise2(vTerrainWorld.xz * 0.28);
        float n2 = gNoise2(vTerrainWorld.xz * 2.4);
        float n3 = gNoise2(vTerrainWorld.xz * 14.0);
        float nGrit = gNoise2(vTerrainWorld.xz * 42.0);

        // Lush Tiny Glade meadow base matching grass tuft roots seamlessly!
        vec3 grassLush = vec3(0.22, 0.40, 0.14);
        vec3 grassWarm = vec3(0.35, 0.49, 0.17);
        vec3 forestMoss = vec3(0.15, 0.28, 0.12);

        vec3 baseGrass = mix(grassLush, grassWarm, smoothstep(0.24, 0.78, n1 * 0.65 + n2 * 0.35));
        baseGrass *= (0.88 + 0.24 * n3);
        baseGrass = mix(forestMoss, baseGrass, vGladeWeights.w);

        // Textured sandy Roman courtyard mortar & compacted earth with fine pebble grit!
        vec3 yardDark = vec3(0.42, 0.35, 0.25);
        vec3 yardLight = vec3(0.56, 0.46, 0.34);
        vec3 yardCol = mix(yardDark, yardLight, n2 * 0.55 + n3 * 0.30 + nGrit * 0.15);
        vec3 col = mix(baseGrass, yardCol, vGladeWeights.y * 0.88);

        // Textured mossy-earth mortar under Voronoi cobbles (no wide pink dirt moat!)
        vec3 pathCenter = mix(vec3(0.46, 0.38, 0.27), vec3(0.58, 0.48, 0.35), n2 * 0.5 + n3 * 0.3 + nGrit * 0.2);
        vec3 pathEdge = vec3(0.28, 0.40, 0.17);
        float pW = vGladeWeights.x;
        vec3 roadCol = mix(pathEdge, pathCenter, smoothstep(0.25, 0.78, pW));
        col = mix(col, roadCol, smoothstep(0.12, 0.62, pW));

        // Damp mossy humus right along stone walls
        col = mix(col, vec3(0.20, 0.30, 0.13), vGladeWeights.z * 0.38);

        diffuseColor.rgb = col;
        `
      );
  };

  const terrainMesh = new THREE.Mesh(terrainGeo, terrainMat);
  terrainMesh.receiveShadow = true;
  group.add(terrainMesh);

  // ============================================================================
  // 2. FLUFFY PAINTERLY TINY GLADE WOODLAND TREES
  // ============================================================================
  const rng = mulberry32(202611);

  interface TreeSpec {
    x: number;
    y: number;
    z: number;
    scale: number;
    kind: "oak" | "golden" | "blush" | "pine" | "cypress";
  }

  const trees: TreeSpec[] = [];

  const heroFraming: [number, number, number, TreeSpec["kind"]][] = [
    [-10.4, 2.8, 1.15, "golden"],
    [-12.6, -0.2, 1.08, "oak"],
    [-9.2, 7.2, 1.26, "oak"],
    [-4.6, 8.8, 1.32, "blush"],
    [0.8, 9.1, 1.24, "oak"],
    [6.6, 6.8, 1.24, "pine"],
    [9.4, 2.2, 1.14, "oak"],
    [10.2, -1.8, 1.02, "golden"],
    [-7.2, 0.4, 0.76, "cypress"],
    [6.2, -1.9, 0.80, "cypress"],
    [6.9, -0.6, 0.72, "cypress"],
    [-15.2, -7.8, 1.16, "oak"],
    [13.8, -7.5, 1.14, "blush"],
    [-12.5, 11.2, 1.36, "pine"],
  ];

  for (const [tx, tz, sc, kind] of heroFraming) {
    const f = sampleGladeField(tx, tz);
    trees.push({ x: tx, y: f.height, z: tz, scale: sc, kind });
  }

  for (let attempt = 0; attempt < 520 && trees.length < 98; attempt++) {
    const ang = rng() * Math.PI * 2;
    const dist = 13.8 + Math.pow(rng(), 0.76) * 34.0;
    const tx = Math.cos(ang) * dist;
    const tz = Math.sin(ang) * dist + 1.0;

    if (tz < 0.2 && tz > -25.5 && tx > -14.2 && tx < 11.8) continue;
    if (tz < -8.2 && tz > -18.5 && tx > -17.2 && tx <= -14.2) continue;
    if (tz <= -25.5 && Math.abs(tx - 1.2) < 4.5) continue;

    const f = sampleGladeField(tx, tz);
    if (f.pathWeight > 0.18 || f.courtyardWeight > 0.08) continue;
    if (isInsideSolidFootprint(tx, tz, 3.5)) continue;
    if (isInsideAgriculturalClearance(tx, tz, 2.2)) continue;

    let tooClose = false;
    for (const other of trees) {
      if (Math.hypot(tx - other.x, tz - other.z) < 3.7) {
        tooClose = true;
        break;
      }
    }
    if (tooClose) continue;

    const rKind = rng();
    let kind: TreeSpec["kind"] = "oak";
    if (rKind < 0.44) kind = "oak";
    else if (rKind < 0.70) kind = "golden";
    else if (rKind < 0.85) kind = "blush";
    else if (rKind < 0.93) kind = "pine";
    else kind = "cypress";

    trees.push({ x: tx, y: f.height, z: tz, scale: 0.88 + rng() * 0.48, kind });
  }

  const trunkMat = new THREE.MeshStandardMaterial({
    color: "#594030",
    roughness: 0.92,
  });
  const trunkGeos: THREE.BufferGeometry[] = [];
  const shadowSphereGeo = new THREE.IcosahedronGeometry(1.0, 1);
  const shadowCasterMat = new THREE.MeshBasicMaterial({
    colorWrite: false,
    depthWrite: false,
  });

  interface PuffRecord {
    cx: number;
    cy: number;
    cz: number;
    treeCenter: THREE.Vector3;
    rx: number;
    ry: number;
    rz: number;
    colorLit: THREE.Color;
    colorMid: THREE.Color;
    colorShade: THREE.Color;
  }

  const puffs: PuffRecord[] = [];
  const shadowMatrices: THREE.Matrix4[] = [];
  const dummy = new THREE.Object3D();

  const PALETTES: Record<
    TreeSpec["kind"],
    { lit: string; mid: string; shade: string }
  > = {
    oak: { lit: "#b3ca56", mid: "#638c3b", shade: "#2d4f31" },
    golden: { lit: "#e6be58", mid: "#9c9d3e", shade: "#4c5c2c" },
    blush: { lit: "#ebb065", mid: "#b37c42", shade: "#5c4632" },
    pine: { lit: "#8fb54c", mid: "#4d7c39", shade: "#23442b" },
    cypress: { lit: "#7ca346", mid: "#436e36", shade: "#1f3c28" },
  };

  for (const t of trees) {
    const pal = PALETTES[t.kind];
    const hShift = (rng() - 0.5) * 0.028;
    const litCol = new THREE.Color(pal.lit).offsetHSL(hShift, 0, 0);
    const midCol = new THREE.Color(pal.mid).offsetHSL(hShift, 0, 0);
    const shadeCol = new THREE.Color(pal.shade).offsetHSL(hShift, 0, 0);

    const trunkH =
      t.kind === "pine"
        ? 5.5 * t.scale
        : t.kind === "cypress"
        ? 4.1 * t.scale
        : 2.75 * t.scale;
    const trunkR = (t.kind === "cypress" ? 0.18 : 0.29) * t.scale;

    const cyl = new THREE.CylinderGeometry(trunkR * 0.58, trunkR * 1.18, trunkH, 7, 3);
    const leanX = (rng() - 0.5) * 0.14;
    const leanZ = (rng() - 0.5) * 0.14;
    const cPos = cyl.attributes.position as THREE.BufferAttribute;
    for (let vi = 0; vi < cPos.count; vi++) {
      const vy = cPos.getY(vi) + trunkH * 0.5;
      const frac = vy / trunkH;
      cPos.setX(vi, cPos.getX(vi) + Math.sin(frac * 2.2) * leanX * trunkH * 0.25 + t.x);
      cPos.setY(vi, vy + t.y - 0.15);
      cPos.setZ(vi, cPos.getZ(vi) + Math.cos(frac * 2.0) * leanZ * trunkH * 0.25 + t.z);
    }
    cyl.computeVertexNormals();
    trunkGeos.push(cyl);

    const treeCore = new THREE.Vector3(t.x, t.y + trunkH + 0.6 * t.scale, t.z);

    if (t.kind === "cypress") {
      for (let k = 0; k < 5; k++) {
        const u = k / 4;
        const r = (0.98 - u * 0.56) * t.scale;
        const py = t.y + (1.5 + u * 3.75) * t.scale;
        puffs.push({
          cx: t.x,
          cy: py,
          cz: t.z,
          treeCenter: new THREE.Vector3(t.x, t.y + 3.0 * t.scale, t.z),
          rx: r,
          ry: r * 1.2,
          rz: r,
          colorLit: litCol,
          colorMid: midCol,
          colorShade: shadeCol,
        });
        dummy.position.set(t.x, py, t.z);
        dummy.scale.set(r * 0.82, r * 1.05, r * 0.82);
        dummy.updateMatrix();
        shadowMatrices.push(dummy.matrix.clone());
      }
    } else if (t.kind === "pine") {
      const crownY = t.y + trunkH + 0.55 * t.scale;
      const domePuffs = 7;
      for (let k = 0; k < domePuffs; k++) {
        const ang = (k / (domePuffs - 1)) * Math.PI * 2;
        const isTop = k === 0;
        const radOff = isTop ? 0 : 1.72 * t.scale;
        const px = t.x + Math.cos(ang) * radOff;
        const pz = t.z + Math.sin(ang) * radOff;
        const py = crownY + (isTop ? 0.52 : 0.0) * t.scale;
        const rx = (isTop ? 2.1 : 1.78) * t.scale;
        const ry = (isTop ? 1.1 : 0.9) * t.scale;
        puffs.push({
          cx: px,
          cy: py,
          cz: pz,
          treeCenter: new THREE.Vector3(t.x, crownY - 0.3, t.z),
          rx,
          ry,
          rz: rx,
          colorLit: litCol,
          colorMid: midCol,
          colorShade: shadeCol,
        });
        dummy.position.set(px, py, pz);
        dummy.scale.set(rx * 0.82, ry * 0.82, rx * 0.82);
        dummy.updateMatrix();
        shadowMatrices.push(dummy.matrix.clone());
      }
    } else {
      const crownBaseY = t.y + trunkH + 0.52 * t.scale;
      const subOffsets: [number, number, number, number][] = [
        [0.0, 1.02, 0.0, 1.75],
        [-1.1, 0.25, 0.52, 1.48],
        [1.08, 0.28, 0.45, 1.45],
        [0.14, 0.2, -1.08, 1.5],
        [-0.72, 0.45, -0.78, 1.36],
        [0.78, 0.5, -0.65, 1.35],
      ];
      for (const [ox, oy, oz, rBase] of subOffsets) {
        const px = t.x + (ox + (rng() - 0.5) * 0.3) * t.scale;
        const py = crownBaseY + oy * t.scale;
        const pz = t.z + (oz + (rng() - 0.5) * 0.3) * t.scale;
        const rr = rBase * t.scale * (0.92 + rng() * 0.15);
        puffs.push({
          cx: px,
          cy: py,
          cz: pz,
          treeCenter: treeCore,
          rx: rr,
          ry: rr * 0.92,
          rz: rr,
          colorLit: litCol,
          colorMid: midCol,
          colorShade: shadeCol,
        });
        dummy.position.set(px, py, pz);
        dummy.scale.set(rr * 0.8, rr * 0.76, rr * 0.8);
        dummy.updateMatrix();
        shadowMatrices.push(dummy.matrix.clone());
      }
    }
  }

  const mergedTrunkGeo = mergeSimpleGeometries(trunkGeos);
  const trunkMesh = new THREE.Mesh(mergedTrunkGeo, trunkMat);
  trunkMesh.castShadow = true;
  trunkMesh.receiveShadow = true;
  group.add(trunkMesh);

  const shadowCanopy = new THREE.InstancedMesh(
    shadowSphereGeo,
    shadowCasterMat,
    shadowMatrices.length
  );
  shadowCanopy.castShadow = true;
  shadowCanopy.frustumCulled = false;
  shadowMatrices.forEach((m, i) => shadowCanopy.setMatrixAt(i, m));
  shadowCanopy.instanceMatrix.needsUpdate = true;
  group.add(shadowCanopy);

  // Fluffy Ground Shrubs strictly outside cobblestones & solid walls!
  for (let bi = 0; bi < 48; bi++) {
    const ang = rng() * Math.PI * 2;
    const rad = 3.8 + rng() * 10.5;
    const bx = -0.6 + Math.cos(ang) * rad;
    const bz = -1.2 + Math.sin(ang) * rad;
    if (isInsideSolidFootprint(bx, bz, 0.75)) continue;
    if (isInsideAgriculturalClearance(bx, bz, 0.55)) continue;
    if (distToPath(bx, bz) < 1.55) continue;
    const dw = distToWalls(bx, bz);
    if (dw < 0.55 || (dw > 2.3 && rng() > 0.20)) continue;
    const f = sampleGladeField(bx, bz);
    if (f.courtyardWeight > 0.45) continue;

    const bScale = 0.36 + rng() * 0.32;
    const cy = f.height + bScale * 0.46;
    puffs.push({
      cx: bx,
      cy,
      cz: bz,
      treeCenter: new THREE.Vector3(bx, f.height + 0.1, bz),
      rx: bScale * 1.1,
      ry: bScale * 0.8,
      rz: bScale * 1.1,
      colorLit: new THREE.Color(bi % 3 === 0 ? "#b8cf56" : "#95ba4b"),
      colorMid: new THREE.Color("#5b8838"),
      colorShade: new THREE.Color("#294a2d"),
    });
  }

  const CARDS_PER_PUFF = 18;
  const totalLeafCards = puffs.length * CARDS_PER_PUFF;

  const cardGeo = new THREE.PlaneGeometry(1.0, 1.0);
  const aCardAnchor = new Float32Array(totalLeafCards * 3);
  const aTreeCenter = new Float32Array(totalLeafCards * 3);
  const aCardParams = new Float32Array(totalLeafCards * 3);
  const aColLit = new Float32Array(totalLeafCards * 3);
  const aColMid = new Float32Array(totalLeafCards * 3);
  const aColShade = new Float32Array(totalLeafCards * 3);

  let cIdx = 0;
  for (const pf of puffs) {
    for (let k = 0; k < CARDS_PER_PUFF; k++) {
      const theta = k * 2.3999632 + (rng() - 0.5) * 0.35;
      const u = ((k + 0.5) / CARDS_PER_PUFF) * 2 - 1 + (rng() - 0.5) * 0.18;
      const clampedU = Math.max(-0.98, Math.min(0.98, u));
      const s = Math.sqrt(Math.max(0, 1 - clampedU * clampedU));
      const shell = 0.52 + 0.48 * Math.pow(rng(), 0.55);

      const lx = pf.cx + Math.cos(theta) * s * pf.rx * shell;
      const ly = pf.cy + clampedU * pf.ry * shell;
      const lz = pf.cz + Math.sin(theta) * s * pf.rz * shell;

      const cardSize = Math.max(pf.rx, pf.ry) * (0.80 + rng() * 0.30);
      aCardAnchor[cIdx * 3 + 0] = lx;
      aCardAnchor[cIdx * 3 + 1] = ly;
      aCardAnchor[cIdx * 3 + 2] = lz;

      aTreeCenter[cIdx * 3 + 0] = pf.treeCenter.x;
      aTreeCenter[cIdx * 3 + 1] = pf.treeCenter.y;
      aTreeCenter[cIdx * 3 + 2] = pf.treeCenter.z;

      aCardParams[cIdx * 3 + 0] = cardSize;
      aCardParams[cIdx * 3 + 1] = rng() * Math.PI * 2;
      aCardParams[cIdx * 3 + 2] = rng() * 100.0;

      aColLit[cIdx * 3 + 0] = pf.colorLit.r;
      aColLit[cIdx * 3 + 1] = pf.colorLit.g;
      aColLit[cIdx * 3 + 2] = pf.colorLit.b;

      aColMid[cIdx * 3 + 0] = pf.colorMid.r;
      aColMid[cIdx * 3 + 1] = pf.colorMid.g;
      aColMid[cIdx * 3 + 2] = pf.colorMid.b;

      aColShade[cIdx * 3 + 0] = pf.colorShade.r;
      aColShade[cIdx * 3 + 1] = pf.colorShade.g;
      aColShade[cIdx * 3 + 2] = pf.colorShade.b;
      cIdx++;
    }
  }

  cardGeo.setAttribute("aCardAnchor", new THREE.InstancedBufferAttribute(aCardAnchor, 3));
  cardGeo.setAttribute("aTreeCenter", new THREE.InstancedBufferAttribute(aTreeCenter, 3));
  cardGeo.setAttribute("aCardParams", new THREE.InstancedBufferAttribute(aCardParams, 3));
  cardGeo.setAttribute("aColLit", new THREE.InstancedBufferAttribute(aColLit, 3));
  cardGeo.setAttribute("aColMid", new THREE.InstancedBufferAttribute(aColMid, 3));
  cardGeo.setAttribute("aColShade", new THREE.InstancedBufferAttribute(aColShade, 3));

  const foliageMat = new THREE.ShaderMaterial({
    uniforms: {
      uLeafMap: { value: leafTex },
      uTime,
      uWind,
      uSunDir,
      uSunColor,
      uSkyColor,
      uFogColor,
      uSunIntensity,
    },
    vertexShader: /* glsl */ `
      attribute vec3 aCardAnchor;
      attribute vec3 aTreeCenter;
      attribute vec3 aCardParams;
      attribute vec3 aColLit;
      attribute vec3 aColMid;
      attribute vec3 aColShade;

      uniform float uTime;
      uniform float uWind;
      ${GLSL_WIND_NOISE}

      varying vec2 vUv;
      varying vec3 vCrownNormal;
      varying vec3 vWorldPos;
      varying vec3 vColLit;
      varying vec3 vColMid;
      varying vec3 vColShade;
      varying float vOuterShell;

      void main() {
        vUv = uv;
        vColLit = aColLit;
        vColMid = aColMid;
        vColShade = aColShade;

        float cardSize = aCardParams.x;
        float roll = aCardParams.y;
        float phase = aCardParams.z;

        // Stochastic traveling canopy breeze!
        vec2 windDir = normalize(vec2(0.84, 0.54));
        float gust = smoothstep(0.42, 0.86, gFbmWind(aCardAnchor.xz * 0.08 - windDir * uTime * 0.72)) * uWind;
        float flutter = sin(uTime * (2.6 + fract(phase * 0.17) * 2.2) + phase) * (0.025 + 0.095 * gust);
        vec3 anchor = aCardAnchor + vec3(flutter, flutter * 0.35, flutter * 0.6);

        float c = cos(roll + flutter * 0.45);
        float s = sin(roll + flutter * 0.45);
        vec2 rotPos = vec2(position.x * c - position.y * s, position.x * s + position.y * c) * cardSize;

        vec3 camRight = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]);
        vec3 camUp = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);

        vec3 worldPos = anchor + camRight * rotPos.x + camUp * rotPos.y;
        vWorldPos = worldPos;

        vec3 crownVec = worldPos - aTreeCenter;
        vOuterShell = clamp(length(crownVec) / 3.2, 0.0, 1.0);
        vCrownNormal = normalize(crownVec);

        gl_Position = projectionMatrix * viewMatrix * vec4(worldPos, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform sampler2D uLeafMap;
      uniform vec3 uSunDir;
      uniform vec3 uSunColor;
      uniform vec3 uSkyColor;
      uniform vec3 uFogColor;
      uniform float uSunIntensity;

      varying vec2 vUv;
      varying vec3 vCrownNormal;
      varying vec3 vWorldPos;
      varying vec3 vColLit;
      varying vec3 vColMid;
      varying vec3 vColShade;
      varying float vOuterShell;

      void main() {
        vec4 tex = texture2D(uLeafMap, vUv);
        if (tex.a < 0.52) discard;

        vec3 N = normalize(vCrownNormal);
        vec3 L = normalize(uSunDir);
        vec3 V = normalize(cameraPosition - vWorldPos);

        float ndl = dot(N, L) * 0.5 + 0.5;
        float topBias = clamp(N.y * 0.35 + 0.35, 0.0, 0.7);
        float lightFactor = clamp(ndl * 0.78 + topBias * 0.32, 0.0, 1.0);

        float leafStroke = (tex.r - 0.72) * 0.55;
        lightFactor = clamp(lightFactor + leafStroke * 0.32, 0.0, 1.0);

        vec3 col = mix(vColShade, vColMid, smoothstep(0.08, 0.56, lightFactor));
        col = mix(col, vColLit, smoothstep(0.50, 0.94, lightFactor));

        float duskDim = smoothstep(0.65, 2.2, uSunIntensity);
        float dayExposure = mix(0.22, 1.04, duskDim);
        vec3 envTint = mix(uSkyColor * 0.92, mix(vec3(1.0), uSunColor * 1.15, 0.52), smoothstep(0.25, 0.85, lightFactor) * duskDim);
        col *= envTint * dayExposure;

        float backScatter = pow(clamp(dot(-V, L), 0.0, 1.0), 2.4) * smoothstep(0.32, 0.98, vOuterShell);
        col += uSunColor * backScatter * 0.48 * duskDim;

        float dist = length(cameraPosition - vWorldPos);
        float fogF = 1.0 - exp(-pow(dist * 0.0072, 2.0));
        col = mix(col, uFogColor, clamp(fogF, 0.0, 0.85));

        gl_FragColor = vec4(col, 0.25);
      }
    `,
  });

  const foliageMesh = new THREE.InstancedMesh(cardGeo, foliageMat, totalLeafCards);
  foliageMesh.frustumCulled = false;
  const ident = new THREE.Matrix4();
  for (let i = 0; i < totalLeafCards; i++) {
    foliageMesh.setMatrixAt(i, ident);
  }
  foliageMesh.instanceMatrix.needsUpdate = true;
  group.add(foliageMesh);

  // ============================================================================
  // 3. 270,000-BLADE TINY GLADE MEADOW CARPET (30,000 9-Blade Painterly Tufts!)
  // ============================================================================
  const TUFT_COUNT = 30000;
  const tuftGeo = createTinyGladeGrassTuftGeometry();
  const aTuftSeed = new Float32Array(TUFT_COUNT * 2); // [randomPhase, patchHue]

  const grassMat = new THREE.MeshStandardMaterial({
    color: "#5b8534",
    roughness: 0.88,
    metalness: 0.0,
    side: THREE.DoubleSide,
  });

  grassMat.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = uTime;
    shader.uniforms.uWind = uWind;
    shader.uniforms.uSunDir = uSunDir;
    shader.uniforms.uSunColor = uSunColor;

    shader.vertexShader = shader.vertexShader
      .replace(
        "#include <common>",
        /* glsl */ `
        #include <common>
        attribute vec2 aBladeSubVar; // [subBladePhase, subBladeStiffness]
        attribute vec2 aTuftSeed;    // [tuftPhase, tuftHue]
        uniform float uTime;
        uniform float uWind;
        varying float vBladeH;
        varying float vTuftHue;
        varying vec3 vGrassWorld;
        varying vec3 vUpViewNormal;
        varying float vGustHighlight;
        ${GLSL_WIND_NOISE}
        `
      )
      .replace(
        "#include <begin_vertex>",
        /* glsl */ `
        #include <begin_vertex>
        vBladeH = clamp(uv.y, 0.0, 1.0);
        vTuftHue = aTuftSeed.y;

        // World root position of this tuft from instanceMatrix column 3
        vec3 tuftRootW = (modelMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz;

        // 1. Decorrelated per-tuft + per-sub-blade calm micro-sway (NEVER moves in lockstep!)
        float indivPhase = aTuftSeed.x * 6.283185 + aBladeSubVar.x * 2.39996;
        float stiffness = 0.68 + 0.68 * aBladeSubVar.y;
        float calmSwayX = sin(uTime * (1.05 + 0.55 * aBladeSubVar.y) + indivPhase) * 0.018;
        float calmSwayZ = cos(uTime * (0.92 + 0.48 * aBladeSubVar.x) + indivPhase * 1.3) * 0.016;

        // 2. Traveling stochastic 2D FBM wind-gust ribbons & eddies across the meadow!
        vec2 windDir = normalize(vec2(0.82, 0.57));
        vec2 crossDir = vec2(-windDir.y, windDir.x);
        vec2 gustUV1 = tuftRootW.xz * 0.095 - windDir * (uTime * 0.88);
        vec2 gustUV2 = tuftRootW.xz * 0.24 - (windDir * 0.72 + crossDir * 0.48) * (uTime * 1.45);
        float rawGust = gFbmWind(gustUV1) * 0.65 + gNoise2(gustUV2) * 0.35;

        // Thresholded pocket envelope so gusts travel visibly through calm patches!
        float gustPocket = smoothstep(0.45, 0.85, rawGust) * uWind;
        vGustHighlight = gustPocket;

        // 3. Rapid stochastic blade-tip flutter ONLY inside passing wind gusts!
        float flutter = sin(uTime * (6.8 + aBladeSubVar.y * 5.2) + indivPhase * 1.9) * 0.042 * gustPocket;

        float bendCurve = vBladeH * vBladeH;
        vec2 worldDisp = (
          vec2(calmSwayX, calmSwayZ) * min(1.0, uWind) +
          windDir * (gustPocket * 0.175 + flutter) +
          crossDir * (flutter * 0.55)
        ) * (bendCurve / stiffness);

        // Rotate world displacement back into tuft local space (instance Y-rotation)
        vec3 instRight = normalize(instanceMatrix[0].xyz);
        vec3 instFwd = normalize(instanceMatrix[2].xyz);
        transformed.x += dot(vec3(worldDisp.x, 0.0, worldDisp.y), instRight);
        transformed.z += dot(vec3(worldDisp.x, 0.0, worldDisp.y), instFwd);
        // Preserve arc length slightly when bent
        transformed.y -= length(worldDisp) * 0.24 * bendCurve;

        vGrassWorld = (modelMatrix * instanceMatrix * vec4(transformed, 1.0)).xyz;
        // Soft upward terrain-matched normal in view space so back-faces NEVER invert to black!
        vec3 softWorldN = normalize(vec3(worldDisp.x * 0.9, 1.0, worldDisp.y * 0.9));
        vUpViewNormal = normalize((viewMatrix * vec4(softWorldN, 0.0)).xyz);
        `
      );

    shader.fragmentShader = shader.fragmentShader
      .replace(
        "#include <common>",
        /* glsl */ `
        #include <common>
        varying float vBladeH;
        varying float vTuftHue;
        varying vec3 vGrassWorld;
        varying vec3 vUpViewNormal;
        varying float vGustHighlight;
        uniform vec3 uSunDir;
        uniform vec3 uSunColor;
        ${GLSL_WIND_NOISE}
        `
      )
      .replace(
        "#include <color_fragment>",
        /* glsl */ `
        #include <color_fragment>
        // Exact same macro-meadow noise as terrainMat so roots disappear seamlessly into soil/moss!
        float m1 = gNoise2(vGrassWorld.xz * 0.28);
        float m2 = gNoise2(vGrassWorld.xz * 2.4);
        float patchTone = smoothstep(0.24, 0.78, m1 * 0.65 + m2 * 0.35);

        vec3 rootLush = vec3(0.20, 0.38, 0.13);
        vec3 rootWarm = vec3(0.33, 0.47, 0.16);
        vec3 rootCol = mix(rootLush, rootWarm, patchTone);

        // Tip shifts stochastically between rich Tiny Glade sage-emerald, sunlit chartreuse & golden straw!
        vec3 tipEmerald = vec3(0.36, 0.57, 0.19);
        vec3 tipGolden = vec3(0.58, 0.66, 0.23);
        vec3 tipStraw = vec3(0.66, 0.64, 0.27);
        vec3 tipCol = mix(tipEmerald, tipGolden, clamp(patchTone * 0.65 + vTuftHue * 0.45, 0.0, 1.0));
        tipCol = mix(tipCol, tipStraw, smoothstep(0.78, 0.98, vTuftHue) * 0.55);

        // Shimmering sheen when a wind gust bends the flat of the blade toward the sky!
        tipCol += vec3(0.08, 0.09, 0.04) * vGustHighlight * vBladeH;

        diffuseColor.rgb = mix(rootCol, tipCol, pow(vBladeH, 0.78));
        `
      )
      .replace(
        "#include <normal_fragment_begin>",
        /* glsl */ `
        #include <normal_fragment_begin>
        normal = normalize(vUpViewNormal);
        `
      )
      .replace(
        "#include <dithering_fragment>",
        /* glsl */ `
        #include <dithering_fragment>
        // Subtle warm golden-hour subsurface tip glow + SSAO skip marker (alpha = 0.25)
        vec3 viewDirW = normalize(cameraPosition - vGrassWorld);
        float backSun = pow(clamp(dot(-viewDirW, normalize(uSunDir)), 0.0, 1.0), 2.8) * vBladeH;
        gl_FragColor.rgb += uSunColor * backSun * 0.16;
        gl_FragColor.a = 0.25;
        `
      );
  };

  const grassInst = new THREE.InstancedMesh(tuftGeo, grassMat, TUFT_COUNT);
  grassInst.receiveShadow = true;
  grassInst.castShadow = false;
  grassInst.frustumCulled = false;

  let tPlaced = 0;
  for (let attempt = 0; attempt < TUFT_COUNT * 4 && tPlaced < TUFT_COUNT; attempt++) {
    // Ultra-plush carpet density right in foreground & mid-ground clearing (r < 16m)!
    const uRad = rng();
    const r = uRad < 0.80 ? Math.pow(rng(), 0.62) * 15.5 : 13.5 + rng() * 17.5;
    const ang = rng() * Math.PI * 2;
    const gx = -0.65 + Math.cos(ang) * r;
    const gz = -5.2 + Math.sin(ang) * r;

    if (isInsideSolidFootprint(gx, gz, 0.16)) continue;
    if (isInsideAgriculturalClearance(gx, gz, 0.08)) continue;
    const dPath = distToPath(gx, gz);
    const f = sampleGladeField(gx, gz);

    // Hug right up to the outer Voronoi cobblestones (0.58m..0.85m soft feathered verge — zero bare dirt moat!)
    const cobbleClear = gz > -5.1 ? 0.72 : 0.56;
    if (dPath < cobbleClear) continue;
    if (dPath < cobbleClear + 0.28 && rng() > (dPath - cobbleClear) / 0.28) continue;
    if (f.courtyardWeight > 0.42 && f.wallClutterWeight < 0.20) continue;

    // Cozy knee/ankle-high Tiny Glade tuft scale, shorter right beside cobblestones & taller along walls!
    const vergeShorten = dPath < cobbleClear + 0.45 ? 0.58 + 0.42 * ((dPath - cobbleClear) / 0.45) : 1.0;
    const wallLush = 1.0 + f.wallClutterWeight * 0.42;
    const scXZ = (0.92 + rng() * 0.45) * vergeShorten;
    const scY = (0.76 + rng() * 0.48) * wallLush * vergeShorten;

    dummy.position.set(gx, f.height - 0.015, gz);
    dummy.rotation.set(0, rng() * Math.PI * 2, 0);
    dummy.scale.set(scXZ, scY, scXZ);
    dummy.updateMatrix();
    grassInst.setMatrixAt(tPlaced, dummy.matrix);

    aTuftSeed[tPlaced * 2 + 0] = rng();
    aTuftSeed[tPlaced * 2 + 1] = rng();
    tPlaced++;
  }
  grassInst.count = tPlaced;
  tuftGeo.setAttribute("aTuftSeed", new THREE.InstancedBufferAttribute(aTuftSeed, 2));
  grassInst.instanceMatrix.needsUpdate = true;
  group.add(grassInst);

  // ============================================================================
  // 4. DAINTY TINY GLADE MEADOW FLORETS (Wild Daisies, Pink Clover, Buttercups — tg_23.jpg!)
  // ============================================================================
  const FLORET_COUNT = 2200;
  const floretGeo = new THREE.PlaneGeometry(0.16, 0.16);
  floretGeo.rotateX(-Math.PI * 0.38);
  floretGeo.translate(0, 0.14, 0);

  const floretColors = new Float32Array(FLORET_COUNT * 3);
  const floretPalette = [
    new THREE.Color("#fff6e3"), // Wild white chamomile / daisy
    new THREE.Color("#f7b2c9"), // Soft meadow clover pink (just like tg_23.jpg!)
    new THREE.Color("#ffd95e"), // Golden buttercup
    new THREE.Color("#c9a3ff"), // Tiny wild thyme violet
  ];

  const floretMat = new THREE.MeshStandardMaterial({
    map: floretTex,
    alphaTest: 0.45,
    roughness: 0.85,
    side: THREE.DoubleSide,
  });
  floretMat.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = uTime;
    shader.uniforms.uWind = uWind;
    shader.vertexShader = shader.vertexShader
      .replace(
        "#include <common>",
        /* glsl */ `
        #include <common>
        attribute vec3 aFloretCol;
        varying vec3 vFloretCol;
        varying vec3 vFloretUpView;
        uniform float uTime;
        uniform float uWind;
        ${GLSL_WIND_NOISE}
        `
      )
      .replace(
        "#include <begin_vertex>",
        /* glsl */ `
        #include <begin_vertex>
        vFloretCol = aFloretCol;
        vec3 rootW = (modelMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz;
        vec2 wDir = normalize(vec2(0.82, 0.57));
        float gust = smoothstep(0.45, 0.85, gFbmWind(rootW.xz * 0.095 - wDir * uTime * 0.88)) * uWind;
        transformed.x += (sin(uTime * 1.6 + rootW.x * 3.1) * 0.015 + gust * 0.08);
        vFloretUpView = normalize((viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz);
        `
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        "#include <common>",
        "#include <common>\nvarying vec3 vFloretCol;\nvarying vec3 vFloretUpView;"
      )
      .replace(
        "#include <color_fragment>",
        "#include <color_fragment>\ndiffuseColor.rgb *= vFloretCol;"
      )
      .replace(
        "#include <normal_fragment_begin>",
        "#include <normal_fragment_begin>\nnormal = normalize(vFloretUpView);"
      )
      .replace(
        "#include <dithering_fragment>",
        "#include <dithering_fragment>\ngl_FragColor.a = 0.25;"
      );
  };

  const floretInst = new THREE.InstancedMesh(floretGeo, floretMat, FLORET_COUNT);
  floretInst.receiveShadow = true;
  floretInst.frustumCulled = false;

  let flPlaced = 0;
  for (let attempt = 0; attempt < FLORET_COUNT * 5 && flPlaced < FLORET_COUNT; attempt++) {
    const r = Math.pow(rng(), 0.62) * 23.0;
    const ang = rng() * Math.PI * 2;
    const fx = -0.7 + Math.cos(ang) * r;
    const fz = -4.5 + Math.sin(ang) * r;

    if (isInsideSolidFootprint(fx, fz, 0.35)) continue;
    if (isInsideAgriculturalClearance(fx, fz, 0.22)) continue;
    const dPath = distToPath(fx, fz);
    if (dPath < 1.08) continue;
    const f = sampleGladeField(fx, fz);
    if (f.courtyardWeight > 0.35) continue;
    // Cluster florets in natural patches!
    if (fbm2D(fx * 0.32 + 9.2, fz * 0.32 - 3.4, 2) < -0.08 && rng() > 0.25) continue;

    dummy.position.set(fx, f.height + 0.03, fz);
    dummy.rotation.set(0, rng() * Math.PI * 2, 0);
    dummy.scale.setScalar(0.75 + rng() * 0.65);
    dummy.updateMatrix();
    floretInst.setMatrixAt(flPlaced, dummy.matrix);

    const cp = floretPalette[Math.floor(rng() * floretPalette.length)];
    floretColors[flPlaced * 3 + 0] = cp.r;
    floretColors[flPlaced * 3 + 1] = cp.g;
    floretColors[flPlaced * 3 + 2] = cp.b;
    flPlaced++;
  }
  floretInst.count = flPlaced;
  floretGeo.setAttribute("aFloretCol", new THREE.InstancedBufferAttribute(floretColors, 3));
  floretInst.instanceMatrix.needsUpdate = true;
  group.add(floretInst);

  // ============================================================================
  // 5. SHADOW-RECEIVING LAVENDER/LUPINE SPIKES WITH STOCHASTIC WIND + HERB POTS!
  // ============================================================================
  const FLOWER_COUNT = 1350;
  const fPlaneA = new THREE.PlaneGeometry(0.36, 0.58);
  fPlaneA.translate(0, 0.28, 0);
  const fPlaneB = new THREE.PlaneGeometry(0.36, 0.58);
  fPlaneB.rotateY(Math.PI * 0.5);
  fPlaneB.translate(0, 0.28, 0);
  const flowerGeo = mergeSimpleGeometries([fPlaneA, fPlaneB]);

  const fColorAttr = new Float32Array(FLOWER_COUNT * 3);
  const flowerPalette = [
    new THREE.Color("#9b6be8"),
    new THREE.Color("#7f5fd9"),
    new THREE.Color("#d67ab8"),
    new THREE.Color("#b584f2"),
    new THREE.Color("#f5e3b8"),
    new THREE.Color("#e36856"),
  ];

  const flowerMat = new THREE.MeshStandardMaterial({
    map: flowerTex,
    alphaTest: 0.44,
    roughness: 0.86,
    side: THREE.DoubleSide,
  });
  flowerMat.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = uTime;
    shader.uniforms.uWind = uWind;
    shader.vertexShader = shader.vertexShader
      .replace(
        "#include <common>",
        /* glsl */ `
        #include <common>
        attribute vec3 aFlowerTint;
        varying vec3 vTint;
        varying vec2 vFlUv;
        varying vec3 vFlUpView;
        uniform float uTime;
        uniform float uWind;
        ${GLSL_WIND_NOISE}
        `
      )
      .replace(
        "#include <begin_vertex>",
        /* glsl */ `
        #include <begin_vertex>
        vTint = aFlowerTint;
        vFlUv = uv;
        vec3 rootW = (modelMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz;
        float h = clamp(position.y / 0.58, 0.0, 1.0);
        float phase = fract(sin(dot(rootW.xz, vec2(12.9898, 78.233))) * 43758.5453) * 6.28318;
        vec2 wDir = normalize(vec2(0.82, 0.57));
        float gust = smoothstep(0.45, 0.85, gFbmWind(rootW.xz * 0.095 - wDir * uTime * 0.88)) * uWind;
        float sway = (sin(uTime * 1.45 + phase) * 0.015 + gust * 0.095 + sin(uTime * 6.5 + phase * 2.0) * 0.025 * gust) * h * h;
        transformed.x += sway;
        transformed.z += sway * 0.5;
        vFlUpView = normalize((viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz);
        `
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        "#include <common>",
        "#include <common>\nvarying vec3 vTint;\nvarying vec2 vFlUv;\nvarying vec3 vFlUpView;"
      )
      .replace(
        "#include <color_fragment>",
        /* glsl */ `
        #include <color_fragment>
        float isBlossom = smoothstep(0.01, 0.08, diffuseColor.r - diffuseColor.g + 0.06) * smoothstep(0.18, 0.36, vFlUv.y);
        diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vTint * 1.15, isBlossom);
        `
      )
      .replace(
        "#include <normal_fragment_begin>",
        "#include <normal_fragment_begin>\nnormal = normalize(vFlUpView);"
      )
      .replace(
        "#include <dithering_fragment>",
        "#include <dithering_fragment>\ngl_FragColor.a = 0.25;"
      );
  };

  const flowerInst = new THREE.InstancedMesh(flowerGeo, flowerMat, FLOWER_COUNT);
  flowerInst.receiveShadow = true;
  flowerInst.frustumCulled = false;

  let fPlaced = 0;
  // Window-box flowers + 3 Courtyard Round Terracotta Herb Pots (synced to BVHTree-verified coordinates!)
  const planterSpots: [number, number, number, number][] = [
    [-3.30, 2.59, -0.665, 0.30], // Upper South-Left flowerbox
    [0.16, 0.77, -0.665, 0.28],  // Lower South-Right flowerbox
    [-2.90, 0.33, -0.78, 0.42],  // Herb Pot 1 beside Ostium
    [1.28, 0.33, -2.86, 0.42],   // Herb Pot 2 beside Labrum
    [-4.48, 0.33, -3.12, 0.42],  // Herb Pot 3 beside Pergola
  ];
  for (const [wx, wy, wz, pScale] of planterSpots) {
    for (let k = 0; k < 5 && fPlaced < FLOWER_COUNT; k++) {
      const ang = (k / 5) * Math.PI * 2;
      const rad = pScale > 0.35 ? 0.08 : (k - 2) * 0.12;
      dummy.position.set(
        wx + (pScale > 0.35 ? Math.cos(ang) * rad : rad),
        wy,
        wz + (pScale > 0.35 ? Math.sin(ang) * rad : 0)
      );
      dummy.rotation.set(0.10, rng() * Math.PI * 2, 0);
      dummy.scale.setScalar(pScale + rng() * 0.08);
      dummy.updateMatrix();
      flowerInst.setMatrixAt(fPlaced, dummy.matrix);
      const c = flowerPalette[k % 4];
      fColorAttr[fPlaced * 3 + 0] = c.r;
      fColorAttr[fPlaced * 3 + 1] = c.g;
      fColorAttr[fPlaced * 3 + 2] = c.b;
      fPlaced++;
    }
  }

  for (let attempt = 0; attempt < FLOWER_COUNT * 8 && fPlaced < FLOWER_COUNT; attempt++) {
    const r = Math.pow(rng(), 0.68) * 22.0;
    const ang = rng() * Math.PI * 2;
    const fx = -0.6 + Math.cos(ang) * r;
    const fz = -2.8 + Math.sin(ang) * r;

    if (isInsideSolidFootprint(fx, fz, 0.42)) continue;
    if (isInsideAgriculturalClearance(fx, fz, 0.28)) continue;
    if (distToWalls(fx, fz) < 0.34) continue;
    if (distToPath(fx, fz) < 1.15) continue;
    const f = sampleGladeField(fx, fz);
    if (f.courtyardWeight > 0.45 && f.wallClutterWeight < 0.35) continue;

    const prob = f.wallClutterWeight * 0.90 + (f.pathWeight > 0.04 ? 0.28 : 0.04);
    if (rng() > prob) continue;

    const sc = (0.58 + rng() * 0.48) * (0.85 + 0.28 * f.wallClutterWeight);
    dummy.position.set(fx, f.height - 0.02, fz);
    dummy.rotation.set((rng() - 0.5) * 0.12, rng() * Math.PI * 2, (rng() - 0.5) * 0.12);
    dummy.scale.setScalar(sc);
    dummy.updateMatrix();
    flowerInst.setMatrixAt(fPlaced, dummy.matrix);

    const pick = rng();
    const c =
      pick < 0.38
        ? flowerPalette[0]
        : pick < 0.62
        ? flowerPalette[1]
        : pick < 0.78
        ? flowerPalette[3]
        : pick < 0.90
        ? flowerPalette[2]
        : pick < 0.96
        ? flowerPalette[4]
        : flowerPalette[5];
    fColorAttr[fPlaced * 3 + 0] = c.r;
    fColorAttr[fPlaced * 3 + 1] = c.g;
    fColorAttr[fPlaced * 3 + 2] = c.b;
    fPlaced++;
  }
  flowerInst.count = fPlaced;
  flowerGeo.setAttribute("aFlowerTint", new THREE.InstancedBufferAttribute(fColorAttr, 3));
  flowerInst.instanceMatrix.needsUpdate = true;
  group.add(flowerInst);

  // ============================================================================
  // 6. TRUE SOLID 3D SCULPTED HEDERA IVY LEAVES & 5-PETAL CLIMBING BLOSSOMS
  //    Individual 3-lobed cordate 3D leaves + cupped blossoms anchored directly
  //    by petiole to Blender 3D woody stems, rafters, tendrils & masonry!
  // ============================================================================
  type RawIvyLeafTuple = [
    number,
    number,
    number,
    number,
    number,
    number,
    number,
    number,
    number,
    number,
    number,
    number,
  ];

  let allIvyTuples: RawIvyLeafTuple[] = [];
  if (anchors.ivyLeaves && anchors.ivyLeaves.length > 0) {
    allIvyTuples = anchors.ivyLeaves;
  } else if (anchors.ivyNodes && anchors.ivyNodes.length > 0) {
    // Safe fallback if loading an older villa_anchors.json without ivyLeaves:
    // synthesize discrete individual 3D leaves (ZERO billboard/rosette cards!)
    const upRef = new THREE.Vector3(0, 1, 0);
    const altRef = new THREE.Vector3(1, 0, 0);
    const fN = new THREE.Vector3();
    const fT1 = new THREE.Vector3();
    const fT2 = new THREE.Vector3();
    const fD = new THREE.Vector3();
    for (const nd of anchors.ivyNodes) {
      fN.set(nd.n[0], nd.n[1], nd.n[2]);
      if (fN.lengthSq() < 1e-6) fN.set(0, 0, 1);
      else fN.normalize();
      fT1.crossVectors(Math.abs(fN.y) < 0.9 ? upRef : altRef, fN).normalize();
      fT2.crossVectors(fN, fT1).normalize();
      const subCount = 3;
      for (let k = 0; k < subCount; k++) {
        const ang = (k / subCount) * Math.PI * 2 + rng() * 1.4;
        fD.copy(fT1)
          .multiplyScalar(Math.cos(ang))
          .addScaledVector(fT2, Math.sin(ang))
          .addScaledVector(fN, 0.16)
          .normalize();
        const lSize = Math.max(0.055, Math.min(0.145, nd.s * (0.42 + rng() * 0.24)));
        allIvyTuples.push([
          nd.p[0] + fN.x * 0.008,
          nd.p[1] + fN.y * 0.008,
          nd.p[2] + fN.z * 0.008,
          fD.x,
          fD.y,
          fD.z,
          fN.x,
          fN.y,
          fN.z,
          lSize,
          nd.tip,
          0,
        ]);
      }
      if (rng() < 0.075 && nd.p[1] > 0.55) {
        allIvyTuples.push([
          nd.p[0] + fN.x * 0.018,
          nd.p[1] + fN.y * 0.018,
          nd.p[2] + fN.z * 0.018,
          fT2.x,
          fT2.y,
          fT2.z,
          fN.x,
          fN.y,
          fN.z,
          0.068 + rng() * 0.024,
          nd.tip,
          1,
        ]);
      }
    }
  }

  const leafTuples: RawIvyLeafTuple[] = [];
  const blossomTuples: RawIvyLeafTuple[] = [];
  for (const tup of allIvyTuples) {
    if (Math.round(tup[11]) === 1) {
      blossomTuples.push(tup);
    } else {
      leafTuples.push(tup);
    }
  }

  const ivyLeafGeo = createSculpted3DIvyLeafGeometry();
  const ivyLeafAlloc = Math.max(1, leafTuples.length);
  const aIvyCol = new Float32Array(ivyLeafAlloc * 3);
  const aIvyPhase = new Float32Array(ivyLeafAlloc);

  // Painterly Tiny Glade desaturated sage-olive -> moss-sage -> sunlit tender sage-gold
  const cIvyDeep = new THREE.Color("#436630");
  const cIvyMid = new THREE.Color("#698842");
  const cIvyTip = new THREE.Color("#9ab259");

  const ivyLeafMat = new THREE.MeshStandardMaterial({
    color: "#ffffff",
    roughness: 0.80,
    metalness: 0.0,
    side: THREE.DoubleSide,
  });

  ivyLeafMat.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = uTime;
    shader.uniforms.uWind = uWind;
    shader.uniforms.uSunDir = uSunDir;
    shader.uniforms.uSunColor = uSunColor;

    shader.vertexShader = shader.vertexShader
      .replace(
        "#include <common>",
        /* glsl */ `
        #include <common>
        attribute vec3 aIvyCol;
        attribute float aIvyPhase;
        varying vec3 vIvyCol;
        varying vec2 vLeafUv;
        varying vec3 vIvyWorld;
        varying vec3 vIvySoftViewN;
        uniform float uTime;
        uniform float uWind;
        ${GLSL_WIND_NOISE}
        `
      )
      .replace(
        "#include <begin_vertex>",
        /* glsl */ `
        #include <begin_vertex>
        vIvyCol = aIvyCol;
        vLeafUv = uv;

        // Petiole attachment at local (0, 0, 0) stays pinned to stem; blade flutters along +Y lever arm!
        vec3 petioleW = (modelMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz;
        vec2 wDir = normalize(vec2(0.82, 0.57));
        float gust = smoothstep(0.42, 0.86, gFbmWind(petioleW.xz * 0.14 - wDir * uTime * 0.86 + petioleW.y * 0.07)) * uWind;
        float lever = clamp(position.y, 0.0, 1.0);
        float calmSway = sin(uTime * (1.85 + fract(aIvyPhase * 0.31) * 0.85) + aIvyPhase) * 0.026 * min(1.0, uWind);
        float gustFlutter = sin(uTime * (7.1 + fract(aIvyPhase * 0.73) * 4.4) + aIvyPhase * 1.9) * 0.082 * gust;
        transformed.z += (calmSway + gustFlutter + gust * 0.05) * lever;
        transformed.x += (calmSway * 0.42 + gustFlutter * 0.52) * lever * lever;

        vIvyWorld = (modelMatrix * instanceMatrix * vec4(transformed, 1.0)).xyz;

        // Painterly outward-and-upward hemisphere bias blended with sculpted 3D V-fold leaf normals
        vec3 outW = normalize(mat3(modelMatrix) * normalize(instanceMatrix[2].xyz) + vec3(0.0, 0.36, 0.0));
        vIvySoftViewN = normalize((viewMatrix * vec4(outW, 0.0)).xyz);
        `
      );

    shader.fragmentShader = shader.fragmentShader
      .replace(
        "#include <common>",
        /* glsl */ `
        #include <common>
        varying vec3 vIvyCol;
        varying vec2 vLeafUv;
        varying vec3 vIvyWorld;
        varying vec3 vIvySoftViewN;
        uniform vec3 uSunDir;
        uniform vec3 uSunColor;
        `
      )
      .replace(
        "#include <color_fragment>",
        /* glsl */ `
        #include <color_fragment>
        vec3 leafCol = vIvyCol;

        // Darker petiole base AO right where the leaf tucks into the stem/wall
        float petioleAO = mix(0.68, 1.0, smoothstep(0.0, 0.25, vLeafUv.y));
        leafCol *= petioleAO;

        // Delicate paler sage-cream central midrib vein + two lateral Hedera lobe veins
        float dxLeaf = abs(vLeafUv.x - 0.5);
        float midVein = smoothstep(0.035, 0.0, dxLeaf) * (1.0 - vLeafUv.y * 0.7);
        float tLat = clamp(dxLeaf / 0.48, 0.0, 1.0);
        float latDist = abs(vLeafUv.y - (0.14 + tLat * 0.21)) * 0.92;
        float latVein = smoothstep(0.025, 0.0, latDist) * smoothstep(0.015, 0.075, dxLeaf) * (1.0 - tLat * 0.72) * step(dxLeaf, 0.50);
        float veinMask = clamp(midVein + latVein * 0.72, 0.0, 1.0);

        vec3 veinTint = mix(leafCol * 1.30, vec3(0.46, 0.54, 0.27), 0.36);
        leafCol = mix(leafCol, veinTint, veinMask * 0.46);

        // Subtle crisp margin separation so overlapping 3D leaves read individually
        float marginGlow = smoothstep(0.28, 0.50, dxLeaf + max(0.0, vLeafUv.y - 0.56) * 0.45);
        leafCol *= (1.0 + marginGlow * 0.055);

        diffuseColor.rgb = leafCol;
        `
      )
      .replace(
        "#include <normal_fragment_begin>",
        /* glsl */ `
        #include <normal_fragment_begin>
        // Preserve crisp 3D V-folded leaf facet relief while preventing harsh black undersides
        normal = normalize(mix(normal, vIvySoftViewN, 0.36));
        `
      )
      .replace(
        "#include <dithering_fragment>",
        /* glsl */ `
        #include <dithering_fragment>
        vec3 vDir = normalize(cameraPosition - vIvyWorld);
        float sss = pow(clamp(dot(-vDir, normalize(uSunDir)), 0.0, 1.0), 2.5) * (0.45 + 0.55 * vLeafUv.y);
        gl_FragColor.rgb += uSunColor * sss * 0.16;
        gl_FragColor.a = 0.25;
        `
      );
  };

  const ivyLeafInst = new THREE.InstancedMesh(ivyLeafGeo, ivyLeafMat, ivyLeafAlloc);
  ivyLeafInst.count = leafTuples.length;
  ivyLeafInst.castShadow = true;
  ivyLeafInst.receiveShadow = true;
  ivyLeafInst.frustumCulled = false;

  const vecD = new THREE.Vector3();
  const vecN = new THREE.Vector3();
  const vecRight = new THREE.Vector3();
  const bRight = new THREE.Vector3();
  const bUp = new THREE.Vector3();
  const tmpScale = new THREE.Vector3();
  const basisMat = new THREE.Matrix4();
  const tmpCol = new THREE.Color();

  for (let i = 0; i < leafTuples.length; i++) {
    const [px, py, pz, dx, dy, dz, nx, ny, nz, rawSize, rawTip] = leafTuples[i];

    vecD.set(dx, dy, dz);
    if (vecD.lengthSq() < 1e-8) vecD.set(0, 1, 0);
    else vecD.normalize();

    vecN.set(nx, ny, nz);
    vecN.addScaledVector(vecD, -vecN.dot(vecD));
    if (vecN.lengthSq() < 1e-8) {
      vecN.set(Math.abs(vecD.y) < 0.9 ? 0 : 1, Math.abs(vecD.y) < 0.9 ? 1 : 0, 0);
      vecN.addScaledVector(vecD, -vecN.dot(vecD));
    }
    vecN.normalize();

    vecRight.crossVectors(vecD, vecN).normalize();
    vecN.crossVectors(vecRight, vecD).normalize();

    const leafSize = Math.max(0.03, rawSize);
    basisMat.makeBasis(vecRight, vecD, vecN);
    basisMat.scale(tmpScale.set(leafSize * (0.94 + rng() * 0.12), leafSize, leafSize));
    basisMat.setPosition(px, py, pz);
    ivyLeafInst.setMatrixAt(i, basisMat);

    const ageTip = Math.max(0, Math.min(1, rawTip));
    if (ageTip < 0.5) {
      tmpCol.copy(cIvyDeep).lerp(cIvyMid, ageTip * 2.0);
    } else {
      tmpCol.copy(cIvyMid).lerp(cIvyTip, (ageTip - 0.5) * 2.0);
    }
    tmpCol.offsetHSL((rng() - 0.5) * 0.026, (rng() - 0.5) * 0.055, (rng() - 0.5) * 0.042);
    aIvyCol[i * 3 + 0] = tmpCol.r;
    aIvyCol[i * 3 + 1] = tmpCol.g;
    aIvyCol[i * 3 + 2] = tmpCol.b;
    aIvyPhase[i] = rng() * Math.PI * 2;
  }

  ivyLeafGeo.setAttribute("aIvyCol", new THREE.InstancedBufferAttribute(aIvyCol, 3));
  ivyLeafGeo.setAttribute("aIvyPhase", new THREE.InstancedBufferAttribute(aIvyPhase, 1));
  ivyLeafInst.instanceMatrix.needsUpdate = true;
  group.add(ivyLeafInst);

  // 3D Sculpted 5-Petal Cupped Climbing Blossoms (kind === 1)
  const ivyBlossomGeo = createSculpted3DIvyBlossomGeometry();
  const ivyBlossomAlloc = Math.max(1, blossomTuples.length);
  const aBlossomCol = new Float32Array(ivyBlossomAlloc * 3);
  const aBlossomPhase = new Float32Array(ivyBlossomAlloc);

  const climbingBlossomPalette = [
    new THREE.Color("#e37e6b"), // Tiny Glade salmon-coral
    new THREE.Color("#efa395"), // Dusty-rose
    new THREE.Color("#f8ebd4"), // Warm cream
  ];

  const ivyBlossomMat = new THREE.MeshStandardMaterial({
    color: "#ffffff",
    roughness: 0.78,
    metalness: 0.0,
    side: THREE.DoubleSide,
  });

  ivyBlossomMat.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = uTime;
    shader.uniforms.uWind = uWind;
    shader.uniforms.uSunDir = uSunDir;
    shader.uniforms.uSunColor = uSunColor;

    shader.vertexShader = shader.vertexShader
      .replace(
        "#include <common>",
        /* glsl */ `
        #include <common>
        attribute vec3 aBlossomCol;
        attribute float aBlossomPhase;
        varying vec3 vBlossomCol;
        varying vec2 vBlossomUv;
        varying vec3 vBlossomWorld;
        varying vec3 vBlossomSoftN;
        uniform float uTime;
        uniform float uWind;
        ${GLSL_WIND_NOISE}
        `
      )
      .replace(
        "#include <begin_vertex>",
        /* glsl */ `
        #include <begin_vertex>
        vBlossomCol = aBlossomCol;
        vBlossomUv = uv;

        vec3 stemW = (modelMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz;
        vec2 wDir = normalize(vec2(0.82, 0.57));
        float gust = smoothstep(0.42, 0.86, gFbmWind(stemW.xz * 0.14 - wDir * uTime * 0.86 + stemW.y * 0.07)) * uWind;
        float nod = (sin(uTime * 2.1 + aBlossomPhase) * 0.022 * min(1.0, uWind) + sin(uTime * 6.8 + aBlossomPhase * 1.7) * 0.065 * gust) * uv.y;
        transformed.x += nod;
        transformed.y += nod * 0.65;

        vBlossomWorld = (modelMatrix * instanceMatrix * vec4(transformed, 1.0)).xyz;
        vec3 outW = normalize(mat3(modelMatrix) * normalize(instanceMatrix[2].xyz) + vec3(0.0, 0.35, 0.0));
        vBlossomSoftN = normalize((viewMatrix * vec4(outW, 0.0)).xyz);
        `
      );

    shader.fragmentShader = shader.fragmentShader
      .replace(
        "#include <common>",
        /* glsl */ `
        #include <common>
        varying vec3 vBlossomCol;
        varying vec2 vBlossomUv;
        varying vec3 vBlossomWorld;
        varying vec3 vBlossomSoftN;
        uniform vec3 uSunDir;
        uniform vec3 uSunColor;
        `
      )
      .replace(
        "#include <color_fragment>",
        /* glsl */ `
        #include <color_fragment>
        if (vBlossomUv.x < 0.5) {
          // Warm golden-amber stamen cushion center
          vec3 stamenDeep = vec3(0.68, 0.32, 0.05);
          vec3 stamenGold = vec3(0.95, 0.68, 0.14);
          diffuseColor.rgb = mix(stamenDeep, stamenGold, vBlossomUv.y);
        } else {
          // Cupped 3D petal: warm creamy-honey throat grading into salmon-coral / dusty-rose / cream
          vec3 throatWarm = mix(vBlossomCol * 0.82, vec3(0.92, 0.78, 0.46), 0.38);
          vec3 petalTip = vBlossomCol * 1.06;
          diffuseColor.rgb = mix(throatWarm, petalTip, smoothstep(0.08, 0.88, vBlossomUv.y));
        }
        `
      )
      .replace(
        "#include <normal_fragment_begin>",
        /* glsl */ `
        #include <normal_fragment_begin>
        normal = normalize(mix(normal, vBlossomSoftN, 0.38));
        `
      )
      .replace(
        "#include <dithering_fragment>",
        /* glsl */ `
        #include <dithering_fragment>
        vec3 vDir = normalize(cameraPosition - vBlossomWorld);
        float sss = pow(clamp(dot(-vDir, normalize(uSunDir)), 0.0, 1.0), 2.4);
        gl_FragColor.rgb += uSunColor * sss * 0.18;
        gl_FragColor.a = 0.25;
        `
      );
  };

  const ivyBlossomInst = new THREE.InstancedMesh(ivyBlossomGeo, ivyBlossomMat, ivyBlossomAlloc);
  ivyBlossomInst.count = blossomTuples.length;
  ivyBlossomInst.castShadow = true;
  ivyBlossomInst.receiveShadow = true;
  ivyBlossomInst.frustumCulled = false;

  for (let i = 0; i < blossomTuples.length; i++) {
    const [px, py, pz, dx, dy, dz, nx, ny, nz, rawSize] = blossomTuples[i];

    vecD.set(dx, dy, dz);
    if (vecD.lengthSq() < 1e-8) vecD.set(0, 1, 0);
    else vecD.normalize();

    vecN.set(nx, ny, nz);
    vecN.addScaledVector(vecD, -vecN.dot(vecD));
    if (vecN.lengthSq() < 1e-8) {
      vecN.set(Math.abs(vecD.y) < 0.9 ? 0 : 1, Math.abs(vecD.y) < 0.9 ? 1 : 0, 0);
      vecN.addScaledVector(vecD, -vecN.dot(vecD));
    }
    vecN.normalize();

    vecRight.crossVectors(vecD, vecN).normalize();
    vecN.crossVectors(vecRight, vecD).normalize();

    // Natural petal spin in-plane around surface normal +Z
    const spin = rng() * Math.PI * 2;
    const cs = Math.cos(spin);
    const sn = Math.sin(spin);
    bRight.copy(vecRight).multiplyScalar(cs).addScaledVector(vecD, sn);
    bUp.copy(vecD).multiplyScalar(cs).addScaledVector(vecRight, -sn);

    const bSize = Math.max(0.035, rawSize);
    basisMat.makeBasis(bRight, bUp, vecN);
    basisMat.scale(tmpScale.setScalar(bSize));
    basisMat.setPosition(px, py, pz);
    ivyBlossomInst.setMatrixAt(i, basisMat);

    const pick = rng();
    const baseBc =
      pick < 0.36
        ? climbingBlossomPalette[0]
        : pick < 0.72
        ? climbingBlossomPalette[1]
        : climbingBlossomPalette[2];
    tmpCol.copy(baseBc).offsetHSL((rng() - 0.5) * 0.018, (rng() - 0.5) * 0.05, (rng() - 0.5) * 0.035);
    aBlossomCol[i * 3 + 0] = tmpCol.r;
    aBlossomCol[i * 3 + 1] = tmpCol.g;
    aBlossomCol[i * 3 + 2] = tmpCol.b;
    aBlossomPhase[i] = rng() * Math.PI * 2;
  }

  ivyBlossomGeo.setAttribute("aBlossomCol", new THREE.InstancedBufferAttribute(aBlossomCol, 3));
  ivyBlossomGeo.setAttribute("aBlossomPhase", new THREE.InstancedBufferAttribute(aBlossomPhase, 1));
  ivyBlossomInst.instanceMatrix.needsUpdate = true;
  group.add(ivyBlossomInst);

  // ============================================================================
  // 7. SOFT CURLING CHIMNEY HEARTH PUFFS & SUNLIT POLLEN MOTES
  // ============================================================================
  const SMOKE_COUNT = 16;
  const smokeGeo = new THREE.PlaneGeometry(0.68, 0.68);
  const smokeSeeds = new Float32Array(SMOKE_COUNT);
  for (let i = 0; i < SMOKE_COUNT; i++) smokeSeeds[i] = i / SMOKE_COUNT;
  smokeGeo.setAttribute("aSmokeSeed", new THREE.InstancedBufferAttribute(smokeSeeds, 1));

  const smokeMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: {
      uMap: { value: puffTex },
      uTime,
      uWind,
      uOrigin: { value: new THREE.Vector3(...anchors.chimneyTop) },
      uTint: { value: new THREE.Color("#f7e7dc") },
    },
    vertexShader: /* glsl */ `
      attribute float aSmokeSeed;
      uniform float uTime;
      uniform float uWind;
      uniform vec3 uOrigin;
      varying vec2 vUv;
      varying float vAlpha;

      void main() {
        vUv = uv;
        float life = fract(aSmokeSeed + uTime * 0.09);
        float curlA = sin(life * 5.8 + aSmokeSeed * 18.8 + uTime * 0.7);
        float curlB = cos(life * 4.5 + aSmokeSeed * 12.4 - uTime * 0.6);
        float sc = 0.28 + pow(life, 0.85) * 1.35;
        vec3 pos = uOrigin + vec3(
          pow(life, 1.3) * 1.85 * max(0.35, uWind) + curlA * (0.12 + life * 0.45),
          life * 3.1,
          -life * 0.65 + curlB * (0.12 + life * 0.42)
        );
        vAlpha = smoothstep(0.0, 0.22, life) * (1.0 - smoothstep(0.42, 1.0, life)) * 0.24;
        vec3 camRight = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]);
        vec3 camUp = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);
        vec3 wp = pos + (camRight * position.x + camUp * position.y) * sc;
        gl_Position = projectionMatrix * viewMatrix * vec4(wp, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform sampler2D uMap;
      uniform vec3 uTint;
      varying vec2 vUv;
      varying float vAlpha;
      void main() {
        vec4 t = texture2D(uMap, vUv);
        gl_FragColor = vec4(uTint, t.a * vAlpha);
      }
    `,
  });

  const smokeInst = new THREE.InstancedMesh(smokeGeo, smokeMat, SMOKE_COUNT);
  smokeInst.frustumCulled = false;
  for (let i = 0; i < SMOKE_COUNT; i++) smokeInst.setMatrixAt(i, ident);
  smokeInst.instanceMatrix.needsUpdate = true;
  group.add(smokeInst);

  const MOTE_COUNT = 120;
  const moteGeo = new THREE.BufferGeometry();
  const motePos = new Float32Array(MOTE_COUNT * 3);
  const motePhase = new Float32Array(MOTE_COUNT);
  for (let i = 0; i < MOTE_COUNT; i++) {
    motePos[i * 3 + 0] = (rng() - 0.5) * 26.0;
    motePos[i * 3 + 1] = 0.6 + rng() * 5.2;
    motePos[i * 3 + 2] = -3.0 + (rng() - 0.5) * 24.0;
    motePhase[i] = rng() * 100.0;
  }
  moteGeo.setAttribute("position", new THREE.BufferAttribute(motePos, 3));
  moteGeo.setAttribute("aPhase", new THREE.BufferAttribute(motePhase, 1));

  const moteMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: { uTime, uSunColor },
    vertexShader: /* glsl */ `
      attribute float aPhase;
      uniform float uTime;
      varying float vTwinkle;
      void main() {
        vec3 p = position;
        p.x += sin(uTime * 0.45 + aPhase) * 0.85;
        p.y += cos(uTime * 0.35 + aPhase * 1.3) * 0.45;
        p.z += sin(uTime * 0.38 + aPhase * 0.7) * 0.85;
        vTwinkle = 0.35 + 0.65 * (0.5 + 0.5 * sin(uTime * 1.9 + aPhase * 2.1));
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        gl_PointSize = clamp(22.0 / max(1.0, -mv.z), 1.5, 4.8);
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uSunColor;
      varying float vTwinkle;
      void main() {
        float d = length(gl_PointCoord - 0.5);
        float a = smoothstep(0.5, 0.08, d) * vTwinkle * 0.52;
        gl_FragColor = vec4(uSunColor * 1.25, a);
      }
    `,
  });
  group.add(new THREE.Points(moteGeo, moteMat));

  scene.add(group);

  function update(elapsed: number, windStrength: number, atmo: AtmosphereState) {
    uTime.value = elapsed;
    uWind.value = windStrength;
    uSunDir.value.copy(atmo.sunDirection);
    uSunColor.value.copy(atmo.sunColor);
    uSkyColor.value.copy(atmo.skyTopColor).lerp(atmo.skyHorizonColor, 0.45);
    uFogColor.value.copy(atmo.fogColor);
    uSunIntensity.value = atmo.sunIntensity;
    smokeMat.uniforms.uTint.value
      .set("#f7e7dc")
      .lerp(atmo.skyHorizonColor, 0.35);
  }

  return { group, update };
}

/**
 * Builds an organic 6-blade Tiny Glade grass tuft:
 * Slender, gracefully arched blades fanned in a 20cm cluster with per-blade
 * phase & stiffness attributes so blades inside each tuft flutter stochastically!
 */
function createTinyGladeGrassTuftGeometry(): THREE.BufferGeometry {
  const BLADES = 9;
  const VERTS_PER_BLADE = 9; // 4 pairs + soft rounded apex
  const INDICES_PER_BLADE = 21; // 7 triangles

  const positions = new Float32Array(BLADES * VERTS_PER_BLADE * 3);
  const normals = new Float32Array(BLADES * VERTS_PER_BLADE * 3);
  const uvs = new Float32Array(BLADES * VERTS_PER_BLADE * 2);
  const subVar = new Float32Array(BLADES * VERTS_PER_BLADE * 2);
  const indices = new Uint16Array(BLADES * INDICES_PER_BLADE);

  const rng = mulberry32(9911);
  const baseIndexTemplate = [
    0, 1, 2, 2, 1, 3,
    2, 3, 4, 4, 3, 5,
    4, 5, 6, 6, 5, 7,
    6, 7, 8,
  ];

  for (let b = 0; b < BLADES; b++) {
    const az = (b / BLADES) * Math.PI * 2 + (rng() - 0.5) * 0.45;
    const radialDist = b === 0 ? 0.01 : 0.04 + rng() * 0.085;
    const rootX = Math.cos(az) * radialDist;
    const rootZ = Math.sin(az) * radialDist;

    // Soft painterly gouache ribbon proportions (4.6-6.2cm root width, 20-34cm arched height!)
    const w0 = 0.046 + rng() * 0.016;
    const h = 0.20 + rng() * 0.14;
    const archReach = 0.065 + rng() * 0.075;
    const yawBlade = az + (rng() - 0.5) * 0.6;
    const dirX = Math.cos(yawBlade);
    const dirZ = Math.sin(yawBlade);
    const sideX = -dirZ;
    const sideZ = dirX;

    const subPhase = b / BLADES + rng() * 0.15;
    const subStiff = 0.3 + rng() * 0.7;

    const tiers: [number, number, number][] = [
      [0.0, 1.0, 0.0],
      [0.28, 0.80, 0.16],
      [0.56, 0.56, 0.44],
      [0.82, 0.28, 0.76],
    ];

    const vBase = b * VERTS_PER_BLADE;
    for (let t = 0; t < 4; t++) {
      const [hFrac, wFrac, bendFrac] = tiers[t];
      const hw = w0 * 0.5 * wFrac;
      const py = h * hFrac;
      const reach = archReach * bendFrac;

      for (let side = -1; side <= 1; side += 2) {
        const vi = vBase + t * 2 + (side > 0 ? 1 : 0);
        positions[vi * 3 + 0] = rootX + dirX * reach + sideX * (side * hw);
        positions[vi * 3 + 1] = py;
        positions[vi * 3 + 2] = rootZ + dirZ * reach + sideZ * (side * hw);

        normals[vi * 3 + 0] = sideX * side * 0.2;
        normals[vi * 3 + 1] = 0.98;
        normals[vi * 3 + 2] = sideZ * side * 0.2;

        uvs[vi * 2 + 0] = side > 0 ? 1 : 0;
        uvs[vi * 2 + 1] = hFrac;

        subVar[vi * 2 + 0] = subPhase;
        subVar[vi * 2 + 1] = subStiff;
      }
    }

    // Soft apex vertex (#8)
    const apexVi = vBase + 8;
    positions[apexVi * 3 + 0] = rootX + dirX * archReach;
    positions[apexVi * 3 + 1] = h;
    positions[apexVi * 3 + 2] = rootZ + dirZ * archReach;
    normals[apexVi * 3 + 0] = 0;
    normals[apexVi * 3 + 1] = 1;
    normals[apexVi * 3 + 2] = 0;
    uvs[apexVi * 2 + 0] = 0.5;
    uvs[apexVi * 2 + 1] = 1.0;
    subVar[apexVi * 2 + 0] = subPhase;
    subVar[apexVi * 2 + 1] = subStiff;

    const iBase = b * INDICES_PER_BLADE;
    for (let k = 0; k < INDICES_PER_BLADE; k++) {
      indices[iBase + k] = vBase + baseIndexTemplate[k];
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  geo.setAttribute("normal", new THREE.BufferAttribute(normals, 3));
  geo.setAttribute("uv", new THREE.BufferAttribute(uvs, 2));
  geo.setAttribute("aBladeSubVar", new THREE.BufferAttribute(subVar, 2));
  geo.setIndex(new THREE.BufferAttribute(indices, 1));
  return geo;
}

/**
 * Crisp 3D sculpted 3-lobed cordate (heart-spade) Hedera ivy leaf in local unit space:
 * - (0, 0, 0) = petiole base attachment
 * - +Y = midrib direction to arched apical tip (0, 1.0, -0.05)
 * - +Z = outward face normal with realistic V-folded central midrib & raised lateral lobes
 */
function createSculpted3DIvyLeafGeometry(): THREE.BufferGeometry {
  const verts: [number, number, number][] = [
    [0.0, 0.0, 0.0], // 0: petiole base (cordate notch)
    [-0.34, -0.07, 0.03], // 1: left rounded cordate basal lobe
    [0.34, -0.07, 0.03], // 2: right rounded cordate basal lobe
    [0.0, 0.34, -0.035], // 3: V-folded lower central midrib crease
    [-0.52, 0.36, 0.045], // 4: pointed left Hedera lateral lobe
    [0.52, 0.36, 0.045], // 5: pointed right Hedera lateral lobe
    [-0.29, 0.57, 0.02], // 6: upper-left sinus
    [0.29, 0.57, 0.02], // 7: upper-right sinus
    [0.0, 0.68, -0.02], // 8: upper central midrib
    [0.0, 1.0, -0.05], // 9: pointed arched apical tip
  ];

  const positions = new Float32Array(verts.length * 3);
  const uvs = new Float32Array(verts.length * 2);
  for (let i = 0; i < verts.length; i++) {
    const [x, y, z] = verts[i];
    positions[i * 3 + 0] = x;
    positions[i * 3 + 1] = y;
    positions[i * 3 + 2] = z;
    uvs[i * 2 + 0] = x + 0.5;
    uvs[i * 2 + 1] = Math.max(0.0, Math.min(1.0, y));
  }

  // Watertight symmetric CCW (+Z) triangulation across the 3-lobed cordate silhouette
  const indices = new Uint16Array([
    // Right blade half
    0, 2, 3,
    3, 2, 5,
    3, 5, 7,
    3, 7, 8,
    8, 7, 9,
    // Left blade half
    0, 3, 1,
    3, 4, 1,
    3, 6, 4,
    3, 8, 6,
    8, 9, 6,
  ]);

  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  geo.setAttribute("uv", new THREE.BufferAttribute(uvs, 2));
  geo.setIndex(new THREE.BufferAttribute(indices, 1));
  geo.computeVertexNormals();
  return geo;
}

/**
 * 3D sculpted 5-petal cupped climbing blossom around a warm golden stamen cushion.
 * uv.x = 0.0 marks the golden stamen center; uv.x = 1.0 marks the 5 cupped petals.
 */
function createSculpted3DIvyBlossomGeometry(): THREE.BufferGeometry {
  const posList: number[] = [];
  const uvList: number[] = [];
  const idxList: number[] = [];

  // 5 cupped low-poly petals radiating around +Z
  const PETALS = 5;
  for (let p = 0; p < PETALS; p++) {
    const ang = (p / PETALS) * Math.PI * 2;
    const base = posList.length / 3;

    const ringSpecs: [number, number, number, number][] = [
      [0.10, 0.0, 0.09, 0.05], // 0: throat base
      [0.30, -0.30, 0.16, 0.42], // 1: lower-left cupped cheek
      [0.30, 0.30, 0.16, 0.42], // 2: lower-right cupped cheek
      [0.47, -0.21, 0.25, 0.80], // 3: upper-left rounded petal lobe
      [0.47, 0.21, 0.25, 0.80], // 4: upper-right rounded petal lobe
      [0.55, 0.0, 0.22, 1.00], // 5: gently recurved petal tip
    ];

    for (const [rad, dAng, zLift, vRad] of ringSpecs) {
      const a = ang + dAng;
      posList.push(Math.cos(a) * rad, Math.sin(a) * rad, zLift);
      uvList.push(1.0, vRad);
    }

    idxList.push(
      base + 0, base + 1, base + 2,
      base + 1, base + 3, base + 2,
      base + 2, base + 3, base + 4,
      base + 3, base + 5, base + 4
    );
  }

  // Warm golden domed stamen cushion center (5-sided button)
  const centerIdx = posList.length / 3;
  posList.push(0.0, 0.0, 0.21);
  uvList.push(0.0, 1.0);

  for (let p = 0; p < PETALS; p++) {
    const a = (p / PETALS) * Math.PI * 2 + Math.PI / PETALS;
    posList.push(Math.cos(a) * 0.145, Math.sin(a) * 0.145, 0.11);
    uvList.push(0.0, 0.15);
  }

  for (let p = 0; p < PETALS; p++) {
    const r0 = centerIdx + 1 + p;
    const r1 = centerIdx + 1 + ((p + 1) % PETALS);
    idxList.push(centerIdx, r0, r1);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(new Float32Array(posList), 3));
  geo.setAttribute("uv", new THREE.BufferAttribute(new Float32Array(uvList), 2));
  geo.setIndex(new THREE.BufferAttribute(new Uint16Array(idxList), 1));
  geo.computeVertexNormals();
  return geo;
}

function createDaintyFloretTexture(): THREE.CanvasTexture {
  const size = 64;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d")!;
  ctx.clearRect(0, 0, size, size);
  const c = size * 0.5;

  // 5 soft rounded painterly petals + warm golden pollen center
  ctx.fillStyle = "rgba(255, 255, 255, 0.98)";
  for (let i = 0; i < 5; i++) {
    const ang = (i / 5) * Math.PI * 2;
    ctx.beginPath();
    ctx.arc(c + Math.cos(ang) * 11, c + Math.sin(ang) * 11, 9.5, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = "rgba(255, 205, 75, 1.0)";
  ctx.beginPath();
  ctx.arc(c, c, 6.5, 0, Math.PI * 2);
  ctx.fill();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function mergeSimpleGeometries(geos: THREE.BufferGeometry[]): THREE.BufferGeometry {
  let totalVerts = 0;
  let totalIndices = 0;
  for (const g of geos) {
    totalVerts += g.attributes.position.count;
    totalIndices += g.index ? g.index.count : g.attributes.position.count;
  }

  const pos = new Float32Array(totalVerts * 3);
  const norm = new Float32Array(totalVerts * 3);
  const uv = new Float32Array(totalVerts * 2);
  const idx = new Uint32Array(totalIndices);

  let vOffset = 0;
  let iOffset = 0;

  for (const g of geos) {
    const p = g.attributes.position as THREE.BufferAttribute;
    const n = g.attributes.normal as THREE.BufferAttribute | undefined;
    const u = g.attributes.uv as THREE.BufferAttribute | undefined;

    pos.set(p.array as Float32Array, vOffset * 3);
    if (n) norm.set(n.array as Float32Array, vOffset * 3);
    if (u) uv.set(u.array as Float32Array, vOffset * 2);

    if (g.index) {
      const gi = g.index.array;
      for (let k = 0; k < gi.length; k++) {
        idx[iOffset + k] = gi[k] + vOffset;
      }
      iOffset += gi.length;
    } else {
      for (let k = 0; k < p.count; k++) {
        idx[iOffset + k] = k + vOffset;
      }
      iOffset += p.count;
    }
    vOffset += p.count;
    g.dispose();
  }

  const merged = new THREE.BufferGeometry();
  merged.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  merged.setAttribute("normal", new THREE.BufferAttribute(norm, 3));
  merged.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
  merged.setIndex(new THREE.BufferAttribute(idx, 1));
  return merged;
}
